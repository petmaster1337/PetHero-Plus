import React from 'react';
import { View, Text, Pressable, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { STRIPE_KEY } from '@/config';
import { palette as c, ui as s } from './CareBrand';
import Screening from '@/app/hero/PayBCScreen';

export default function BackgroundCheckButton({
  data,
  setAccepted,
  setHero,
}: {
  data: any;
  setAccepted: any;
  setHero: any;
}) {
  const [details, show] = React.useState(false);
  const router = useRouter();
  const enabled = !!STRIPE_KEY?.startsWith('pk_test_');
  if (details)
    return (
      <ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => show(false)} style={[s.row, { minHeight: 44 }]}>
          <Ionicons name="arrow-back" size={19} color={c.accent} />
          <Text style={s.link}>Overview</Text>
        </Pressable>
        <Screening data={data} setPaid={() => {}} setHero={setHero} setAccepted={setAccepted} />
      </ScrollView>
    );
  return (
    <ScrollView contentContainerStyle={s.page}>
      <Text style={s.label}>PetHero caregivers</Text>
      <Text style={s.title}>
        Become a <Text style={s.italic}>Hero.</Text>
      </Text>
      <View style={{ borderRadius: 25, overflow: 'hidden', backgroundColor: c.cream }}>
        <Image
          source={require('@/assets/images/care-pair.svg')}
          style={{ height: 145, width: '100%' }}
          contentFit="contain"
          contentPosition="bottom"
        />
      </View>
      <Text style={s.subtitle}>Getting started</Text>
      {(
        [
          [
            'shield-checkmark-outline',
            'Background check',
            'Review the steps before sharing details with Checkr.',
          ],
          [
            'paw-outline',
            'Your care profile',
            'Choose the pets you care for and set your own rates.',
          ],
          ['wallet-outline', 'Payouts', 'Connect your account with Stripe to receive payments.'],
        ] as const
      ).map(([name, label, body]) => (
        <View key={name} style={[s.row, { gap: 15, alignItems: 'flex-start' }]}>
          <View style={[s.center, { width: 44, borderRadius: 22, backgroundColor: c.cream }]}>
            <Ionicons name={name} color={c.accent} size={22} />
          </View>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ fontWeight: '600', fontSize: 17, color: c.ink }}>{label}</Text>
            <Text style={[s.body, { fontSize: 15, lineHeight: 21 }]}>{body}</Text>
          </View>
        </View>
      ))}
      {!enabled && <Text style={s.link}>Applications are paused during this beta.</Text>}
      <Pressable
        style={({ pressed }) => [s.pill, s.row, { opacity: pressed ? 0.7 : 1 }]}
        onPress={() => show(true)}
      >
        <Text style={s.cta}>How screening works</Text>
        <Ionicons name="arrow-forward" color={c.orange} size={19} />
      </Pressable>
      <Pressable style={s.center} onPress={() => router.dismissTo('/(tabs)/menu')}>
        <Text style={s.link}>Back to menu</Text>
      </Pressable>
    </ScrollView>
  );
}
