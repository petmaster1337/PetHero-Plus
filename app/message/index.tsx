import React from 'react';
import { Pressable, Text, ScrollView } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ui as s } from '@/components/CareBrand';
export default function Message() {
  const { message } = useLocalSearchParams();
  const router = useRouter();
  return (
    <ScrollView style={s.screen} contentContainerStyle={s.page}>
      <Text style={s.label}>Update</Text>
      <Text style={s.subtitle}>{String(message || 'All done.')}</Text>
      <Pressable style={s.pill} onPress={() => router.dismissTo('/(tabs)')}>
        <Text style={s.cta}>Go home</Text>
      </Pressable>
    </ScrollView>
  );
}
