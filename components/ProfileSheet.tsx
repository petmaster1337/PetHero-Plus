import React, { useState } from 'react';
import {
  Alert,
  View,
  Pressable,
  Text,
  ScrollView,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ui as s, palette as c } from './CareBrand';

export function readProfile<T extends { uid: string }>(raw: unknown): T | null {
  if (typeof raw !== 'string') return null;
  try {
    const p = JSON.parse(raw);
    return typeof p?.uid === 'string' && p.uid ? p : null;
  } catch {
    return null;
  }
}

export function ProfileSheet({
  title,
  children,
  settings = false,
}: {
  title: string;
  children: React.ReactNode;
  settings?: boolean;
}) {
  const router = useRouter();
  return (
    <SafeAreaView style={s.screen}>
      <View style={[s.page, s.between, { paddingTop: 9, paddingBottom: 8 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          style={[s.center, { width: 44, backgroundColor: '#f5efe6', borderRadius: 22 }]}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
        >
          <Ionicons name="chevron-back" size={21} color={c.ink} />
        </Pressable>
        <Text accessibilityRole="header" style={{ fontSize: 16, fontWeight: '600', color: c.ink }}>
          {title}
        </Text>
        {settings ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Settings"
            style={[s.center, { width: 44 }]}
            onPress={() => router.replace('/(tabs)/menu')}
          >
            <Ionicons name="settings-outline" size={23} color={c.ink} />
          </Pressable>
        ) : (
          <View style={{ width: 44 }} />
        )}
      </View>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets={false}
          contentContainerStyle={[s.page, { gap: 22, paddingTop: 10, paddingBottom: 58 }]}
        >
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function About({
  value = '',
  title,
  placeholder,
  save,
}: {
  value?: string;
  title: string;
  placeholder: string;
  save?: (text: string) => Promise<void>;
}) {
  const [draft, edit] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!save && !value?.trim()) return null;
  async function commit() {
    if (!save || draft === null || busy) return;
    setBusy(true);
    try {
      if (draft.trim() !== value) await save(draft.trim());
      edit(null);
    } catch {
      Alert.alert('Couldn’t save changes', 'Your text is still here. Please try again.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <View style={{ gap: 8 }}>
      <View style={s.between}>
        <Text style={[s.subtitle, { fontSize: 23, flex: 1 }]}>{title}</Text>
        {save && draft === null && (
          <Pressable
            accessibilityRole="button"
            style={[s.center, s.row, { gap: 5 }]}
            onPress={() => edit(value || '')}
          >
            <Ionicons name={value ? 'pencil-outline' : 'add'} size={17} color={c.accent} />
            <Text style={s.link}>{value ? 'Edit' : 'Add'}</Text>
          </Pressable>
        )}
      </View>
      {draft === null ? (
        <Text style={s.body} onPress={save ? () => edit(value || '') : undefined}>
          {value?.trim() || placeholder}
        </Text>
      ) : (
        <>
          <TextInput
            multiline
            autoFocus
            editable={!busy}
            textAlignVertical="top"
            style={[s.field, { minHeight: 104, paddingVertical: 14, lineHeight: 22 }]}
            value={draft}
            accessibilityLabel={title}
            placeholder={placeholder}
            onChangeText={edit}
          />
          <View style={s.between}>
            <Pressable
              accessibilityRole="button"
              style={s.center}
              disabled={busy}
              onPress={() => edit(null)}
            >
              <Text style={s.link}>Cancel</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              style={[s.pill, { minHeight: 44 }]}
              disabled={busy}
              onPress={commit}
            >
              <Text style={s.cta}>{busy ? 'Saving…' : 'Save'}</Text>
            </Pressable>
          </View>
        </>
      )}
    </View>
  );
}
