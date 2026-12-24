import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { BOOKING_DEMO } from '@/constants/featureFlags';
import { nights } from '@/constants/boarding';
import { amounts, money } from '@/constants/servicePricing';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  useWindowDimensions,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { login } from '@/services/auth';
import { useAuth } from '@/providers/AuthProvider';
import { getUserPets } from '@/services/pet.service';
import { getHeroByUser } from '@/services/hero.service';
import { Brand, offerings, palette as c, ui as s } from '@/components/CareBrand';
// Don't initialize native identity SDKs for a build without a configured provider.
const appleEnabled = Platform.OS === 'ios' && process.env.EXPO_PUBLIC_APPLE_LOGIN === 'true';
const googleEnabled =
  !!process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID &&
  (Platform.OS === 'android' ||
    (Platform.OS === 'ios' && !!process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID));
const socialEnabled = appleEnabled || googleEnabled;
const SocialLogin: typeof import('@/components/SocialLogin').default | null = socialEnabled
  ? require('@/components/SocialLogin').default
  : null;

function signalTestLaunch() {
  if (process.env.EXPO_PUBLIC_CI_LAUNCH_PROBE === '1') {
    const fs: typeof import('expo-file-system/legacy') = require('expo-file-system/legacy');
    void fs.writeAsStringAsync(fs.documentDirectory + 'pethero-login-ready', 'ready');
  }
}

