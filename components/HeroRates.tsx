import React, { useState } from 'react';
import { Alert, Linking, ScrollView, View, Text, TextInput, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '@/providers/AuthProvider';
import { API_ROOT_URL } from '@/config';
import { updateHero } from '@/services/hero.service';
import { ui as s, palette as c, offerings } from './CareBrand';
const cycles = { hotel: 'night', daycare: 'day', visit: '30 min', walk: '30 min' };
export default function HeroRates({ hero, register = false }: { hero: any; register?: boolean }) {
  const { user, token, methods } = useAuth();
  const router = useRouter();
  const [species, select] = useState<'dogs' | 'cats'>('dogs');
  const [rates, change] = useState<Record<string, Record<string, string>> | null>(() => {
    let raw = hero?.price?.[0];
    try {
      if (typeof raw === 'string') raw = JSON.parse(raw);
    } catch {
      return null;
    }
    if (!register && (!raw || !hero?._id)) return null;
    return { dogs: { ...raw?.dogs }, cats: { ...raw?.cats } };
  });
  const [bio, describe] = useState(hero?.description || '');
  const [busy, lock] = useState(false);
  if (!rates)
    return (
      <View style={s.page}>
        <Text style={s.body}>Couldn’t load your rates. Reopen your profile to try again.</Text>
      </View>
    );
  async function save() {
    if (busy || !rates || !hero?._id) return;
    const price: any = { dogs: {}, cats: {} };
    for (const name of ['dogs', 'cats'])
      for (const key of Object.keys(cycles)) {
        if (name === 'cats' && key === 'walk') continue;
        const value = String(rates[name][key] ?? '')
          .trim()
          .replace(',', '.');
        if (value && !/^\d{1,4}(\.\d{1,2})?$/.test(value))
          return Alert.alert(
            'Check your rates',
            'Use a dollar amount with up to two decimal places.',
          );
        price[name][key] = Number(value);
      }
    lock(true);
    try {
      let url;
      if (register) {
        const result = await fetch(API_ROOT_URL + 'payment/stripe/connect', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
          body: JSON.stringify({ userId: user._id }),
        });
        url = (await result.json()).url;
        if (!result.ok || !/^https:\/\/connect\.stripe\.com\//.test(url)) throw Error();
      }
      const updated = await updateHero(hero._id, {
        price: [price],
        ...(register ? { description: bio.trim(), super: false } : {}),
      });
      methods.setHero(updated);
      if (url) await Linking.openURL(url);
      router.dismissTo('/(tabs)/menu');
    } catch {
      Alert.alert('Couldn’t finish setup', 'Check your connection and try again.');
    } finally {
      lock(false);
    }
  }
  return (
    <ScrollView
      contentContainerStyle={s.page}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <Text style={s.label}>Hero profile</Text>
      <Text style={s.title}>
        Your <Text style={s.italic}>rates.</Text>
      </Text>
      <Text style={s.body}>
        Set your price for each service in US dollars. Leave a service blank if you don’t offer it.
      </Text>
      <View style={s.row}>
        {(['dogs', 'cats'] as const).map((name) => (
          <Pressable
            key={name}
            onPress={() => select(name)}
            accessibilityState={{ selected: name === species }}
            style={[s.pill, { flex: 1, backgroundColor: name === species ? c.ink : c.cream }]}
          >
            <Text style={[s.cta, { color: name === species ? 'white' : c.accent }]}>
              {name === 'dogs' ? 'Dogs' : 'Cats'}
            </Text>
          </Pressable>
        ))}
      </View>
      <View style={s.card}>
        {(Object.keys(cycles) as (keyof typeof cycles)[])
          .filter((key) => species === 'dogs' || key !== 'walk')
          .map((key) => (
            <View key={key} style={s.between}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 16, fontWeight: '600' }}>{offerings[key]}</Text>
                <Text style={s.body}>per {cycles[key]}</Text>
              </View>
              <Text style={s.link}>$</Text>
              <TextInput
                accessibilityLabel={offerings[key] + ' rate'}
                style={[s.field, { width: 100 }]}
                placeholder="0.00"
                keyboardType="decimal-pad"
                value={String(rates[species][key] ?? '')}
                onChangeText={(v) =>
                  change({ ...rates, [species]: { ...rates[species], [key]: v } })
                }
              />
            </View>
          ))}
      </View>
      {register && (
        <TextInput
          placeholder="Tell pet parents about your care"
          multiline
          style={[s.field, { minHeight: 105 }]}
          value={bio}
          onChangeText={describe}
        />
      )}
      <Pressable style={s.pill} disabled={busy} onPress={save}>
        <Text style={s.cta}>
          {busy ? 'Saving…' : register ? 'Continue to Stripe' : 'Save rates'}
        </Text>
      </Pressable>
    </ScrollView>
  );
}
