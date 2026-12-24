import {bookedNights} from '@/constants/boarding';
import { BookingReceipt } from '@/components/BookingReceipt';
import { ui, palette, offerings } from '@/components/CareBrand';
import { amounts, money } from '@/constants/servicePricing';
import React, { useEffect, useState, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, Alert, TouchableOpacity, Image, Platform } from 'react-native'
import { useRouter, useLocalSearchParams } from 'expo-router';
import { altitudo, latitudo, Colors } from '@/constants/Constants';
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
  const testEnv = !!STRIPE_KEY?.startsWith('pk_test_');
  const bill = amounts(price);
  const [ conf, setConf ] = useState<boolean>(confirm === 'true');
  useEffect(() => {
    try {
      const booking = typeof service === 'string' && JSON.parse(service);
      if (!booking?.uid || !booking.contractee?._id || !booking.contractor?._id ||
          !booking.pet?._id || !booking.date?.start || !booking.date?.end ||
          !['daycare','visit','hotel','walk'].includes(booking.service) || new Date(booking.date.end).getTime() <= new Date(booking.date.start).getTime() || !Number.isFinite(booking.price) || booking.price < 0.5 || booking.price > 870000 || Math.abs(booking.price * 100 - Math.round(booking.price * 100)) > 1e-6) {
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
    const answer = serv==='hotel'?bookedNights(start,end):Math.floor(ms / Data[serv].billing);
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
    if (!testEnv) {
      Alert.alert('Payments unavailable', 'Service payments are currently in test mode.');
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
                label: `Pet Hero ${contract.service}`, amount: money(bill.total) }],
              merchantCountryCode: 'US', currencyCode: 'USD',
            },
          } : {
            googlePay: { amount: bill.total, testEnv,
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
          totalCents: bill.total,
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
          <Text style={{fontSize: latitudo(6), color:Colors.g2, fontWeight: 'bold', textAlign: 'center', verticalAlign: 'middle', marginTop: altitudo(5)}}>{ `The new total including fees is $${money(bill.total)},\n do you agree with it?` }</Text>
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
        <SafeAreaProvider style={ui.screen}>
        <ScrollView contentContainerStyle={[ui.page, {paddingTop: 52}]}>
          <Text style={ui.label}>Payment authorization</Text>
          <Text style={ui.title}>{offerings[serviceName as keyof typeof offerings] || serviceName}</Text>
          <BookingReceipt price={price} />
          <Text style={ui.body}>{testEnv ? 'Test mode · No real payment will be taken.' : 'Service payments are currently unavailable.'}</Text>
          {testEnv && <View style={{ gap: 16 }}>
            <CardField
              postalCodeEnabled={ false }
              placeholders={{ number: "1234 5678 9012 3456" }}
              onCardChange={handleCardChange}
              style={styles.cardField}
            />
        <View style={{gap: 10}}>
              <TouchableOpacity style={ui.pill} onPress={() => handlePayment("card")}>
                <Text style={ui.cta}>Authorize card</Text>
              </TouchableOpacity>
                {platformAvailable && Platform.OS === "ios" && (
                  <View style={{width: "100%"}}>
                    <TouchableOpacity style={[styles.button,{backgroundColor: 'black'}]}  accessibilityLabel="Apple Pay" onPress={() => handlePayment("apple")}>
                      <Image
                        source={require("@/assets/images/apay.jpg")}
                        style={styles.icon}
                        />
                      </TouchableOpacity>
                  </View>
                )}
                {platformAvailable && Platform.OS === "android" && (
                  <View style={{width: "100%"}}>
                    <TouchableOpacity style={[styles.button,{backgroundColor: 'black'}]} accessibilityLabel="Google Pay" onPress={() => handlePayment("google")}>
                      <Image
                        source={require("@/assets/images/gpay.jpg")}
                        style={styles.icon}
                        />
                      </TouchableOpacity>
                  </View>
                )}
        </View>
          </View>}
          <TouchableOpacity style={ui.center} onPress={canceling}>
            <Text style={ui.link}>Cancel booking</Text>
          </TouchableOpacity>
        </ScrollView>  
  
        </SafeAreaProvider>  
      )}
    </StripeProvider>
  )
}


const styles = StyleSheet.create({
  cardField: { height: 54, backgroundColor: 'white', borderColor: palette.line, borderWidth: 1, borderRadius: 12 },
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

  button: {width: '100%', height: 50, alignItems: 'center', justifyContent: 'center', borderRadius: 24},
  icon: {width: 80, height: 35, borderRadius: 6, backgroundColor: 'black',}
})

export default OpenBill;