export default function LoginScreen() {
  const compact = useWindowDimensions().width < 370;
  const [form, setForm] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [visible, show] = useState(false);
  const { methods, choice } = useAuth();
  const router = useRouter();
  async function finish(answer: any) {
    if (!answer?.user?._id || !answer.token) throw new Error('Invalid session');
    const { password: ignored, token: oldToken, ...account } = answer.user;
    const [hero, loaded] = await Promise.all([
      getHeroByUser(account).catch(() => null),
      getUserPets(account).catch(() => []),
    ]);
    const pets = Array.isArray(loaded) ? loaded : [];
    await AsyncStorage.multiSet([
      ['token', answer.token],
      ['user', JSON.stringify(account)],
      ['pets', JSON.stringify(pets)],
    ]);
    methods.updateSession(account);
    methods.setUser(account);
    methods.setPets(pets);
    methods.setHero(hero);
    methods.setToken(answer.token);
    router.replace(choice ? '/(tabs)/petHero' : '/(tabs)');
  }
  async function submit() {
    if (loading) return;
    if (!email.trim() || !password) {
      Alert.alert('Sign in', 'Enter your email and password.');
      return;
    }
    setLoading(true);
    try {
      await finish(await login(email.trim().toLowerCase(), password));
    } catch (e: any) {
      Alert.alert(
        'Sign-in failed',
        e?.response?.status === 401
          ? 'Check your email and password.'
          : 'Could not connect. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  }
  return (
    <SafeAreaView style={s.screen}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.page}>
          <View style={s.between}>
            <Brand />
            <Pressable onPress={() => router.push('/(auth)/registerScreen')} style={s.center}>
              <Text style={s.link}>Create account</Text>
            </Pressable>
          </View>
          {!form && !choice && (
            <View
              style={{
                backgroundColor: c.cream,
                borderTopLeftRadius: 32,
                borderTopRightRadius: 32,
                overflow: 'hidden',
                paddingTop: 6,
              }}
            >
              <Image
                source={require('@/assets/images/care-pair.svg')}
                contentFit="contain"
                contentPosition="bottom"
                style={{ width: '100%', height: compact ? 124 : 170 }}
              />
              <View
                style={{
                  backgroundColor: c.paper,
                  alignItems: 'center',
                  paddingHorizontal: 0,
                  paddingVertical: compact ? 12 : 16,
                  gap: 5,
                }}
              >
                <Text
                  style={[s.title, { fontSize: compact ? 25 : 32, lineHeight: compact ? 30 : 38 }]}
                  adjustsFontSizeToFit
                  numberOfLines={1}
                >
                  Better days, <Text style={s.italic}>together.</Text>
                </Text>
                <Text style={{ fontSize: 15, lineHeight: 21, color: c.muted }}>
                  Find someone your pet will love.
                </Text>
              </View>
            </View>
          )}
          {choice && (
            <View style={s.card}>
              <Text style={s.label}>Your selection</Text>
              <Text style={s.subtitle}>
                {offerings[choice.service]} with {choice.name}
              </Text>
              <Text style={s.body}>
                Estimated total · $
                {money(amounts(choice.rate * (choice.stay ? nights(choice.stay) : 1)).total)}
              </Text>
            </View>
          )}
          {!form ? (
            <View style={{ gap: 10 }}>
              {SocialLogin && (
                <SocialLogin finish={finish} disabled={loading} setBusy={setLoading} />
              )}
              {BOOKING_DEMO &&
                (
                  [
                    ['Apple', 'logo-apple', appleEnabled || Platform.OS !== 'ios'],
                    ['Google', 'logo-google', googleEnabled],
                  ] as const
                ).map(([name, icon, skip]) =>
                  skip ? null : (
                    <View
                      key={name}
                      accessible
                      accessibilityState={{ disabled: true }}
                      accessibilityLabel={'Sign in with ' + name + ', unavailable in this beta'}
                      style={[
                        s.row,
                        s.pill,
                        {
                          backgroundColor: name === 'Apple' ? c.ink : 'white',
                          borderWidth: 1,
                          borderColor: name === 'Apple' ? c.ink : c.line,
                        },
                      ]}
                    >
                      <Ionicons name={icon} size={21} color={name === 'Apple' ? 'white' : c.ink} />
                      <Text
                        style={[
                          s.cta,
                          { color: name === 'Apple' ? 'white' : c.ink, flexShrink: 1 },
                        ]}
                      >
                        Sign in with {name}
                      </Text>
                      <Text style={{ fontSize: 11, color: name === 'Apple' ? '#ddd' : c.muted }}>
                        Soon
                      </Text>
                    </View>
                  ),
                )}
              <Pressable
                accessibilityRole="button"
                style={[s.pill, s.row, { backgroundColor: c.orange }]}
                onPress={() => setForm(true)}
                disabled={loading}
              >
                <Ionicons name="mail-outline" size={21} color={c.ink} />
                <Text style={[s.cta, { color: c.ink }]}>Sign in with email</Text>
              </Pressable>
            </View>
          ) : (
            <View style={{ gap: 12 }}>
              <View style={s.between}>
                <Text style={s.subtitle}>Welcome back</Text>
                <Pressable style={s.center} disabled={loading} onPress={() => setForm(false)}>
                  <Text style={s.link}>Back</Text>
                </Pressable>
              </View>
              <TextInput
                accessibilityLabel="Email address"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoComplete="email"
                autoCorrect={false}
                autoCapitalize="none"
                style={s.field}
                placeholder="Email address"
                placeholderTextColor={c.muted}
              />
              <View style={[s.field, s.row]}>
                <TextInput
                  style={{ flex: 1, fontSize: 16, color: c.ink, minHeight: 50 }}
                  accessibilityLabel="Password"
                  placeholder="Password"
                  placeholderTextColor={c.muted}
                  value={password}
                  onChangeText={setPassword}
                  autoCapitalize="none"
                  autoComplete="current-password"
                  secureTextEntry={!visible}
                  onSubmitEditing={submit}
                />
                <Pressable
                  accessibilityRole="button"
                  style={s.center}
                  onPress={() => show(!visible)}
                >
                  <Text style={s.link}>{visible ? 'Hide' : 'Show'}</Text>
                </Pressable>
              </View>
              <Pressable
                accessibilityRole="button"
                style={s.pill}
                disabled={loading}
                onPress={submit}
              >
                {loading ? <ActivityIndicator color="white" /> : <Text style={s.cta}>Sign in</Text>}
              </Pressable>

              <Pressable style={s.center} onPress={() => router.push('/(auth)/updatePassword')}>
                <Text style={s.link}>Forgot password?</Text>
              </Pressable>
            </View>
          )}
          <View style={{ alignItems: 'center', gap: 3 }}>
            <Pressable
              onLayout={signalTestLaunch}
              accessibilityRole="button"
              disabled={loading}
              style={[s.center, s.row]}
              onPress={() => router.push('/(auth)/explore')}
            >
              <Text style={[s.link, { fontSize: 16 }]}>Explore as a guest</Text>
              <Ionicons name="arrow-forward" size={17} color={c.accent} />
            </Pressable>
            <Text style={{ fontSize: 13, color: c.muted }}>
              No account or location access needed
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
