import React, { useState } from 'react';
import { TextInput, Pressable, Text, Alert, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { sendUpdatePassword, getUpdatePassToken, getToken } from '@/services/auth';
import { Brand, ui as s } from '@/components/CareBrand';
export default function UpdatePassword() {
  const [email, write] = useState(''),
    [session, set] = useState(''),
    [code, enter] = useState(''),
    [password, choose] = useState(''),
    [busy, lock] = useState(false);
  const router = useRouter();
  const login = () => router.dismissTo('/(auth)/loginScreen');
  async function submit() {
    if (busy) return;
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return Alert.alert('Check your email address');
    if (session && (!code.trim() || password.length < 6))
      return Alert.alert('Enter your code and a password of at least 6 characters');
    lock(true);
    try {
      if (!session) {
        const key = await getToken();
        if (!key || !(await getUpdatePassToken(email.trim(), key))?.ok) throw Error();
        set(key);
      } else {
        const r = await sendUpdatePassword(email.trim(), session, code.trim(), password);
        if (r === false || r?.ok === false) throw Error();
        login();
      }
    } catch {
      Alert.alert('Couldn’t reset password', 'Check your details and try again.');
    } finally {
      lock(false);
    }
  }
  return (
    <SafeAreaView style={s.screen}>
      <ScrollView
        contentContainerStyle={s.page}
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
      >
        <View style={s.between}>
          <Pressable onPress={login}>
            <Brand />
          </Pressable>
          <Pressable style={s.center} onPress={login}>
            <Text style={s.link}>Sign in</Text>
          </Pressable>
        </View>
        <Text style={s.title}>
          Reset your <Text style={s.italic}>password.</Text>
        </Text>
        <Text style={s.body}>
          {session
            ? 'Enter the code sent to ' + email + ' and choose a new password.'
            : 'We’ll send a reset code to the email on your account.'}
        </Text>
        {session ? (
          <>
            <TextInput
              style={s.field}
              autoComplete="one-time-code"
              placeholder="Reset code"
              value={code}
              onChangeText={enter}
            />
            <TextInput
              style={s.field}
              autoComplete="new-password"
              secureTextEntry
              placeholder="New password"
              value={password}
              onChangeText={choose}
            />
          </>
        ) : (
          <TextInput
            style={s.field}
            placeholder="Email"
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={write}
          />
        )}
        <Pressable style={s.pill} disabled={busy} onPress={submit}>
          <Text style={s.cta}>
            {busy ? 'Please wait…' : session ? 'Save password' : 'Send code'}
          </Text>
        </Pressable>
        <Pressable
          style={s.center}
          disabled={busy}
          onPress={() => {
            if (!session) return login();
            set('');
            enter('');
            choose('');
          }}
        >
          <Text style={s.link}>Back</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
