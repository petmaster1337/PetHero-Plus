import React, { useState } from 'react';
import { Alert, Pressable, View, Text, TextInput } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/providers/AuthProvider';
import { uploadImage } from '@/services/event.service';
import { createPet } from '@/services/pet.service';
import { ui as s, palette as c } from '@/components/CareBrand';
import { ProfileSheet } from '@/components/ProfileSheet';
import { Avatar } from '@/components/HomePets';

export default function AddPet() {
  const { user, token, pets, methods } = useAuth();
  const router = useRouter();
  const [uid] = useState(() =>
    Math.floor(Math.random() * Math.pow(32, 6) + Date.now()).toString(32),
  );
  const [name, setName] = useState('');
  const [image, setImage] = useState('');
  const [type, setType] = useState('');
  const [size, setSize] = useState('');
  const [sex, setSex] = useState('');
  const [busy, setBusy] = useState(false);
  const ready = !!(name.trim() && type && size && sex && user?.uid && !busy);
  async function pick() {
    if (busy) return;
    setBusy(true);
    try {
      const url = await uploadImage('pet', uid, token);
      if (url) setImage(url + (url.includes('?') ? '&' : '?') + 'ts=' + Date.now());
    } catch {
      Alert.alert('Couldn’t add photo', 'Please try again.');
    } finally {
      setBusy(false);
    }
  }
  async function save() {
    if (!ready) return;
    setBusy(true);
    try {
      const pet = {
        uid,
        name: name.trim(),
        type,
        size,
        sex,
        image,
        owner: user.uid,
        history: [],
        description: '',
      };
      const created = await createPet(pet, token);
      methods.setPets([...pets, created?.uid === uid ? { ...pet, ...created } : pet]);
      if (router.canGoBack()) router.back();
      else router.replace('/(tabs)');
    } catch {
      Alert.alert('Couldn’t add pet', 'Please check your connection and try again.');
      setBusy(false);
    }
  }
  function options(
    label: string,
    selected: string,
    select: (v: string) => void,
    choices: string[][],
  ) {
    return (
      <View style={{ gap: 10 }}>
        <Text style={s.label}>{label}</Text>
        <View style={[s.row, { gap: 7 }]}>
          {choices.map(([key, title, detail]) => {
            const active = selected === key;
            return (
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                key={key}
                disabled={busy}
                onPress={() => select(key)}
                style={[
                  s.center,
                  {
                    flex: 1,
                    gap: 4,
                    minHeight: 50,
                    paddingVertical: 12,
                    borderWidth: 1,
                    borderColor: active ? c.ink : c.line,
                    backgroundColor: active ? c.ink : 'white',
                    borderRadius: 16,
                  },
                ]}
              >
                <Text style={{ fontSize: 15, fontWeight: '600', color: active ? 'white' : c.ink }}>
                  {title}
                </Text>
                {detail && (
                  <Text style={{ fontSize: 12, color: active ? c.cream : c.muted }}>{detail}</Text>
                )}
              </Pressable>
            );
          })}
        </View>
      </View>
    );
  }
  return (
    <ProfileSheet title="Add pet">
      <View style={[s.row, { gap: 16 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Choose pet photo"
          disabled={busy}
          onPress={pick}
        >
          <Avatar pet size={80} uri={image} />
          <View
            style={{
              position: 'absolute',
              right: 0,
              bottom: 0,
              padding: 7,
              backgroundColor: c.ink,
              borderRadius: 18,
            }}
          >
            <Ionicons name="camera-outline" size={17} color="white" />
          </View>
        </Pressable>
        <View style={{ flex: 1, gap: 8 }}>
          <Text style={s.label}>Pet name</Text>
          <TextInput
            accessibilityLabel="Pet name"
            editable={!busy}
            maxLength={30}
            value={name}
            onChangeText={setName}
            placeholder="Name"
            autoCorrect={false}
            autoCapitalize="words"
            style={s.field}
          />
        </View>
      </View>
      {options('Pet type', type, setType, [
        ['dog', 'Dog'],
        ['cat', 'Cat'],
      ])}
      {options('Sex', sex, setSex, [
        ['M', 'Male'],
        ['F', 'Female'],
      ])}
      {options('Size', size, setSize, [
        ['small', 'Small', '0–15 lb'],
        ['medium', 'Medium', '15–40 lb'],
        ['large', 'Large', '41+ lb'],
      ])}
      <Pressable
        accessibilityRole="button"
        disabled={!ready}
        style={[s.pill, { backgroundColor: ready ? c.ink : c.line }]}
        onPress={save}
      >
        <Text style={[s.cta, { color: ready ? 'white' : c.muted }]}>
          {busy ? 'Please wait…' : 'Save pet'}
        </Text>
      </Pressable>
    </ProfileSheet>
  );
}
