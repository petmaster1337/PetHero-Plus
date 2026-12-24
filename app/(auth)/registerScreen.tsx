import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  TextInputProps,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { randomUUID } from 'expo-crypto';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '@/providers/AuthProvider';
import { createUser, isUsedEmail } from '@/services/user.service';
import { login, getToken } from '@/services/auth';
import { uploadImage } from '@/services/event.service';
import { palette as c, ui as s } from '@/components/CareBrand';

const regions =
  'AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(
    ' ',
  );
const initial = {
  name: '',
  email: '',
  password: '',
  phone: '',
  address: '',
  city: '',
  state: '',
  image: '',
};
export default function RegisterScreen() {
  const router = useRouter();
  const { methods, choice } = useAuth();
  const [uid] = useState(() => randomUUID());
  const [data, setData] = useState(initial);
  const [details, setDetails] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [visible, setVisible] = useState(false);
  const [picker, setPicker] = useState(false);
  const [created, setCreated] = useState(false);
  function update(key: keyof typeof data, value: string) {
    setData((old) => ({ ...old, [key]: value }));
    setError('');
  }
  function back() {
    if (details && !created) {
      setDetails(false);
      setError('');
      setPicker(false);
    } else if (router.canGoBack()) router.back();
    else router.replace('/(auth)/loginScreen');
  }
  async function photo() {
    setBusy(true);
    try {
      const token = await getToken();
      if (!token) throw new Error();
      const url = await uploadImage('user', uid, token);
      if (url) update('image', url);
    } catch {
      setError('Photo upload failed. Try again or add one later.');
    } finally {
      setBusy(false);
    }
  }
  async function submit() {
    if (busy) return;
    if (created) return back();
    const { password, image, state } = data;
    const name = data.name.trim(),
      email = data.email.trim().toLowerCase(),
      phone = data.phone.trim(),
      address = data.address.trim(),
      city = data.city.trim();
    if (!name) return setError('Enter your name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError('Enter a valid email address.');
    if (password.length < 6) return setError('Use at least 6 characters for your password.');
    if (details) {
      if (phone.replace(/\D/g, '').length < 8)
        return setError('Enter your phone number with area code.');
      if (!address || !city || !regions.includes(state))
        return setError('Enter your street address, city and state.');
    }
    setError('');
    setBusy(true);
    let saved = false;
    try {
      if (!details) {
        if (await isUsedEmail(email))
          return setError('This email is already registered. Sign in instead.');
        setDetails(true);
        return;
      }
      await createUser({
        token: '',
        uid,
        name,
        state,
        city,
        address,
        lat: 0,
        long: 0,
        image,
        email,
        password,
        phone,
        history: [],
      });
      saved = true;
      setCreated(true);
      const session = await login(email, password);
      if (!session?.token || !session?.user?._id) throw new Error();
      const { password: ignored, token: old, ...profile } = session.user;
      await AsyncStorage.multiSet([
        ['token', session.token],
        ['user', JSON.stringify(profile)],
        ['pets', '[]'],
      ]);
      methods.updateSession(profile);
      methods.setToken(session.token);
      methods.setUser(profile);
      methods.setPets([]);
      router.replace(choice ? '/(tabs)/petHero' : '/(tabs)');
    } catch {
      setError(
        saved
          ? 'Your account is ready. Please sign in with email.'
          : details
            ? 'Could not create your account. Check your details and try again.'
            : 'Could not check your email. Try again.',
      );
    } finally {
      setBusy(false);
    }
  }
  function field(key: keyof typeof initial, label: string, props: TextInputProps) {
    return (
      <View key={key} style={{ gap: 7, flexGrow: 1, flexShrink: 1 }}>
        <Text style={{ fontSize: 14, color: c.ink, fontWeight: '600' }}>{label}</Text>
        <View style={[s.row, s.field]}>
          <TextInput
            {...props}
            editable={!busy && !created}
            accessibilityLabel={label}
            value={data[key]}
            onChangeText={(v) => update(key, v)}
            placeholderTextColor="#847e76"
            style={{ flex: 1, minWidth: 0, minHeight: 50, fontSize: 16, color: c.ink }}
          />
          {key === 'password' && (
            <Pressable
              style={s.center}
              accessibilityRole="button"
              accessibilityLabel={visible ? 'Hide password' : 'Show password'}
              onPress={() => setVisible(!visible)}
            >
              <Ionicons
                size={21}
                color={c.muted}
                name={visible ? 'eye-off-outline' : 'eye-outline'}
              />
            </Pressable>
          )}
        </View>
      </View>
    );
  }
  return (
    <SafeAreaView style={s.screen}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          key={details ? 'details' : 'account'}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={s.page}
        >
          <View style={s.between}>
            <Pressable
              accessibilityLabel="Back"
              accessibilityRole="button"
              disabled={busy}
              style={[s.center, { width: 44, backgroundColor: c.cream, borderRadius: 23 }]}
              onPress={back}
            >
              <Ionicons name="arrow-back" size={22} color={c.ink} />
            </Pressable>
            <Text style={s.label}>{details ? '02 / 02   Contact' : '01 / 02   Account'}</Text>
          </View>
          <View style={s.row}>
            {[true, details].map((filled, i) => (
              <View
                key={i}
                style={{
                  height: 4,
                  flex: 1,
                  borderRadius: 4,
                  backgroundColor: filled ? c.orange : c.line,
                }}
              />
            ))}
          </View>
          <View style={[s.between, { paddingVertical: 6 }]}>
            <Text style={[s.title, { flex: 1, fontSize: 37, lineHeight: 42 }]}>
              {details ? 'A little more' : 'Create your'}
              {'\n'}
              <Text style={s.italic}>{details ? 'about you.' : 'account.'}</Text>
            </Text>
            {!details && (
              <Image
                source={require('@/assets/images/olive.webp')}
                style={{ width: 82, height: 92, borderRadius: 42 }}
              />
            )}
          </View>
          {!details ? (
            <>
              {field('name', 'Full name', {
                autoCapitalize: 'words',
                autoComplete: 'name',
                maxLength: 60,
                placeholder: 'First and last name',
              })}
              {field('email', 'Email address', {
                autoCapitalize: 'none',
                keyboardType: 'email-address',
                autoCorrect: false,
                autoComplete: 'email',
                placeholder: 'you@example.com',
              })}
              {field('password', 'Password', {
                secureTextEntry: !visible,
                autoComplete: 'new-password',
                autoCapitalize: 'none',
                placeholder: 'At least 6 characters',
                onSubmitEditing: submit,
              })}
            </>
          ) : (
            <>
              <Pressable
                disabled={busy || created}
                style={s.row}
                onPress={photo}
                accessibilityRole="button"
              >
                {data.image ? (
                  <Image
                    source={{ uri: data.image }}
                    style={{ width: 52, height: 52, borderRadius: 26 }}
                  />
                ) : (
                  <View
                    style={[
                      s.center,
                      { width: 52, height: 52, borderRadius: 26, backgroundColor: c.cream },
                    ]}
                  >
                    <Ionicons name="camera-outline" color={c.accent} size={24} />
                  </View>
                )}
                <Text style={s.link}>{data.image ? 'Change photo' : 'Add a photo'}</Text>
                <Text style={{ color: c.muted }}>Optional</Text>
              </Pressable>
              {field('phone', 'Phone', {
                autoComplete: 'tel',
                keyboardType: 'phone-pad',
                placeholder: '(407) 555-0123',
                maxLength: 22,
              })}
              {field('address', 'Street address', {
                autoComplete: 'street-address',
                autoCapitalize: 'words',
                placeholder: 'Street and unit number',
              })}
              <View style={s.row}>
                {field('city', 'City', { autoCapitalize: 'words', placeholder: 'City' })}
                <View style={{ gap: 7 }}>
                  <Text style={{ fontSize: 14, fontWeight: '600' }}>State</Text>
                  <Pressable
                    disabled={busy || created}
                    accessibilityRole="button"
                    accessibilityLabel="State"
                    accessibilityState={{ expanded: picker }}
                    onPress={() => setPicker(!picker)}
                    style={[s.row, s.field]}
                  >
                    <Text style={{ fontSize: 16 }}>{data.state || 'Select'}</Text>
                    <Ionicons name="chevron-down" size={16} />
                  </Pressable>
                </View>
              </View>
              {picker && (
                <View style={[s.card, { flexDirection: 'row', flexWrap: 'wrap', gap: 4 }]}>
                  {regions.map((code) => (
                    <Pressable
                      key={code}
                      style={[
                        s.center,
                        {
                          width: 44,
                          backgroundColor: code === data.state ? c.cream : 'white',
                          borderRadius: 14,
                        },
                      ]}
                      onPress={() => {
                        update('state', code);
                        setPicker(false);
                      }}
                    >
                      <Text style={s.link}>{code}</Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </>
          )}
          {error !== '' && (
            <Text accessibilityRole="alert" style={[s.body, { color: '#a23b19' }]}>
              {error}
            </Text>
          )}
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            style={[s.pill, s.row, { backgroundColor: c.orange, marginTop: 6 }]}
            onPress={submit}
          >
            {busy ? (
              <ActivityIndicator color={c.ink} />
            ) : (
              <>
                <Text style={[s.cta, { color: c.ink }]}>
                  {created ? 'Sign in' : details ? 'Create account' : 'Continue'}
                </Text>
                <Ionicons name="arrow-forward" size={18} />
              </>
            )}
          </Pressable>
          {!details && (
            <Pressable disabled={busy} style={s.center} onPress={back}>
              <Text style={s.body}>
                Already a member? <Text style={s.link}>Sign in</Text>
              </Text>
            </Pressable>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
