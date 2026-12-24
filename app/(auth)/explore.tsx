import StudioEntry from '@/components/StudioEntry';
import { portraitFor } from '@/components/ProfilePortrait';
import type { Stay } from '@/constants/boarding';
import { Ionicons } from '@expo/vector-icons';
import { BOOKING_DEMO } from '@/constants/featureFlags';
import {
  examples,
  ProfileCard,
  HeroProfile,
  isSample,
  Profile,
  services,
} from '@/components/HeroPreview';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import * as Location from 'expo-location';
import { Data, DataPropsIndex, priceTypes } from '@/constants/Services';
import { Brand, offerings, palette as c, ui as s } from '@/components/CareBrand';
import { discover, Card, Search } from '@/services/directory';
import { useAuth } from '@/providers/AuthProvider';

export default function Explore() {
  const router = useRouter();
  const { methods, isAuthenticated, user } = useAuth();
  const initial = useLocalSearchParams();
  const [query, setQuery] = useState<Search>({
    id:
      typeof initial.heroId === 'string' && /^[a-z0-9]{24}$/i.test(initial.heroId)
        ? initial.heroId
        : undefined,
    pet: initial.pet === 'cats' ? 'cats' : 'dogs',
    service:
      typeof initial.service === 'string' &&
      ['walk', 'visit', 'daycare', 'hotel'].includes(initial.service)
        ? (initial.service as DataPropsIndex)
        : undefined,
    page: 0,
  });
  const [city, setCity] = useState('');
  const [list, setList] = useState<Card[]>([]);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [locating, setLocating] = useState(false);
  const [notice, setNotice] = useState('');
  const [portraits, setPortraits] = useState<Record<string, string | undefined>>({});
  useEffect(() => {
    if (!BOOKING_DEMO) return;
    let active = true;
    for (const sample of examples)
      portraitFor(sample.id)
        .then((url) => {
          if (active && url) setPortraits((old) => ({ ...old, [sample.id]: url }));
        })
        .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  const [profile, setProfile] = useState<Profile>();
  const [filters, setFilters] = useState(false);
  const [preview, setPreview] = useState(false);
  const generation = useRef(0);
  useEffect(() => {
    const ctrl = new AbortController();
    let active = true;
    const timer = setTimeout(() => ctrl.abort(), 15000);
    setLoading(true);
    setError(false);
    setMore(false);
    if (!query.page) setList([]);
    discover(query, ctrl.signal)
      .then((result) => {
        if (!active) return;
        setList((prev) => (query.page ? [...prev, ...result.heroes] : result.heroes));
        setMore(result.hasMore);
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        clearTimeout(timer);
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [query]);
  useEffect(
    () => () => {
      generation.current++;
    },
    [],
  );
  function manual(value: string) {
    generation.current++;
    setLocating(false);
    setNotice('');
    setPreview(false);
    setCity(value);
    setQuery({ pet: query.pet, service: query.service, city: value.trim(), page: 0 });
  }
  async function near() {
    const request = ++generation.current;
    setPreview(false);
    setLocating(true);
    setNotice('');
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) throw new Error();
      const { coords } = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      if (request !== generation.current) return;
      setCity('');
      setQuery((q) => ({
        pet: q.pet,
        service: q.service,
        lat: +coords.latitude.toFixed(2),
        lng: +coords.longitude.toFixed(2),
        page: 0,
      }));
    } catch {
      if (request === generation.current) {
        manual('');
        setNotice('Location unavailable. Browse the list or enter a city.');
      }
    } finally {
      if (request === generation.current) setLocating(false);
    }
  }
  const chip = (label: string, selected: boolean, action: () => void) => (
    <Pressable
      key={label}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={action}
      style={[
        s.pill,
        { minHeight: 44, paddingHorizontal: 15, backgroundColor: selected ? c.ink : c.cream },
      ]}
    >
      <Text style={{ color: selected ? 'white' : c.ink, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
  function choose(hero: Card, service: DataPropsIndex, stay?: Stay) {
    if (isSample(hero) || hero.id.startsWith('demo-')) return;
    methods.setChoice({
      id: hero.id,
      name: hero.name,
      service,
      pet: query.pet,
      rate: hero.rates[service],
      stay,
    });
    router.replace(isAuthenticated ? '/(tabs)/petHero' : '/(auth)/loginScreen');
  }
  const live = list.filter((h) => {
    const keys = services(h, query.pet);
    return query.service ? keys.includes(query.service) : keys.length > 0;
  });
  const showDemo =
    BOOKING_DEMO &&
    !query.id &&
    (preview || (!live.length && !query.city && query.lat === undefined));
  const visible = showDemo
    ? examples.map((sample) => ({
        ...sample,
        image:
          portraits[sample.id] ||
          (isAuthenticated &&
          user?.name?.trim().split(/\s+/)[0]?.toLowerCase() === sample.name.toLowerCase() &&
          user.image?.startsWith('https://')
            ? user.image
            : undefined),
      }))
    : live;
  const tag =
    (query.pet === 'cats' ? 'Cats' : 'Dogs') +
    (query.service ? ' · ' + offerings[query.service] : '');
  return (
    <SafeAreaView style={s.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      {profile ? (
        <HeroProfile
          hero={profile}
          updatePhoto={(url) => {
            setPortraits((old) => ({ ...old, [profile.id]: url }));
            setProfile({ ...profile, image: url });
          }}
          pet={query.pet}
          service={query.service}
          close={() => setProfile(undefined)}
          select={choose}
          authenticated={isAuthenticated}
        />
      ) : (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.page}>
          <View style={[s.between, { flexWrap: 'wrap' }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="PetHero home"
              onPress={() => router.dismissTo(isAuthenticated ? '/(tabs)' : '/(auth)/loginScreen')}
            >
              <Brand />
            </Pressable>
            <Pressable
              style={s.center}
              onPress={() => router.replace(isAuthenticated ? '/(tabs)' : '/(auth)/loginScreen')}
            >
              <Text style={s.link}>{isAuthenticated ? 'Home' : 'Sign in'}</Text>
            </Pressable>
          </View>
          <Text style={s.title} adjustsFontSizeToFit numberOfLines={1}>
            Find your <Text style={s.italic}>Hero.</Text>
          </Text>
          <View style={{ gap: 3 }}>
            <View style={s.row}>
              <View
                style={[s.row, s.field, { flex: 1, borderRadius: 26, paddingRight: 4, gap: 6 }]}
              >
                <Ionicons name="location-outline" color={c.accent} size={20} />
                <TextInput
                  accessibilityLabel="City"
                  placeholder="Search city"
                  returnKeyType="search"
                  maxLength={70}
                  placeholderTextColor={c.muted}
                  style={{ flex: 1, minWidth: 0, minHeight: 50, fontSize: 16, color: c.ink }}
                  value={city}
                  onChangeText={setCity}
                  onSubmitEditing={() => manual(city)}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Search"
                  style={[
                    s.center,
                    { backgroundColor: c.orange, width: 44, height: 44, borderRadius: 23 },
                  ]}
                  onPress={() => manual(city)}
                >
                  <Ionicons name="search" size={21} color={c.ink} />
                </Pressable>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Filters"
                accessibilityState={{ expanded: filters }}
                style={[
                  s.center,
                  {
                    width: 52,
                    height: 52,
                    backgroundColor: filters ? c.ink : c.cream,
                    borderRadius: 26,
                  },
                ]}
                onPress={() => setFilters(!filters)}
              >
                <Ionicons name="options-outline" size={23} color={filters ? 'white' : c.ink} />
              </Pressable>
            </View>
            <View style={[s.between, { flexWrap: 'wrap' }]}>
              <Pressable style={[s.center, s.row, { gap: 5 }]} onPress={() => setFilters(!filters)}>
                <Text style={{ color: c.muted, fontSize: 14 }}>{tag}</Text>
                <Ionicons
                  name={filters ? 'chevron-up' : 'chevron-down'}
                  color={c.muted}
                  size={14}
                />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                style={[s.center, s.row, { gap: 6 }]}
                disabled={locating}
                onPress={near}
              >
                <Ionicons name="navigate-outline" size={16} color={c.accent} />
                <Text style={s.link}>{locating ? 'Locating…' : 'Near me'}</Text>
              </Pressable>
            </View>
            {(query.city || query.lat !== undefined) && (
              <View style={[s.between, { flexWrap: 'wrap' }]}>
                <Text style={[s.body, { flex: 1 }]}>{query.city || 'Within 25 miles'}</Text>
                <Pressable style={s.center} onPress={() => manual('')}>
                  <Text style={s.link}>All areas</Text>
                </Pressable>
              </View>
            )}
            {!!notice && <Text style={s.body}>{notice}</Text>}
          </View>
          {filters && (
            <View style={s.card}>
              <View style={[s.between, { flexWrap: 'wrap' }]}>
                <Text style={s.subtitle}>Filters</Text>
                <Pressable style={s.center} onPress={() => setFilters(false)}>
                  <Text style={s.link}>Done</Text>
                </Pressable>
              </View>
              <View style={s.row}>
                {(['dogs', 'cats'] as const).map((p) =>
                  chip(p === 'dogs' ? 'Dogs' : 'Cats', query.pet === p, () =>
                    setQuery({ ...query, pet: p, service: undefined, page: 0 }),
                  ),
                )}
              </View>
              <View style={[s.row, { flexWrap: 'wrap', gap: 6 }]}>
                {priceTypes[query.pet].map((k) => {
                  const key = k as DataPropsIndex;
                  return chip(offerings[key], query.service === key, () =>
                    setQuery({
                      ...query,
                      service: query.service === key ? undefined : key,
                      page: 0,
                    }),
                  );
                })}
              </View>
            </View>
          )}
          {!isAuthenticated && !query.id && !filters && <StudioEntry guest />}
          {showDemo && (
            <View style={[s.between, { flexWrap: 'wrap' }]}>
              <Text style={s.label}>Try a booking</Text>
              <Text style={{ fontSize: 13, color: c.muted }}>Sample profiles</Text>
            </View>
          )}
          {query.id && (
            <Pressable style={s.center} onPress={() => manual('')}>
              <Text style={s.link}>Browse all Heroes</Text>
            </Pressable>
          )}
          {visible.map((hero) => (
            <ProfileCard
              key={hero.id}
              hero={hero}
              service={query.service}
              pet={query.pet}
              open={() => setProfile(hero)}
            />
          ))}
          {preview ? (
            <Pressable style={s.center} onPress={() => setPreview(false)}>
              <Text style={s.link}>Back to search results</Text>
            </Pressable>
          ) : loading ? (
            <ActivityIndicator accessibilityLabel="Searching" color={c.accent} />
          ) : error ? (
            <View style={s.card}>
              <Text style={s.body}>Live profiles are temporarily unavailable.</Text>
              <Pressable style={s.center} onPress={() => setQuery({ ...query })}>
                <Text style={s.link}>Retry</Text>
              </Pressable>
              {!showDemo &&
                priceTypes[query.pet].map((k) => {
                  const key = k as DataPropsIndex;
                  return query.service && query.service !== key ? null : (
                    <View key={k} style={{ gap: 4 }}>
                      <Text style={s.link}>{offerings[key]}</Text>
                      <Text style={s.body}>{Data[key].description}</Text>
                    </View>
                  );
                })}
            </View>
          ) : !live.length && !showDemo ? (
            <Text style={s.body}>No Heroes match this search. Try another area or service.</Text>
          ) : more ? (
            <Pressable style={s.pill} onPress={() => setQuery({ ...query, page: query.page + 1 })}>
              <Text style={s.cta}>More Heroes</Text>
            </Pressable>
          ) : null}
          {BOOKING_DEMO && !showDemo && (
            <Pressable
              style={s.pill}
              onPress={() => {
                manual('');
                setPreview(true);
              }}
            >
              <Text style={s.cta}>Try a booking demo</Text>
            </Pressable>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
