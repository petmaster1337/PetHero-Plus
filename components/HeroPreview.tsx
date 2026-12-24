import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import type { Card, Species } from '@/services/directory';
import type { DataPropsIndex as Service } from '@/constants/Services';
import { amounts, money } from '@/constants/servicePricing';
import { palette as c, ui as s, offerings } from '@/components/CareBrand';
import { BookingReceipt } from '@/components/BookingReceipt';

type Sample = Card & { sample: true; photo: number; story: string };
export type Profile = Card | Sample;
export const isSample = (hero: Profile): hero is Sample => 'sample' in hero && hero.sample === true;
export const examples: Sample[] = [
  {
    sample: true,
    id: 'demo-fernando',
    name: 'Fernando',
    city: 'St. Cloud',
    state: 'FL',
    rates: { hotel: 35, daycare: 25, visit: 18, walk: 15 },
    photo: require('@/assets/images/tristan-v2.webp'),
    story: 'A quiet place to stay, with morning walks and plenty of time to settle in.',
  },
  {
    sample: true,
    id: 'demo-jefferson',
    name: 'Jefferson',
    city: 'Orlando',
    state: 'FL',
    rates: { visit: 20, walk: 18, daycare: 30, hotel: 45 },
    photo: require('@/assets/images/mollie-v2.webp'),
    story: 'Playtime, a fresh bowl of water and a photo update after every visit.',
  },
];
const units = { hotel: 'night', daycare: 'day', walk: '30 min', visit: '30 min' };
const icons = {
  hotel: 'moon-outline',
  daycare: 'sunny-outline',
  visit: 'home-outline',
  walk: 'paw-outline',
} as const;
export function services(hero: Profile, pet: Species) {
  return (Object.keys(hero.rates) as Service[]).filter(
    (k) =>
      Object.prototype.hasOwnProperty.call(units, k) &&
      !(pet === 'cats' && k === 'walk') &&
      Number(hero.rates[k]) > 0,
  );
}
const location = (hero: Profile) =>
  [hero.city, hero.state, hero.distanceBand].filter(Boolean).join(', ');
