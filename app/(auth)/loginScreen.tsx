import { amounts, money } from '@/constants/servicePricing';
import React, { useState } from 'react';
import {
  ActivityIndicator,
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
const socialEnabled = Platform.OS === 'ios'
  ? process.env.EXPO_PUBLIC_APPLE_LOGIN === 'true'
  : !!process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
const SocialLogin: typeof import('@/components/SocialLogin').default | null =
  socialEnabled ? require('@/components/SocialLogin').default : null;

function signalTestLaunch() {
  if (process.env.EXPO_PUBLIC_CI_LAUNCH_PROBE === '1') {
    const fs: typeof import('expo-file-system/legacy') = require('expo-file-system/legacy');
    void fs.writeAsStringAsync(fs.documentDirectory + 'pethero-login-ready', 'ready');
  }
}

export default function LoginScreen() {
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
          <View
            style={{
              backgroundColor: c.cream,
              borderRadius: 28,
              padding: 22,
              gap: 12,
              overflow: 'hidden',
            }}
          >
            <View
              style={{
                position: 'absolute',
                width: 180,
                height: 180,
                borderRadius: 90,
                backgroundColor: '#ffe5bd',
                right: -102,
                top: -80,
              }}
            />
            <View style={s.row}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.orange }} />
              <Text style={s.label}>Built for better pet days</Text>
            </View>
            <Text style={s.title}>
              Better days,{'\n'}
              <Text style={s.italic}>together.</Text>
            </Text>
            <Text style={s.body}>Browse local caregivers without an account or location access.</Text>
            <Pressable
              onLayout={signalTestLaunch}
              accessibilityRole="button"
              disabled={loading}
              style={[s.pill, { alignSelf: 'flex-start', backgroundColor: c.orange }]}
              onPress={() => router.push('/(auth)/explore')}
            >
              <Text style={[s.cta, { color: c.ink }]}>Explore as a guest</Text>
            </Pressable>
          </View>
          <View style={{ gap: 12 }}>
            <Text style={s.subtitle}>Sign in</Text>
            {choice ? (
              <Text style={s.body}>
                {offerings[choice.service]} with {choice.name} · ${money(amounts(choice.rate).total)}
              </Text>
            ) : null}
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
              <Pressable accessibilityRole="button" style={s.center} onPress={() => show(!visible)}>
                <Text style={s.link}>{visible ? 'Hide' : 'Show'}</Text>
              </Pressable>
            </View>
            <Pressable accessibilityRole="button" style={s.pill} disabled={loading} onPress={submit}>
              {loading ? <ActivityIndicator color="white" /> : <Text style={s.cta}>Sign in</Text>}
            </Pressable>
            {SocialLogin && <SocialLogin finish={finish} disabled={loading} setBusy={setLoading} />}
            <Pressable style={s.center} onPress={() => router.push('/(auth)/updatePassword')}>
              <Text style={s.link}>Forgot password?</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
