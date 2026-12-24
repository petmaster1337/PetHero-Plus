import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Alert, Platform, TouchableOpacity, Image } from 'react-native';
import {
  CardField,
  confirmPayment,
  confirmPlatformPayPayment,
  isPlatformPaySupported,
  StripeProvider,
  PlatformPay,
} from '@stripe/stripe-react-native';
import { useAuth } from '@/providers/AuthProvider';
import { API_ROOT_URL, BC_FEE, STRIPE_KEY } from '@/config';
import { useRouter } from 'expo-router';
import { ui as u, palette as c } from '@/components/CareBrand';
import { getHeroById } from '@/services/hero.service';
import { beginScreening } from '@/services/background.service';
import { randomUUID } from 'expo-crypto';

const PaybackBackgroundCheckScreen = ({
  setPaid,
  setHero,
  setAccepted,
}: {
  setPaid: (paid: boolean) => void;
  data: unknown;
  setHero: (value: any) => void;
  setAccepted: (value: boolean) => void;
}) => {
  const { user, token } = useAuth();
  const router = useRouter();
  const [complete, setComplete] = useState(false);
  const [pending, setPending] = useState(false);
  const [platformAvailable, setPlatformAvailable] = useState(false);
  const [receipt, setReceipt] = useState('');
  const [attempt] = useState(() => randomUUID());
  const lock = useRef(false);
  const testEnv = !!STRIPE_KEY?.startsWith('pk_test_');
  useEffect(() => {
    if (!testEnv) return;
    isPlatformPaySupported({ googlePay: { testEnv } })
      .then(setPlatformAvailable)
      .catch(() => setPlatformAvailable(false));
  }, []);
  async function startCheck(id: string) {
    const heroId = await beginScreening(token, id);
    const hero = await getHeroById(heroId);
    if (!hero?._id) throw new Error();
    setHero(hero);
    setPaid(true);
    setAccepted(true);
    Alert.alert('Check your email', 'Follow the invitation from Checkr to complete screening.');
  }
  async function handlePayment(type: 'Card' | 'apple' | 'google') {
    if (!testEnv || lock.current || !token || !user?._id || !setAccepted) return;
    if (type === 'Card' && !complete) {
      Alert.alert('Complete your card details');
      return;
    }
    lock.current = true;
    setPending(true);
    try {
      const response = await fetch(API_ROOT_URL + 'payment/intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({
          uid: attempt,
          price: BC_FEE,
          classification: 'fee',
          currency: 'usd',
          payer: user._id,
          receiver: 'pethero-store',
          products: ['fee'],
          type: 'background-check',
        }),
      });
      if (!response.ok) throw new Error();
      const intent = await response.json();
      if (
        intent?.object !== 'payment_intent' ||
        !intent.client_secret ||
        intent.amount !== Math.round(BC_FEE * 100) ||
        intent.currency !== 'usd'
      )
        throw new Error();
      const result =
        type === 'Card'
          ? await confirmPayment(intent.client_secret, { paymentMethodType: 'Card' })
          : await confirmPlatformPayPayment(
              intent.client_secret,
              type === 'apple'
                ? {
                    applePay: {
                      merchantCountryCode: 'US',
                      currencyCode: 'USD',
                      cartItems: [
                        {
                          paymentType: PlatformPay.PaymentType.Immediate,
                          label: 'PetHero background check',
                          amount: BC_FEE.toFixed(2),
                        },
                      ],
                    },
                  }
                : {
                    googlePay: {
                      amount: Math.round(100 * BC_FEE),
                      merchantCountryCode: 'US',
                      currencyCode: 'USD',
                      testEnv,
                    },
                  },
            );
      if (
        result.error ||
        result.paymentIntent?.status !== 'Succeeded' ||
        result.paymentIntent.id !== intent.id
      ) {
        Alert.alert(
          'Payment not confirmed',
          'Please check the payment status before trying again.',
        );
        return;
      }
      setReceipt(intent.id);
      await startCheck(intent.id);
    } catch {
      Alert.alert('Could not finish', 'Check the status of your payment before trying again.');
    } finally {
      lock.current = false;
      setPending(false);
    }
  }
  if (!user?._id || !setAccepted)
    return (
      <View style={u.page}>
        <Text style={u.body}>Open caregiver registration from Menu.</Text>
      </View>
    );
  if (!testEnv)
    return (
      <View style={{ gap: 18 }}>
        <Text style={u.label}>Caregiver screening</Text>
        <Text style={u.title}>
          A safer <Text style={u.italic}>start.</Text>
        </Text>
        <View style={[u.card, { backgroundColor: c.cream, borderWidth: 0 }]}>
          <Text style={u.subtitle}>Applications paused</Text>
          <Text style={u.body}>
            Screening is unavailable in this beta. No payment will be taken.
          </Text>
        </View>
        <Text style={u.subtitle}>When applications reopen</Text>
        <Text style={u.body}>
          Review the fee and screening details first. If you choose to continue, look for an email
          from Checkr to complete your information and review the consent form.
        </Text>
        <Text style={u.body}>
          Opening this page does not start a background check or authorize a payment.
        </Text>
        <TouchableOpacity style={u.pill} onPress={() => router.dismissTo('/(tabs)/menu')}>
          <Text style={u.cta}>Return to menu</Text>
        </TouchableOpacity>
        <TouchableOpacity style={u.center} onPress={() => router.dismissTo('/(tabs)')}>
          <Text style={u.link}>Go home</Text>
        </TouchableOpacity>
      </View>
    );
  if (receipt)
    return (
      <View style={styles.container1}>
        <Text>
          Payment received. If you have not received your invitation, contact support. Do not pay
          again.
        </Text>
      </View>
    );
  return (
    <StripeProvider
      publishableKey={STRIPE_KEY}
      merchantIdentifier="merchant.com.petheroplus.pethero"
      urlScheme="pethero-app"
    >
      <View style={styles.container1}>
        <Text style={styles.title}>Test screening</Text>
        {pending ? <Text>Confirming payment…</Text> : null}
        <View
          style={{
            flexDirection: 'row',
            width: '100%',
            height: 30,
            borderBottomWidth: 1,
            borderColor: '#CCC',
          }}
        >
          <Text style={[{ width: '60%' }]}>Background Check Fee</Text>
          <Text style={{ width: '20%' }}>${Number(BC_FEE).toFixed(2)}</Text>
        </View>
        <View style={{ padding: 20, backgroundColor: '#fff4e4' }}>
          <CardField
            postalCodeEnabled={false}
            autofocus
            onCardChange={(d) => setComplete(d.complete)}
            style={styles.cardField}
          />
        </View>
        <View style={styles.buttonContainer}>
          <View style={styles.buttonOption}>
            <TouchableOpacity
              style={[styles.button, { backgroundColor: c.muted }]}
              disabled={pending}
              onPress={() => router.replace('/(tabs)')}
            >
              <Text style={styles.text}>Cancel</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.buttonOption}>
            <TouchableOpacity
              style={[styles.button, { backgroundColor: c.ink }]}
              disabled={pending}
              onPress={() => handlePayment('Card')}
            >
              <Text style={styles.text}>Pay With Card</Text>
            </TouchableOpacity>
          </View>
          {platformAvailable && Platform.OS === 'ios' && (
            <View style={styles.buttonOption}>
              <TouchableOpacity
                style={[
                  styles.button,
                  { backgroundColor: 'black', paddingLeft: 10, paddingTop: 2.5 },
                ]}
                disabled={pending}
                onPress={() => handlePayment('apple')}
              >
                <Image source={require('@/assets/images/apay.jpg')} style={styles.icon} />
              </TouchableOpacity>
            </View>
          )}
          {platformAvailable && Platform.OS === 'android' && (
            <View style={styles.buttonOption}>
              <TouchableOpacity
                style={[
                  styles.button,
                  { backgroundColor: 'black', paddingLeft: 10, paddingTop: 2.5 },
                ]}
                disabled={pending}
                onPress={() => handlePayment('google')}
              >
                <Image source={require('@/assets/images/gpay.jpg')} style={styles.icon} />
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </StripeProvider>
  );
};

const styles = StyleSheet.create({
  container1: { padding: 18, borderRadius: 24, backgroundColor: 'white', gap: 12 },
  title: { fontSize: 22, fontWeight: 'bold', textAlign: 'center', marginBottom: 10 },
  textTotal: { fontSize: 18, fontWeight: 'bold', textAlign: 'center', marginBottom: 20 },
  cardField: { height: 50, marginVertical: 20, backgroundColor: '#fff4e4' },
  buttonContainer: { flexDirection: 'column', justifyContent: 'space-between', marginTop: 10 },
  buttonOption: { marginTop: 6, flexDirection: 'row', width: '100%' },
  button: { width: '100%', height: 40, marginTop: 4, flexDirection: 'row', borderRadius: 8 },
  text: {
    fontSize: 15,
    textAlign: 'center',
    width: '100%',
    fontWeight: 'bold',
    color: 'white',
    marginTop: 0,
  },
  icon: { width: 80, height: 35, borderRadius: 6, backgroundColor: 'black' },
});

export default PaybackBackgroundCheckScreen;
