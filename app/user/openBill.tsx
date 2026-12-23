import React, { useEffect, useState, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, Alert, TouchableOpacity, Image, Platform } from 'react-native'
import { useRouter, useLocalSearchParams } from 'expo-router';
import { altitudo, latitudo, Colors, TRANSACTION_FEE } from '@/constants/Constants';
import { API_ROOT_URL, STRIPE_KEY } from '@/config';

import {
  handleNextActionForSetup,
  CardField,
  StripeProvider,
  isPlatformPaySupported,
  createPaymentMethod,
  createPlatformPayPaymentMethod,
  PlatformPay,
} from "@stripe/stripe-react-native";
import { Data } from '@/constants/Services';
import { removeAttention } from '@/services/attention.service';
import { useAuth } from '@/providers/AuthProvider';
import { getUserByUid } from '@/services/user.service';
import { getHeroById } from '@/services/hero.service';
import { updateContract } from '@/services/event.service';
import { SafeAreaProvider } from 'react-native-safe-area-context';

const OpenBill = () => {
  const [ cardInfo, setCardInfo] = useState(false);
  const [ price, setPrice ] = useState<number>(0);
  const [ serviceName, setServiceName ] = useState<string>('');
  const [ accept, setAccept ] = useState<boolean>(true);
  const [ contract, setContract] = useState<any>();
  const [ platformAvailable, setPlatformAvailable] = useState<boolean>(false);
  const { user, methods, token } = useAuth();
  const { service, pet, confirm, justify } = useLocalSearchParams();
  
  const router = useRouter();
  const busy = useRef(false);
  const [authorized, setAuthorized] = useState(false);
  const testEnv = !STRIPE_KEY?.startsWith('pk_live_');
  const [ conf, setConf ] = useState<boolean>(confirm === 'true');
  useEffect(() => {
    try {
      const booking = typeof service === 'string' && JSON.parse(service);
      if (!booking?.uid || !booking.contractee?._id || !booking.contractor?._id ||
          !booking.pet?._id || !booking.date?.start || !booking.date?.end ||
          !['daycare','visit','hotel','walk'].includes(booking.service) || new Date(booking.date.end).getTime() <= new Date(booking.date.start).getTime() || !Number.isFinite(Number(booking.price))) {
        throw new Error();
      }
      setContract(booking);
      setPrice(Number(booking.price));
      setServiceName(booking.service);
      setAuthorized(false);
      setConf(confirm === 'true');
    } catch {
      setContract(null);
    }
  }, [service, confirm]);

  const confirmIntent = (intent: boolean) => {
    setAccept(intent);
  }
      
  const getSize = () => {
    const end = contract?.date.end;
    const start = contract?.date.start;
    const service = contract?.service;
    const ms = new Date(end).getTime() - new Date(start).getTime();
    const serv = service as keyof typeof Data;
    const answer = Math.floor(ms / Data[serv].billing);
    return answer;
  }

  useEffect(() => {
    const checkPayment = async () => {
      const available = await isPlatformPaySupported({ googlePay: { testEnv } }).catch(() => false);
      setPlatformAvailable(available);
    };
    checkPayment();
  }, []);

  const handleCardChange = (cardDetails: any) => {
    setCardInfo(Boolean(cardDetails.complete));
  };

  const handlePayment = async (type: "card" | "apple" | "google") => {
    if (busy.current || authorized) return;
    if (!contract || !token || !user?._id || contract.contractor._id !== user._id || price < 0.5) {
      Alert.alert('Check booking', 'Please reopen the booking from your account.');
      return;
    }
    if (type === 'card' && !cardInfo) {
      Alert.alert('Check card details', 'Enter a complete card before continuing.');
      return;
    }
    busy.current = true;
    try {
      const provider = await getHeroById(contract.contractee._id);
      const heroUser = await getUserByUid(provider?.uid);
      if (!heroUser?._id) throw new Error('Caregiver unavailable');
      const method = type === 'card'
        ? await createPaymentMethod({ paymentMethodType: 'Card' })
        : await createPlatformPayPaymentMethod(type === 'apple' ? {
            applePay: {
              cartItems: [{ paymentType: PlatformPay.PaymentType.Immediate,
                label: `Pet Hero ${contract.service}`, amount: (price*(1+TRANSACTION_FEE)).toFixed(2) }],
              merchantCountryCode: 'US', currencyCode: 'USD',
            },
          } : {
            googlePay: { amount: Math.round(100 * price * (1+TRANSACTION_FEE)), testEnv,
              merchantCountryCode: 'US', currencyCode: 'USD' },
          });
      if (method.error || !method.paymentMethod?.id) {
        Alert.alert('Authorization incomplete', 'Check your payment method and try again.');
        return;
      }

      const response = await fetch(`${API_ROOT_URL}payment/intent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer "+token },
        body: JSON.stringify({
          uid: `${Math.floor(Math.random() * Math.pow(16, 6)).toString(16)}${Math.floor(Math.random() * Math.pow(16, 6)).toString(16)}`,
          price,
          totalCents: Math.round(price*100*(1+TRANSACTION_FEE)),
          currency: "usd",
          payer: user._id,
          receiver: heroUser._id,
          contract: contract,
          products: undefined,
          contractor: contract.contractor._id,
          contractee: contract.contractee._id,
          service: contract.service,
          pet: contract.pet._id,
          items: 1,
          date: {start: contract.date.start, end: contract.date.end},
          type,
          paymentMethodId: method.paymentMethod.id,
        }),
      });

      if (!response.ok) throw new Error();
      // The service endpoint confirms a SetupIntent for later off-session billing.
      const intent = await response.json();
      if (intent?.object !== 'setup_intent') throw new Error();
      if (intent.status === 'requires_action' && intent.client_secret) {
        const result = await handleNextActionForSetup(intent.client_secret, 'pethero-app://stripe-redirect');
        if (result.error || result.setupIntent?.status !== 'Succeeded') throw new Error();
      } else if (intent.status !== 'succeeded') {
        throw new Error();
      }
      setAuthorized(true);
      methods.setChoice(null);
      await removeAttention(token,String(user._id),contract.uid).catch(()=>undefined);
      Alert.alert('Service authorized', 'Your payment method is ready for billing after the service.');
    } catch {
      Alert.alert('Authorization incomplete', 'Check your booking status before trying again.');
    } finally {
      busy.current = false;
    }
  };

  const confirming = async () =>{
    if (!accept) {
      await canceling();
    }
    setConf(false);
  }

  const canceling = async () => {
    try {
      const params = { 
        date: contract?.date.start, 
        pet,
        service: contract?.service, 
        size: String(getSize()), 
        additional: contract?.description, 
        avoid: JSON.stringify([contract?.contractee?._id])
      };
      const hero = await getHeroById(contract?.contractee?._id);
      const heroUser = await getUserByUid(hero?.uid);
      await removeAttention(token, String(user._id), String(contract.uid));
      await removeAttention(token, String(heroUser?._id), contract.uid);
      if (heroUser.notification)
        await methods.sendPushNotification(heroUser.notification, 'Pet Hero',  'Price Rejected');
      if (user.notification)
        await methods.sendPushNotification(user.notification, 'Pet Hero', 'Price Rejected');
  
      router.push({
        pathname: "/hero/selecting",
        params
      });
  
    } catch(e) {
      console.log('ERROR CANCELING', e);
    }
  }

  const manageConfirm = () => {
      Alert.alert(
        accept? `You are accepting`: 'You are rejecting', 
        `Are you sure you want to proceed?`,
        [
          {
            text: "Cancel",
            style: "cancel",
            onPress:  () => {
                return;
            }
          },
          {
            text: "Confirm",
            onPress:  () => {
                 confirming();
            }
          }
        ],
        { cancelable: true }
    );
  }

 
  if (contract === undefined) return null;
  if (!contract || !user?._id || contract.contractor._id !== user._id) {
    return <Text>Open a valid booking from your account.</Text>;
  }
  if (authorized) return <Text>Service authorized. No charge has been made yet.</Text>;

  return (
    <StripeProvider 
    publishableKey= { STRIPE_KEY }
    merchantIdentifier="merchant.com.petheroplus.pethero"
    urlScheme="pethero-app"
    >

      {conf ? (
        <View>
          <Text style={{fontSize: latitudo(6), color:Colors.g2, fontWeight: 'bold', textAlign: 'center', verticalAlign: 'middle', marginTop: altitudo(5)}}>{ `This service price is $${ price.toFixed(2) },\n do you agree with it?` }</Text>
          <Text style={{fontSize: latitudo(5), fontWeight: 'bold', textAlign: 'center', margin: 10}}>{ justify }</Text>
          <View style={{flexDirection: "row", width: '100%', alignContent: 'center'}}>
            <TouchableOpacity
              onPress={() => confirmIntent(false)}
            >
              <Text style={[!accept ? { backgroundColor: Colors.primary, color: 'white' }:{ backgroundColor: '#EEE', color: '#AAA' }, styles.buttons, {marginLeft: latitudo(5), marginRight: latitudo(5)} ]}>
                Reject
              </Text>
            </TouchableOpacity>          
            <TouchableOpacity
              onPress={() => confirmIntent(true)}
            >
              <Text style={[accept ? { backgroundColor: Colors.primary, color: 'white' }:{ backgroundColor: '#EEE', color: '#AAA' }, styles.buttons, {marginLeft: latitudo(5), marginRight: latitudo(5)}]}>
                Accept
              </Text>
              </TouchableOpacity>
          </View>
          <TouchableOpacity
              onPress={() => {manageConfirm()}}
            >
              <Text style={[styles.buttons, {width: latitudo(90), backgroundColor: Colors.primary, marginTop: 30, color: 'white' }]}>
                Confirm
              </Text>
            </TouchableOpacity>          

        </View>
      ) :
      (
        <SafeAreaProvider style={[styles.container1, {paddingTop: 50, top: -altitudo(5), width: "100%"}]}>
        <ScrollView contentContainerStyle={{ flexGrow: 1 }} style={[styles.scrollViewBill, {backgroundColor: '#FAFAFA' }]}>
          <Text style={styles.title}> Authorize Service </Text>
          <Text style={styles.textTotal} >{ `${serviceName.substring(0, 1).toUpperCase()}${serviceName.substring(1).toLowerCase()}` }</Text>
          <View style={[styles.receiptLine, {marginTop: 20}]}>
            <Text>Service: </Text>
            <Text>${ price.toFixed(2) }</Text> 
          </View>
          <View style={styles.receiptLine}>
            <Text>Transaction Fee:</Text> 
            <Text>${(price * TRANSACTION_FEE).toFixed(2)}</Text>
          </View>
          <View style={styles.receiptLine}>
            <Text>Total:</Text> 
            <Text>${(price * (1 + TRANSACTION_FEE)).toFixed(2)}</Text>
          </View>
          <Text>Authorize this payment method for billing after your service.</Text>
          <View style={{ padding: 20}}>
            <CardField
              postalCodeEnabled={ false }
              placeholders={{ number: "1234 5678 9012 3456" }}
              onCardChange={handleCardChange}
              style={styles.cardField}
            />
        <View style={styles.buttonContainer}>
            <View style={styles.buttonOption}>
              <TouchableOpacity style={[styles.button,{backgroundColor: 'gray'}]}  onPress={canceling}>
                <Text style={styles.text}>Cancel</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.buttonOption}>
              <TouchableOpacity style={[styles.button,{backgroundColor: 'blue'}]}  onPress={() => handlePayment("card")}>
                <Text style={styles.text}>Authorize card</Text>
              </TouchableOpacity>
            </View>
                {platformAvailable && Platform.OS === "ios" && (
                  <View style={styles.buttonOption}>
                    <TouchableOpacity style={[styles.button,{backgroundColor: 'black'}]}  accessibilityLabel="Apple Pay" onPress={() => handlePayment("apple")}>
                      <Image
                        source={require("@/assets/images/apay.jpg")}
                        style={styles.icon}
                        />
                      </TouchableOpacity>
                  </View>
                )}
                {platformAvailable && Platform.OS === "android" && (
                  <View style={styles.buttonOption}>
                    <TouchableOpacity style={[styles.button,{backgroundColor: 'black'}]} accessibilityLabel="Google Pay" onPress={() => handlePayment("google")}>
                      <Image
                        source={require("@/assets/images/gpay.jpg")}
                        style={styles.icon}
                        />
                      </TouchableOpacity>
                  </View>
                )}
        </View>


            </View>
        </ScrollView>  
  
        </SafeAreaProvider>  
      )}
    </StripeProvider>
  )
}


const styles = StyleSheet.create({
    container1: { padding: 20, flex: 1, color: '#000000', backgroundColor: Colors.g4 },
  cardField: { height: 50, marginVertical: 20, backgroundColor: Colors.g4 },

  messageHeader: {
    fontSize: latitudo(4),
    fontWeight: 'bold',
    fontFamily: 'mon',
  },
  scrollViewBill: {
    display: 'flex',
  },
  receiptLine:{
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginHorizontal: '10%', 
    width: '80%', 
    marginTop: 5, 
    borderBottomWidth: 1,
    borderColor: Colors.g5
  },
  title: {
    marginTop: 100,
    fontSize: altitudo(2.5),
    color: Colors.g3,
    fontFamily: 'mon',
    fontWeight: 'bold',
    textAlign: 'center'
  },
  textTotal: {
    marginTop: 25,
    fontSize: altitudo(4),
    color: Colors.g3,
    fontFamily: 'mon',
    fontWeight: 'bold',
    textAlign: 'center'
  },
  cont1: {
    flexDirection: 'row',
    width: '100%',
    paddingHorizontal: latitudo(2.5),
    gap: latitudo(5),
    justifyContent: 'center',
  },

  startButton: {
    borderRadius: 10,
    textAlign: 'center',
    verticalAlign: 'middle',
    fontWeight: 'bold',
    width: latitudo(40),
    fontSize: latitudo(4),
    height: 30,
    backgroundColor: Colors.primary,
    color: 'white',
    margin: 'auto',
    marginTop: 5,
  },

  pressable1: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressable2: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: latitudo(5),
    paddingHorizontal: latitudo(3),
    paddingVertical: altitudo(0.5),
    gap: latitudo(1),
    elevation: 3,
  },
  avatarCheck: {
    position: 'absolute',
    bottom: altitudo(2),
    flexDirection: 'row',
    paddingVertical: altitudo(2),
    justifyContent: 'center',
    width: latitudo(100),
    alignItems: 'center',
    gap: latitudo(2),
  },

  buttonInfos: {
    width: latitudo(20),
    alignItems: 'center',
    gap: altitudo(0.5),
  },

  textName: {
    textAlign: 'center',
    color: 'black',
    fontSize: altitudo(1.75),
    fontFamily: 'mon',
    flex: 1,
    textAlignVertical: "top",
    verticalAlign: "top",
    marginTop: 10,
    height: altitudo(25)
},
  rotonda: {
      position: 'relative',
      zIndex: 10,
      bottom: -20,
      alignSelf: 'center',
      aspectRatio: 1,
      borderRadius: '100%',
      borderColor: Colors.bg,
      backgroundColor: Colors.g4
  },
  buttons: {
    fontSize: latitudo(6), 
    fontWeight: 'bold', 
    height: 50, 
    width: latitudo(40), 
    elevation: 2, 
    borderRadius: 10, 
    textAlign: 'center', 
    paddingTop: 8,
    margin: 'auto'
  },

  buttonContainer: { flexDirection: "column", justifyContent: "space-between", marginTop: 20 },
  buttonOption: {marginTop: 6, flexDirection: "row", width: '100%'},
  button: {width: '100%', height: 45, marginTop: 10, paddingTop: 5, flexDirection: 'row', elevation:4, borderRadius: 8, fontSize: 32},
  text: {fontSize: 18, textShadowColor: 'black', textAlign: 'center', width: '100%', fontWeight: 'bold', color: 'white', paddingTop: 5},
  icon: {width: 80, height: 35, borderRadius: 6, backgroundColor: 'black',}
})

export default OpenBill;