import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { ui as s } from '@/components/CareBrand';
export default function Earnings() {
  const router = useRouter();
  return (
    <View style={s.screen}>
      <View style={s.page}>
        <Text style={s.title}>
          Your <Text style={s.italic}>earnings.</Text>
        </Text>
        <Text style={s.body}>Check your service history to review individual bookings.</Text>
        <Pressable style={s.pill} onPress={() => router.push('/user/history')}>
          <Text style={s.cta}>View history</Text>
        </Pressable>
      </View>
    </View>
  );
}
