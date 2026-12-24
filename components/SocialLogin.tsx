import React, { useEffect, useState } from 'react';
import { Alert, Platform, Pressable, Text, TextInput, View } from 'react-native';
import * as Apple from 'expo-apple-authentication';
import { GoogleSignin, GoogleSigninButton } from '@react-native-google-signin/google-signin';
import { API_ROOT_URL } from '@/config';
import { ui as s } from './CareBrand';

const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
const apple = Platform.OS === 'ios' && process.env.EXPO_PUBLIC_APPLE_LOGIN === 'true';
const google =
  !!webClientId && (Platform.OS === 'android' || (Platform.OS === 'ios' && !!iosClientId));
type Credential = { provider: 'apple' | 'google'; idToken: string };
type Generic = {
  finish: (answer: any) => Promise<void>;
  disabled: boolean;
  setBusy: (value: boolean) => void;
};
export default function SocialLogin({ finish, disabled, setBusy }: Generic) {
  const [ready, setReady] = useState(false);
  const [credential, setCredential] = useState<Credential>();
  const [next, setNext] = useState<'confirm' | 'complete'>();
  const [password, setPassword] = useState('');
  const [profile, setProfile] = useState({ name: '', city: '', state: '', phone: '' });
  useEffect(() => {
    if (apple)
      Apple.isAvailableAsync()
        .then(setReady)
        .catch(() => setReady(false));
    if (google) {
      GoogleSignin.configure({ webClientId, iosClientId });
    }
  }, []);
  function reset() {
    setCredential(undefined);
    setNext(undefined);
    setPassword('');
  }
  async function request(route: string, options?: RequestInit) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 12000);
    try {
      return await fetch(API_ROOT_URL + 'auth/' + route, { ...options, signal: ctrl.signal });
    } finally {
      clearTimeout(timer);
    }
  }
  async function start(provider?: 'apple' | 'google') {
    if (disabled) return;
    setBusy(true);
    try {
      if (provider) {
        // Don't ask the user to release an identity token to an unconfigured API.
        const response = await request('providers');
        if (!response.ok || !(await response.json())?.[provider]) {
          Alert.alert(
            'Sign-in unavailable',
            (provider === 'apple' ? 'Apple' : 'Google') +
              ' sign-in is not active on this server yet. Please sign in with email.',
          );
          return;
        }
      }
      let data = credential;
      if (provider === 'apple') {
        const result = await Apple.signInAsync({
          requestedScopes: [
            Apple.AppleAuthenticationScope.EMAIL,
            Apple.AppleAuthenticationScope.FULL_NAME,
          ],
        });
        if (!result.identityToken) return;
        data = { provider, idToken: result.identityToken };
        setProfile({
          ...profile,
          name: [result.fullName?.givenName, result.fullName?.familyName].filter(Boolean).join(' '),
        });
      } else if (provider === 'google') {
        if (Platform.OS === 'android') await GoogleSignin.hasPlayServices();
        const result = await GoogleSignin.signIn();
        if (result.type !== 'success') return;
        if (!result.data.idToken) throw Error('Missing identity token');
        data = { provider, idToken: result.data.idToken };
        setProfile({ ...profile, name: result.data.user.name || '' });
      }
      if (!data) return;
      const response = await request('social', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...data,
          ...(next === 'confirm' ? { password } : next === 'complete' ? { profile } : {}),
        }),
      });
      if (response.status === 401 && next === 'confirm') {
        setPassword('');
        Alert.alert('Could not link account', 'Verify your PetHero password or start again.');
        return;
      }
      if (response.status === 400 && next === 'complete') {
        Alert.alert('Check your profile', 'Enter a name, city, two-letter state and phone number.');
        return;
      }
      if (!response.ok) throw new Error();
      const result = await response.json();
      if (result.next === 'confirm' || result.next === 'complete') {
        setCredential(data);
        setNext(result.next);
        return;
      }
      reset();
      await finish(result);
    } catch (e: any) {
      if (e?.code !== 'ERR_REQUEST_CANCELED' && e?.code !== 'SIGN_IN_CANCELLED')
        Alert.alert('Sign-in incomplete', 'Check your details or sign in with email.');
    } finally {
      setBusy(false);
    }
  }
  if (next)
    return (
      <View style={s.card}>
        <Text style={s.subtitle}>
          {next === 'confirm' ? 'Link your account' : 'Complete your profile'}
        </Text>
        {next === 'confirm' ? (
          <>
            <Text style={s.body}>Enter your existing PetHero password to link this sign-in.</Text>
            <TextInput
              accessibilityLabel="Existing password"
              secureTextEntry
              style={s.field}
              value={password}
              onChangeText={setPassword}
            />
          </>
        ) : (
          (['name', 'city', 'state', 'phone'] as const).map((k) => (
            <TextInput
              key={k}
              placeholder={
                { name: 'Full name', city: 'City', state: 'State (FL)', phone: 'Phone' }[k]
              }
              accessibilityLabel={k}
              style={s.field}
              value={profile[k]}
              maxLength={k === 'state' ? 2 : 80}
              keyboardType={k === 'phone' ? 'phone-pad' : 'default'}
              onChangeText={(v) =>
                setProfile({ ...profile, [k]: k === 'state' ? v.toUpperCase() : v })
              }
            />
          ))
        )}
        <Pressable disabled={disabled} style={s.pill} onPress={() => start()}>
          <Text style={s.cta}>Continue</Text>
        </Pressable>
        <Pressable disabled={disabled} onPress={reset} style={s.center}>
          <Text style={s.link}>Cancel</Text>
        </Pressable>
      </View>
    );
  if (!ready && !google) return null;
  return (
    <View style={{ gap: 10 }}>
      {ready ? (
        <Apple.AppleAuthenticationButton
          buttonType={Apple.AppleAuthenticationButtonType.SIGN_IN}
          buttonStyle={Apple.AppleAuthenticationButtonStyle.BLACK}
          cornerRadius={24}
          style={{ width: '100%', height: 50 }}
          onPress={() => start('apple')}
        />
      ) : null}
      {google ? (
        <GoogleSigninButton
          disabled={disabled}
          style={{ width: '100%', height: 54 }}
          size={GoogleSigninButton.Size.Wide}
          onPress={() => start('google')}
        />
      ) : null}
    </View>
  );
}
