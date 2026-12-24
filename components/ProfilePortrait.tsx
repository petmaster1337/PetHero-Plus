import React, { useState } from 'react';
import { View, Text, Pressable, Alert } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { palette as c, ui as s, serif } from './CareBrand';
import type { Card } from '@/services/directory';
import * as FileSystem from 'expo-file-system/legacy';
import * as Picker from 'expo-image-picker';

// Keep demo portraits on this device and out of public profile data and app bundles.
function path(id: string) {
  if (!FileSystem.documentDirectory || !['demo-fernando', 'demo-jefferson'].includes(id))
    throw new Error();
  return FileSystem.documentDirectory + id + '-portrait.jpg';
}
export async function portraitFor(id: string) {
  const file = path(id);
  return (await FileSystem.getInfoAsync(file)).exists ? file : undefined;
}
export function PhotoControl({ id, update }: { id: string; update: (url?: string) => void }) {
  const [busy, setBusy] = useState(false);
  async function edit(clear: boolean) {
    if (busy) return;
    setBusy(true);
    try {
      const target = path(id);
      if (clear) {
        await FileSystem.deleteAsync(target, { idempotent: true });
        update();
        return;
      }
      const result = await Picker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.78,
      });
      if (result.canceled) return;
      await FileSystem.copyAsync({ from: result.assets[0].uri, to: target });
      update(target);
    } catch {
      Alert.alert('Photo unavailable', 'Please choose a photo and try again.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <View style={s.between}>
      <Pressable
        style={[s.row, s.center]}
        accessibilityRole="button"
        disabled={busy}
        onPress={() => edit(false)}
      >
        <Ionicons name="camera-outline" size={20} color={c.accent} />
        <Text style={s.link}>Choose photo</Text>
      </Pressable>
      <Pressable
        style={s.center}
        accessibilityRole="button"
        disabled={busy}
        onPress={() => edit(true)}
      >
        <Text style={{ color: c.muted }}>Reset photo</Text>
      </Pressable>
    </View>
  );
}
export function Portrait({ hero, size }: { hero: Card; size: number }) {
  return (
    <View
      style={[
        s.center,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          overflow: 'hidden',
          backgroundColor: hero.id === 'demo-jefferson' ? '#e2eae5' : '#ffe3bc',
        },
      ]}
    >
      <Text
        style={{
          fontSize: size * 0.53,
          color: hero.id === 'demo-jefferson' ? '#385d49' : c.accent,
          fontFamily: serif,
          fontStyle: 'italic',
        }}
      >
        {hero.name[0]}
      </Text>
      {!!hero.image && (
        <Image
          key={hero.image}
          source={{ uri: hero.image }}
          cachePolicy={hero.image.startsWith('file:') ? 'none' : 'memory-disk'}
          style={{ position: 'absolute', width: size, height: size, borderRadius: size / 2 }}
        />
      )}
    </View>
  );
}
export function AboutHero({ hero }: { hero: Card }) {
  return (
    <View style={{ gap: 12 }}>
      {hero.about ? (
        <View style={{ gap: 6 }}>
          <Text style={s.subtitle}>About {hero.name}</Text>
          <Text style={s.body}>{hero.about}</Text>
        </View>
      ) : null}
      {hero.interests ? (
        <View style={[s.card, { backgroundColor: c.cream, borderWidth: 0, gap: 7 }]}>
          <View style={s.row}>
            <Ionicons name="heart-outline" size={19} color={c.accent} />
            <Text style={s.label}>Favorite activities</Text>
          </View>
          <Text style={[s.body, { color: c.ink }]}>{hero.interests}</Text>
        </View>
      ) : null}
      {hero.routine ? (
        <View style={{ gap: 6 }}>
          <Text style={s.subtitle}>A typical day</Text>
          <Text style={s.body}>{hero.routine}</Text>
        </View>
      ) : null}
    </View>
  );
}