function photo(hero: Sample, pet: Species, height: number) {
  return (
    <View>
      <Image
        source={pet === 'cats' ? require('@/assets/images/olive.webp') : hero.photo}
        style={{ width: '100%', height }}
        contentPosition={{ top: hero.id === 'demo-fernando' ? '62%' : '45%' }}
      />
      <View
        style={{
          position: 'absolute',
          top: 13,
          left: 14,
          backgroundColor: c.paper,
          paddingVertical: 6,
          paddingHorizontal: 11,
          borderRadius: 24,
        }}
      >
        <Text style={[s.label, { fontSize: 10 }]}>Demo</Text>
      </View>
    </View>
  );
}
export function ProfileCard({
  hero,
  pet,
  service,
  open,
}: {
  hero: Profile;
  pet: Species;
  service?: Service;
  open: () => void;
}) {
  const options = services(hero, pet);
  const first = service ?? options[0];
  if (!first || !options.includes(first)) return null;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={open}
      style={({ pressed }) => [
        s.card,
        { overflow: 'hidden', padding: 0, gap: 0, opacity: pressed ? 0.8 : 1 },
      ]}
    >
      {isSample(hero) && photo(hero, pet, 156)}
      <View style={{ padding: 17, gap: 12 }}>
        <View style={s.row}>
          <View
            style={[
              s.center,
              { width: 46, height: 46, backgroundColor: c.cream, borderRadius: 23 },
            ]}
          >
            <Text style={[s.subtitle, s.italic]}>{hero.name[0]}</Text>
          </View>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={s.subtitle}>{hero.name}</Text>
            <Text style={{ color: c.muted, fontSize: 14 }}>{location(hero)}</Text>
          </View>
          <View
            style={[s.center, { width: 40, height: 40, backgroundColor: c.ink, borderRadius: 22 }]}
          >
            <Ionicons name="arrow-forward" size={19} color="white" />
          </View>
        </View>
        <View style={[s.between, { borderTopWidth: 1, borderColor: c.line, paddingTop: 12 }]}>
          <Text style={{ flex: 1, color: c.ink, fontWeight: '600', fontSize: 15 }}>
            {offerings[first]}
          </Text>
          <Text style={{ color: c.muted, fontSize: 13 }}>
            <Text style={{ fontWeight: '700', color: c.ink, fontSize: 16 }}>
              ${money(amounts(Number(hero.rates[first])).total)}
            </Text>{' '}
            / {units[first]} incl. fees
          </Text>
        </View>
      </View>
    </Pressable>
  );
}
function days() {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + 1 + i);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  });
}
export function HeroProfile({
  hero,
  pet,
  service,
  close,
  select,
  authenticated,
}: {
  hero: Profile;
  pet: Species;
  service?: Service;
  close: () => void;
  select: (hero: Card, key: Service) => void;
  authenticated: boolean;
}) {
  const options = services(hero, pet);
  const [key, setKey] = useState(service ?? options[0]);
  const [step, setStep] = useState<'profile' | 'review' | 'done'>('profile');
  const [dates] = useState(days);
  const [date, setDate] = useState(0);
  const [qty, setQty] = useState(1);
  const demo = isSample(hero);
  const price = Number(hero.rates[key]) * qty;
  const duration =
    key === 'hotel' || key === 'daycare'
      ? qty + ' ' + units[key] + (qty > 1 ? 's' : '')
      : qty * 30 + ' min';
  const review = step === 'review';
  const done = step === 'done';
  return (
    <ScrollView key={step} contentContainerStyle={s.page}>
      <View style={s.between}>
        <Pressable
          style={[s.row, s.center]}
          accessibilityRole="button"
          onPress={() => (review ? setStep('profile') : close())}
        >
          <Ionicons name="arrow-back" color={c.accent} size={19} />
          <Text style={s.link}>{review ? 'Profile' : 'All Heroes'}</Text>
        </Pressable>
        <Text style={s.label}>{demo ? 'Booking demo' : 'Hero profile'}</Text>
      </View>
      {step === 'profile' ? (
        <>
          {demo && (
            <View style={{ borderRadius: 26, overflow: 'hidden' }}>{photo(hero, pet, 208)}</View>
          )}
          <View style={{ gap: 4 }}>
            <Text style={s.title}>{hero.name}</Text>
            <Text style={s.body}>{location(hero)}</Text>
          </View>
          {demo && <Text style={s.body}>{hero.story}</Text>}
          <Text style={s.label}>Care for {pet}</Text>
          <View style={[s.card, { paddingVertical: 5, gap: 0 }]}>
            {options.map((k, i) => (
              <Pressable
                key={k}
                accessibilityRole="radio"
                accessibilityState={{ checked: key === k }}
                onPress={() => {
                  setKey(k);
                  setQty(1);
                }}
                style={[s.row, { borderTopWidth: i ? 1 : 0, borderColor: c.line, minHeight: 66 }]}
              >
                <Ionicons size={20} color={key === k ? c.accent : c.muted} name={icons[k]} />
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={{ fontSize: 16, color: c.ink, fontWeight: '600' }}>
                    {offerings[k]}
                  </Text>
                  <Text style={{ fontSize: 13, color: c.muted }}>Per {units[k]} · incl. fees</Text>
                </View>
                <Text style={{ fontSize: 16, color: c.ink, fontWeight: '600' }}>
                  ${money(amounts(Number(hero.rates[k])).total)}
                </Text>
                <Ionicons
                  name={key === k ? 'checkmark-circle' : 'ellipse-outline'}
                  size={23}
                  color={key === k ? c.accent : c.line}
                />
              </Pressable>
            ))}
          </View>
          <Pressable
            style={[s.pill, { backgroundColor: c.orange }]}
            accessibilityRole="button"
            onPress={() => (demo ? setStep('review') : select(hero, key))}
          >
            <Text style={[s.cta, { color: c.ink }]}>
              {demo ? 'Try a booking' : authenticated ? 'Select' : 'Sign in to book'}
            </Text>
          </Pressable>
          {demo && (
            <Text style={{ color: c.muted, textAlign: 'center' }}>
              Sample profile and prices · No real booking
            </Text>
          )}
        </>
      ) : (
        <>
          {done && (
            <View
              style={[
                s.center,
                { backgroundColor: c.cream, width: 64, height: 64, borderRadius: 32 },
              ]}
            >
              <Ionicons name="checkmark" color={c.accent} size={34} />
            </View>
          )}
          <Text style={s.title}>{done ? 'Demo complete.' : offerings[key]}</Text>
          <Text style={s.body}>
            {done ? offerings[key] + ' · ' : ''}
            {hero.name} · {pet === 'dogs' ? 'Dog' : 'Cat'} · {hero.city}
          </Text>
          {review ? (
            <>
              <Text style={s.label}>Start date</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8 }}
              >
                {dates.map((d, i) => (
                  <Pressable
                    key={d}
                    accessibilityRole="button"
                    accessibilityState={{ selected: i === date }}
                    style={[s.pill, { backgroundColor: i === date ? c.ink : c.cream }]}
                    onPress={() => setDate(i)}
                  >
                    <Text style={[s.cta, { color: i === date ? 'white' : c.ink }]}>{d}</Text>
                  </Pressable>
                ))}
              </ScrollView>
              <View style={s.between}>
                <Text style={s.subtitle}>{duration}</Text>
                <View style={s.row}>
                  {[-1, 1].map((n) => (
                    <Pressable
                      key={n}
                      accessibilityLabel={n === 1 ? 'Longer' : 'Shorter'}
                      accessibilityRole="button"
                      disabled={qty + n < 1 || qty + n > 7}
                      onPress={() => setQty(qty + n)}
                      style={[
                        s.center,
                        {
                          width: 46,
                          height: 46,
                          borderRadius: 23,
                          backgroundColor: c.cream,
                          opacity: qty + n < 1 || qty + n > 7 ? 0.4 : 1,
                        },
                      ]}
                    >
                      <Ionicons name={n === 1 ? 'add' : 'remove'} size={22} color={c.ink} />
                    </Pressable>
                  ))}
                </View>
              </View>
            </>
          ) : (
            <Text style={s.subtitle}>
              {dates[date]} · {duration}
            </Text>
          )}
          <BookingReceipt price={price} demo />
          <Pressable
            accessibilityRole="button"
            style={[s.pill, { backgroundColor: c.orange }]}
            onPress={() => (done ? close() : setStep('done'))}
          >
            <Text style={[s.cta, { color: c.ink }]}>
              {done ? 'Browse more Heroes' : 'Simulate booking'}
            </Text>
          </Pressable>
        </>
      )}
    </ScrollView>
  );
}
