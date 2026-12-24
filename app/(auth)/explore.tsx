import { amounts, money } from '@/constants/servicePricing';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, useRouter } from 'expo-router';
import * as Location from 'expo-location';
import { Data, DataPropsIndex, priceTypes } from '@/constants/Services';
import { Brand, offerings, palette as c, ui as s } from '@/components/CareBrand';
import { discover, Card, Search } from '@/services/directory';
import { useAuth } from '@/providers/AuthProvider';

export default function Explore() {
  const router = useRouter();
  const { methods, isAuthenticated } = useAuth();
  const [query, setQuery] = useState<Search>({ pet: 'dogs', page: 0 });
  const [city, setCity] = useState('');
  const [list, setList] = useState<Card[]>([]);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [locating, setLocating] = useState(false);
  const [notice, setNotice] = useState('');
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
    setCity(value);
    setQuery({ pet: query.pet, service: query.service, city: value.trim(), page: 0 });
  }
  async function near() {
    const request = ++generation.current;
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
  function choose(hero: Card, service: DataPropsIndex) {
    methods.setChoice({
      id: hero.id,
      name: hero.name,
      service,
      pet: query.pet,
      rate: hero.rates[service],
    });
    router.replace(isAuthenticated ? '/(tabs)/petHero' : '/(auth)/loginScreen');
  }
  return (
    <SafeAreaView style={s.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.page}>
        <View style={s.between}>
          <Brand />
          <Pressable
            style={s.center}
            onPress={() => router.replace(isAuthenticated ? '/(tabs)' : '/(auth)/loginScreen')}
          >
            <Text style={s.link}>{isAuthenticated ? 'Home' : 'Sign in'}</Text>
          </Pressable>
        </View>
        <Text style={s.title}>
          Find your <Text style={s.italic}>Hero.</Text>
        </Text>
        <View style={s.row}>
          <TextInput
            style={[s.field, { flex: 1 }]}
            placeholder="City or city, state"
            accessibilityLabel="City"
            placeholderTextColor={c.muted}
            value={city}
            maxLength={70}
            onChangeText={setCity}
            onSubmitEditing={() => manual(city)}
            returnKeyType="search"
          />
          <Pressable accessibilityRole="button" style={s.pill} onPress={() => manual(city)}>
            <Text style={s.cta}>Search</Text>
          </Pressable>
        </View>
        <View style={s.row}>
          {chip('All areas', !query.city && query.lat === undefined, () => manual(''))}
          {chip(locating ? 'Locating…' : 'Near me', query.lat !== undefined, near)}
        </View>
        <Text style={s.body}>
          {notice ||
            (query.lat !== undefined
              ? 'Within 25 miles of your approximate location.'
              : query.city
                ? 'Showing results for ' + query.city
                : 'Location is optional. Sign in only when you’re ready to book.')}
        </Text>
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
              setQuery({ ...query, service: query.service === key ? undefined : key, page: 0 }),
            );
          })}
        </View>
        <Text style={s.label}>Available Heroes</Text>
        {list.map((hero) => (
          <View key={hero.id} style={s.card}>
            <View style={s.row}>
              <View
                style={[
                  s.center,
                  { width: 48, height: 48, borderRadius: 24, backgroundColor: c.cream },
                ]}
              >
                <Text style={[s.subtitle, s.italic]}>{hero.name[0]}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.subtitle}>{hero.name}</Text>
                <Text style={s.body}>
                  {[hero.city, hero.state, hero.distanceBand].filter(Boolean).join(', ')}
                </Text>
              </View>
            </View>
            {(Object.keys(hero.rates) as DataPropsIndex[])
              .filter((k) => !!Data[k])
              .map((k) => (
                <Pressable
                  key={k}
                  accessibilityRole="button"
                  accessibilityHint="Continue to booking"
                  onPress={() => choose(hero, k)}
                  style={[
                    s.between,
                    { minHeight: 52, borderTopWidth: 1, borderColor: c.line, paddingTop: 8 },
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={s.link}>{offerings[k]}</Text>
                    <Text style={s.body}>
                      ${money(amounts(Number(hero.rates[k])).total)} / {Data[k].payCycle} incl. fees
                    </Text>
                  </View>
                  <Text style={s.link}>{isAuthenticated ? 'Select' : 'Sign in to book'}</Text>
                </Pressable>
              ))}
          </View>
        ))}
        {loading ? (
          <ActivityIndicator accessibilityLabel="Searching" color={c.accent} />
        ) : error ? (
          <View style={s.card}>
            <Text style={s.body}>
              We couldn’t load nearby Heroes. You can still explore services below.
            </Text>
            <Pressable style={s.pill} onPress={() => setQuery({ ...query })}>
              <Text style={s.cta}>Retry</Text>
            </Pressable>
            {priceTypes[query.pet].map((k) => {
              const key = k as DataPropsIndex;
              const descriptions = {
                walk: 'A walk for your dog around the neighborhood.',
                visit: 'A caregiver stops by your home for a check-in.',
                daycare: 'Daytime care at your Hero’s home.',
                hotel: 'Overnight care at your Hero’s home.',
              };
              if (query.service && query.service !== key) return null;
              return (
                <View key={key} style={{ gap: 4, paddingTop: 10 }}>
                  <Text style={s.link}>{offerings[key]}</Text>
                  <Text style={s.body}>{descriptions[key]}</Text>
                </View>
              );
            })}
          </View>
        ) : !list.length ? (
          <Text style={s.body}>
            No available Heroes match this search. Try another area or service.
          </Text>
        ) : more ? (
          <Pressable style={s.pill} onPress={() => setQuery({ ...query, page: query.page + 1 })}>
            <Text style={s.cta}>More Heroes</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
