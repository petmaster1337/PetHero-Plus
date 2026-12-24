import React, { useState } from 'react';
import { Text, View, Pressable } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '@/providers/AuthProvider';
import { ui as s, palette as c } from './CareBrand';

export function Avatar({
  uri,
  name,
  size = 52,
  pet = false,
}: {
  uri?: string;
  name?: string;
  size?: number;
  pet?: boolean;
}) {
  const [failed, fail] = useState('');
  const style = { width: size, height: size, borderRadius: size / 2 };
  return uri && /^https:\/\//i.test(uri) && uri !== failed ? (
    <Image source={{ uri }} style={style} contentFit="cover" onError={() => fail(uri)} />
  ) : (
    <View
      style={[style, { alignItems: 'center', justifyContent: 'center', backgroundColor: c.cream }]}
    >
      {pet ? (
        <Ionicons name="paw" color={c.accent} size={size * 0.48} />
      ) : (
        <Text style={[s.subtitle, { fontSize: size * 0.42, color: c.accent }]}>
          {name?.trim()[0]?.toUpperCase() || '+'}
        </Text>
      )}
    </View>
  );
}
export default function HomePets() {
  const { pets } = useAuth();
  const router = useRouter();
  return (
    <View style={{ gap: 8 }}>
      <View style={s.between}>
        <Text style={s.subtitle}>My pets</Text>
        <Pressable
          accessibilityRole="button"
          style={[s.row, s.center, { gap: 4 }]}
          onPress={() => router.push('/(modals)/addPet')}
        >
          <Ionicons name="add" size={19} color={c.accent} />
          <Text style={s.link}>Add pet</Text>
        </Pressable>
      </View>
      {pets.map((pet) => (
        <Pressable
          key={pet.uid}
          style={[s.card, s.row, { padding: 13, borderRadius: 20 }]}
          accessibilityRole="button"
          onPress={() =>
            router.push({ pathname: '/(modals)/pet', params: { petProfile: JSON.stringify(pet) } })
          }
        >
          <Avatar pet uri={pet.image} />
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ color: c.ink, fontSize: 18, fontWeight: '600' }}>{pet.name}</Text>
            <Text style={{ color: c.muted }}>
              {pet.type === 'cat' ? 'Cat' : 'Dog'} · View profile
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={c.muted} />
        </Pressable>
      ))}
      {!pets.length && <Text style={s.body}>Add your first pet to start a booking.</Text>}
    </View>
  );
}
