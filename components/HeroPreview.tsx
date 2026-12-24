import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Portrait, PhotoControl, AboutHero } from '@/components/ProfilePortrait';
import { StayCalendar } from '@/components/StayCalendar';
import { StartTime } from './StartTime';
import {
  dayKey,
  localDay,
  offset,
  Stay,
  emptyStay,
  nights,
  sampleBlocks,
  shortDate,
  validStay,
} from '@/constants/boarding';
import { boardingAvailability } from '@/services/directory';
import { Ionicons } from '@expo/vector-icons';
import type { Card, Species } from '@/services/directory';
import type { DataPropsIndex as Service } from '@/constants/Services';
import { amounts, money } from '@/constants/servicePricing';
import { palette as c, ui as s, offerings } from '@/components/CareBrand';
import { BookingReceipt } from '@/components/BookingReceipt';

type Sample = Card & { sample: true };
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
    interests: 'Slow walks, games of fetch and quiet time on the couch.',
    routine:
      'I follow your feeding schedule, make time for outdoor breaks and send an update before bedtime.',
    about: 'A quiet place to stay, with morning walks and plenty of time to settle in.',
  },
  {
    sample: true,
    id: 'demo-jefferson',
    name: 'Jefferson',
    city: 'Orlando',
    state: 'FL',
    rates: { visit: 20, walk: 18, daycare: 30, hotel: 45 },
    interests: 'Puzzle toys, exploring new trails and teaching a favorite trick.',
    routine:
      'I start with a meet and greet, check food and water, then plan playtime around your pet’s energy.',
    about: 'Playtime, a fresh bowl of water and a photo update after every visit.',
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
      <View style={{ padding: 17, gap: 14 }}>
        <View style={s.row}>
          <Portrait hero={hero} size={74} />
          <View style={{ flex: 1, gap: 3 }}>
            {isSample(hero) && <Text style={[s.label, { fontSize: 10 }]}>Demo</Text>}
            <Text style={s.subtitle}>{hero.name}</Text>
            <Text style={{ color: c.muted, fontSize: 14 }}>{location(hero)}</Text>
          </View>
          <View
            style={[s.center, { width: 40, height: 40, backgroundColor: c.ink, borderRadius: 22 }]}
          >
            <Ionicons name="arrow-forward" size={19} color="white" />
          </View>
        </View>
        {!!hero.about && (
          <Text style={s.body} numberOfLines={2}>
            {hero.about}
          </Text>
        )}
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
export function HeroProfile({
  hero,
  pet,
  service,
  close,
  select,
  authenticated,
  updatePhoto,
}: {
  hero: Profile;
  pet: Species;
  service?: Service;
  close: () => void;
  select: (hero: Card, key: Service, stay?: Stay) => void;
  authenticated: boolean;
  updatePhoto?: (url?: string) => void;
}) {
  const options = services(hero, pet);
  const [key, setKey] = useState(service ?? options[0]);
  const [step, setStep] = useState<'profile' | 'review' | 'done'>('profile');
  const [visit, setVisit] = useState(() => {
    const d = localDay(offset(dayKey(new Date()), 1));
    d.setHours(9);
    return d;
  });
  const [qty, setQty] = useState(1);
  const demo = isSample(hero);
  const boarding = key === 'hotel';
  const [stay, setStay] = useState<Stay>(emptyStay);
  const [blocked, setBlocked] = useState<string[] | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [retry, refresh] = useState(0);
  useEffect(() => {
    if (!boarding || demo || step !== 'review') return;
    const ctrl = new AbortController();
    let active = true;
    const timer = setTimeout(() => ctrl.abort(), 12000);
    setUnavailable(false);
    setBlocked(null);
    boardingAvailability(hero.id, pet, ctrl.signal)
      .then((value) => {
        if (active) setBlocked(value);
      })
      .catch(() => {
        if (active) setUnavailable(true);
      })
      .finally(() => clearTimeout(timer));
    return () => {
      active = false;
      ctrl.abort();
      clearTimeout(timer);
    };
  }, [step, hero.id, pet, demo, boarding, retry]);
  const taken = demo ? sampleBlocks(hero.id) : blocked;
  const ready = boarding ? !!taken && validStay(stay, taken) : visit.getTime() > Date.now();
  const price = Number(hero.rates[key]) * (boarding ? nights(stay) : qty);
  const duration =
    key === 'hotel' || key === 'daycare'
      ? qty + ' ' + units[key] + (qty > 1 ? 's' : '')
      : qty * 30 + ' min';
  const review = step === 'review';
  const done = step === 'done';
  return (
    <View style={s.screen}>
      <ScrollView
        key={step}
        contentContainerStyle={[s.page, review && { paddingTop: 4, gap: 12, paddingBottom: 20 }]}
      >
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
            <View
              style={{
                backgroundColor: c.cream,
                padding: 20,
                borderRadius: 28,
                gap: 10,
                alignItems: 'center',
              }}
            >
              <Portrait hero={hero} size={114} />
              <Text style={s.title}>{hero.name}</Text>
              <Text style={s.body}>{location(hero)}</Text>
              {demo && <Text style={s.label}>Sample profile</Text>}
            </View>
            {demo && updatePhoto && (
              <View>
                <PhotoControl id={hero.id} update={updatePhoto} />
                <Text style={{ fontSize: 13, color: c.muted }}>
                  Your photo stays on this device.
                </Text>
              </View>
            )}
            <AboutHero hero={hero} />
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
                    <Text style={{ fontSize: 13, color: c.muted }}>
                      Per {units[k]} · incl. fees
                    </Text>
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
              onPress={() => (demo || boarding ? setStep('review') : select(hero, key))}
            >
              <Text style={[s.cta, { color: c.ink }]}>
                {demo
                  ? 'Try a booking'
                  : boarding
                    ? 'Check dates'
                    : authenticated
                      ? 'Select'
                      : 'Sign in to book'}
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
            <View style={s.row}>
              <Portrait hero={hero} size={50} />
              <View style={{ flex: 1 }}>
                <Text style={[s.subtitle, { fontSize: 27 }]}>
                  {done ? 'Demo complete.' : offerings[key]}
                </Text>
                <Text style={s.body}>
                  {done ? offerings[key] + ' · ' : ''}
                  {hero.name} · {pet === 'dogs' ? 'Dog' : 'Cat'} · {hero.city}
                </Text>
              </View>
            </View>
            {boarding ? (
              done ? (
                <Text style={s.subtitle}>
                  {shortDate(stay.start)} – {shortDate(stay.end)} · {nights(stay)}{' '}
                  {nights(stay) === 1 ? 'night' : 'nights'}
                </Text>
              ) : taken ? (
                <StayCalendar value={stay} onChange={setStay} blocked={taken} demo={demo} />
              ) : unavailable ? (
                <View style={s.card}>
                  <Text style={s.body}>
                    We couldn’t verify this Hero’s calendar. Try again before booking.
                  </Text>
                  <Pressable style={s.center} onPress={() => refresh(retry + 1)}>
                    <Text style={s.link}>Retry</Text>
                  </Pressable>
                </View>
              ) : (
                <Text style={s.body}>Checking available nights…</Text>
              )
            ) : review ? (
              <>
                <StayCalendar
                  single
                  value={{ start: dayKey(visit), end: '' }}
                  blocked={[]}
                  onChange={({ start }) => {
                    const next = localDay(start);
                    next.setHours(visit.getHours(), visit.getMinutes(), 0, 0);
                    setVisit(next);
                  }}
                />
                <View style={[s.card, { paddingVertical: 9, gap: 6 }]}>
                  <StartTime value={visit} onChange={setVisit} />
                  <View
                    style={[s.between, { borderTopWidth: 1, borderColor: c.line, paddingTop: 7 }]}
                  >
                    <Text style={{ color: c.ink, fontSize: 16, fontWeight: '500' }}>Duration</Text>
                    <View style={[s.row, { gap: 6 }]}>
                      {[-1, 1].map((n) => (
                        <View key={n} style={[s.row, { gap: 6 }]}>
                          {n === 1 && (
                            <Text style={{ fontSize: 15, color: c.ink, fontWeight: '600' }}>
                              {duration}
                            </Text>
                          )}
                          <Pressable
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
                        </View>
                      ))}
                    </View>
                  </View>
                </View>
              </>
            ) : (
              <Text style={s.subtitle}>
                {shortDate(dayKey(visit))} ·{' '}
                {visit.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })} ·{' '}
                {duration}
              </Text>
            )}

            {(done || ready) && <BookingReceipt price={price} demo={demo} estimate={!demo} />}
            {done && (
              <Pressable accessibilityRole="button" style={s.pill} onPress={close}>
                <Text style={s.cta}>Browse more Heroes</Text>
              </Pressable>
            )}
          </>
        )}
      </ScrollView>
      {review && (
        <View style={{ borderTopWidth: 1, borderColor: c.line, backgroundColor: 'white' }}>
          <View
            style={[s.page, { paddingHorizontal: 17, paddingTop: 10, paddingBottom: 12, gap: 7 }]}
          >
            <View style={s.between}>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={{ fontSize: 13, color: c.muted }}>
                  {boarding
                    ? ready
                      ? nights(stay) + (nights(stay) === 1 ? ' night' : ' nights')
                      : stay.start
                        ? 'Check-out'
                        : 'Check-in'
                    : duration +
                      ' · ' +
                      visit.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
                  {ready && boarding ? ' · incl. fees' : ''}
                </Text>
                <Text accessibilityLiveRegion="polite" style={[s.subtitle, { fontSize: 22 }]}>
                  {ready
                    ? '$' + money(amounts(price).total)
                    : boarding
                      ? 'Select dates'
                      : 'Pick a time'}
                </Text>
              </View>
              {ready ? (
                <Pressable
                  accessibilityRole="button"
                  style={[
                    s.pill,
                    { backgroundColor: c.orange, maxWidth: '59%', paddingHorizontal: 14 },
                  ]}
                  onPress={() => (demo ? setStep('done') : select(hero, key, stay))}
                >
                  <Text style={[s.cta, { color: c.ink, textAlign: 'center', fontSize: 15 }]}>
                    {demo ? 'Simulate booking' : authenticated ? 'Continue' : 'Sign in to book'}
                  </Text>
                </Pressable>
              ) : (
                <Ionicons name="calendar-outline" color={c.accent} size={23} />
              )}
            </View>
            <Text style={{ color: c.muted, fontSize: 12, textAlign: 'center' }}>
              {demo ? 'Demo only · No request or payment' : 'Estimate only · Review before booking'}
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}
