import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { STORE_ENABLED } from '@/constants/featureFlags';
import { ui as s, palette as c } from './CareBrand';

export default function StudioEntry({ guest = false }: { guest?: boolean }) {
  const router = useRouter();
  if (!STORE_ENABLED) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Shop PetHero Studio. Featuring Björn. Personalized miniatures, lights and tees"
      onPress={() => (guest ? router.push('/(auth)/studio') : router.navigate('/(tabs)/petStore'))}
      style={({ pressed }) => [
        s.row,
        {
          backgroundColor: pressed ? c.cream : 'white',
          borderRadius: 21,
          borderWidth: 1,
          borderColor: c.line,
          padding: 8,
          paddingRight: 14,
          gap: 12,
        },
      ]}
    >
      <Image
        source={require('@/assets/studio/bjorn.webp')}
        contentFit="cover"
        style={{ height: 62, width: 62, borderRadius: 31 }}
      />
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={[s.subtitle, { fontSize: 21 }]}>
          PetHero <Text style={s.italic}>Studio</Text>
        </Text>
        <Text style={{ fontSize: 13, color: c.muted }}>Shop custom pet gifts</Text>
      </View>
      <Feather name="arrow-up-right" color={c.accent} size={19} />
    </Pressable>
  );
}
