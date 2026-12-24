import React, { useState, useEffect } from 'react';
import { View, Text, Pressable, TouchableOpacity, ScrollView, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '@/providers/AuthProvider';
import { Ionicons } from '@expo/vector-icons';
import { dayKey, offset, nights, shortDate, localDay, validStay } from '@/constants/boarding';
import { amounts, money } from '@/constants/servicePricing';
import { DataPropsIndex, priceTypes } from '@/constants/Services';
import { bookingProfile } from '@/services/directory';
import { Brand, ui as s, offerings, palette as c } from '@/components/CareBrand';
import { Avatar } from '@/components/HomePets';
import { StartTime } from '@/components/StartTime';
import { StayCalendar } from '@/components/StayCalendar';
import type { PetProps } from '@/constants/interfaces';
const details = {
  hotel: ['moon-outline', 'Overnight at your Hero’s home'],
  walk: ['paw-outline', 'A 30-minute neighborhood walk'],
  visit: ['home-outline', 'A 30-minute visit at your home'],
  daycare: ['sunny-outline', 'A day at your Hero’s home'],
} as const;
export default function PetHero() {
  const router = useRouter();
  const { pets, methods, choice, token } = useAuth();
  const [checking, setChecking] = useState(false);
  const [petInfo, pick] = useState<PetProps | null>(null);
  const [stage, setStage] = useState(0);
  const [serviceSelected, choose] = useState<DataPropsIndex>('walk');
  const [dateTime, setDateTime] = useState(() => {
    const d = localDay(offset(dayKey(new Date()), 1));
    d.setHours(9);
    return d;
  });
  const petType = petInfo?.type === 'cat' ? 'cats' : 'dogs';
  const petServices = priceTypes[petType] as DataPropsIndex[];
  const repetitions = 1;
  useEffect(() => {
    pick(null);
    setStage(0);
  }, [choice?.id, choice?.service, choice?.pet]);
  function selectPet(pet: PetProps | null) {
    pick(pet);
    setStage(0);
    if (!pet) return;
    const species = pet.type === 'cat' ? 'cats' : 'dogs';
    const options = priceTypes[species] as DataPropsIndex[];
    choose(
      choice?.pet === species && options.includes(choice.service) ? choice.service : options[0],
    );
  }
  function next() {
    if (
      serviceSelected === 'hotel' &&
      (!choice?.stay || choice.pet !== petType || choice.service !== 'hotel')
    ) {
      router.push({ pathname: '/(auth)/explore', params: { service: 'hotel', pet: petType } });
      return;
    }
    setStage(1);
  }
  const stay = choice?.service === 'hotel' ? choice.stay : undefined;
  const selectHero = async () => {
    const boarding = serviceSelected === 'hotel';
    if (boarding && (!stay || !validStay(stay, []))) {
      Alert.alert('Choose dates', 'Open your Hero’s profile and choose available nights.');
      return;
    }
    const start = boarding && stay ? localDay(stay.start) : dateTime;
    const units = boarding && stay ? nights(stay) : repetitions;
    if (
      !petInfo?.uid ||
      !petServices.includes(serviceSelected) ||
      !(start.getTime() > Date.now())
    ) {
      Alert.alert('Check your booking', 'Select a pet, an available service and a future time.');
      return;
    }
    if (checking) return;
    if (choice) {
      if (choice.pet !== petInfo.type + 's' || choice.service !== serviceSelected) {
        Alert.alert(
          'Check your selection',
          'Choose a matching pet and service, or clear the selected Hero.',
        );
        return;
      }
      try {
        setChecking(true);
        const profile = await bookingProfile(choice, token);
        if (profile.price[0][choice.pet][choice.service] !== choice.rate) {
          Alert.alert('Rate changed', 'Please review the new price before booking.');
          router.push('/(auth)/explore');
          return;
        }
        router.push({
          pathname: '/hero/schedule',
          params: {
            item: JSON.stringify(profile),
            petType: choice.pet,
            serviceSelected: choice.service,
            petInfo: JSON.stringify(petInfo),
            date: String(start.getTime()),
            size: String(units),
          },
        });
        return;
      } catch {
        Alert.alert('Could not confirm this Hero', 'Check availability or sign in again.');
        return;
      } finally {
        setChecking(false);
      }
    }
    router.push({
      pathname: '/hero/selecting',
      params: {
        date: dateTime.getTime(),
        pet: JSON.stringify(petInfo),
        service: serviceSelected,
        size: repetitions,
        avoid: JSON.stringify([]),
      },
    });
  };

  return (
    <SafeAreaView edges={['top']} style={s.screen}>
      <ScrollView
        key={stage}
        contentContainerStyle={[s.page, { paddingBottom: 138 }]}
        showsVerticalScrollIndicator={false}
      >
        {stage === 0 ? (
          <>
            <Pressable accessibilityLabel="PetHero home" onPress={() => router.navigate('/(tabs)')}>
              <Brand />
            </Pressable>
            <Text style={s.title}>
              Find <Text style={s.italic}>care.</Text>
            </Text>
            {choice ? (
              <View style={[s.card, s.between]}>
                <Text style={[s.body, { flex: 1 }]}>
                  {offerings[choice.service]} with {choice.name} · $
                  {money(amounts(choice.rate * (stay ? nights(stay) : 1)).total)}
                </Text>
                <Pressable
                  onPress={() => {
                    methods.setChoice(null);
                    selectPet(null);
                  }}
                  style={s.center}
                >
                  <Text style={s.link}>Clear</Text>
                </Pressable>
              </View>
            ) : (
              <Pressable
                accessibilityRole="button"
                style={[s.row, { borderRadius: 20, backgroundColor: c.cream, padding: 17 }]}
                onPress={() =>
                  router.push({
                    pathname: '/(auth)/explore',
                    params: { pet: petInfo ? petType : pets[0]?.type === 'cat' ? 'cats' : 'dogs' },
                  })
                }
              >
                <Ionicons name="search-outline" size={24} color={c.accent} />
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={{ fontWeight: '600', fontSize: 17, color: c.ink }}>
                    Browse Heroes
                  </Text>
                  <Text style={{ color: c.muted }}>Search by city or near you</Text>
                </View>
                <Ionicons name="arrow-forward" size={20} color={c.ink} />
              </Pressable>
            )}
            <View style={s.between}>
              <Text style={[s.subtitle, { flex: 1, fontSize: 23 }]}>
                {petInfo ? 'Care for' : 'Choose a pet'}
              </Text>
              <Pressable
                accessibilityRole="button"
                style={s.center}
                onPress={() => (petInfo ? selectPet(null) : router.push('/(modals)/addPet'))}
              >
                <Text style={s.link}>{petInfo ? 'Change' : '+ Add pet'}</Text>
              </Pressable>
            </View>
            {(petInfo ? [petInfo] : pets).map((pet) => (
              <TouchableOpacity
                key={pet.uid}
                accessibilityRole="button"
                style={[s.card, s.row, { padding: 13, borderRadius: 20 }]}
                onPress={() => selectPet(petInfo ? null : pet)}
              >
                <Avatar pet uri={pet.image} />
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={{ fontSize: 19, fontWeight: '600', color: c.ink }}>{pet.name}</Text>
                  <Text style={{ color: c.muted }}>{pet.type === 'cat' ? 'Cat' : 'Dog'}</Text>
                </View>
                <Ionicons
                  name={petInfo ? 'checkmark-circle' : 'chevron-forward'}
                  color={petInfo ? c.accent : c.muted}
                  size={22}
                />
              </TouchableOpacity>
            ))}
            {!pets.length && <Text style={s.body}>Add a pet to choose a service and dates.</Text>}
            {!petInfo && !choice && (
              <View style={{ gap: 15, paddingTop: 10 }}>
                <Text style={s.subtitle}>Explore services</Text>
                {(['hotel', 'daycare', 'visit', 'walk'] as const).map((k) => (
                  <Pressable
                    key={k}
                    accessibilityRole="button"
                    style={[
                      s.row,
                      {
                        minHeight: 59,
                        borderBottomWidth: 1,
                        borderColor: c.line,
                        paddingBottom: 11,
                      },
                    ]}
                    onPress={() =>
                      router.push({
                        pathname: '/(auth)/explore',
                        params: {
                          service: k,
                          pet: k !== 'walk' && pets[0]?.type === 'cat' ? 'cats' : 'dogs',
                        },
                      })
                    }
                  >
                    <Ionicons name={details[k][0]} size={22} color={c.accent} />
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text style={{ fontSize: 16, fontWeight: '600', color: c.ink }}>
                        {offerings[k]}
                      </Text>
                      <Text style={{ color: c.muted }}>{details[k][1]}</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={17} color={c.muted} />
                  </Pressable>
                ))}
              </View>
            )}
            {petInfo && (
              <>
                <Text style={s.subtitle}>Choose a service</Text>
                <View style={[s.card, { paddingVertical: 6, gap: 0 }]}>
                  {petServices
                    .filter((k) => !choice || choice.service === k)
                    .map((k, i) => (
                      <TouchableOpacity
                        key={k}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: serviceSelected === k }}
                        onPress={() => choose(k)}
                        style={[
                          s.row,
                          {
                            minHeight: 68,
                            paddingVertical: 10,
                            borderTopWidth: i ? 1 : 0,
                            borderColor: c.line,
                          },
                        ]}
                      >
                        <Ionicons name={details[k][0]} size={21} color={c.accent} />
                        <View style={{ flex: 1, gap: 4 }}>
                          <Text style={{ fontSize: 16, fontWeight: '600', color: c.ink }}>
                            {offerings[k]}
                          </Text>
                          <Text style={{ color: c.muted }}>{details[k][1]}</Text>
                        </View>
                        <Ionicons
                          name={serviceSelected === k ? 'checkmark-circle' : 'ellipse-outline'}
                          size={22}
                          color={serviceSelected === k ? c.accent : c.muted}
                        />
                      </TouchableOpacity>
                    ))}
                </View>
                {choice && choice.pet !== petType ? (
                  <Text style={s.body}>
                    Choose a matching pet or clear this Hero to start over.
                  </Text>
                ) : (
                  <TouchableOpacity style={s.pill} onPress={next}>
                    <Text style={s.cta}>Next</Text>
                  </TouchableOpacity>
                )}
              </>
            )}
          </>
        ) : (
          <>
            <Pressable
              accessibilityRole="button"
              onPress={() => setStage(0)}
              style={[s.row, { minHeight: 44 }]}
            >
              <Ionicons name="arrow-back" size={19} color={c.accent} />
              <Text style={s.link}>Change service</Text>
            </Pressable>
            <Text style={s.subtitle}>
              {offerings[serviceSelected]} for {petInfo?.name}
            </Text>
            {stay && serviceSelected === 'hotel' ? (
              <View style={s.card}>
                <Text style={s.label}>Boarding with {choice?.name}</Text>
                <Text style={s.subtitle}>
                  {shortDate(stay.start)} – {shortDate(stay.end)} · {nights(stay)}{' '}
                  {nights(stay) === 1 ? 'night' : 'nights'}
                </Text>
                <Pressable
                  style={s.center}
                  onPress={() =>
                    router.push({
                      pathname: '/(auth)/explore',
                      params: { service: 'hotel', pet: petType, heroId: choice?.id },
                    })
                  }
                >
                  <Text style={s.link}>Change dates or Hero</Text>
                </Pressable>
              </View>
            ) : (
              <>
                <StayCalendar
                  single
                  allowToday
                  blocked={[]}
                  value={{ start: dayKey(dateTime), end: '' }}
                  onChange={({ start }) => {
                    const next = localDay(start);
                    next.setHours(dateTime.getHours(), dateTime.getMinutes(), 0, 0);
                    setDateTime(next);
                  }}
                />
                <StartTime value={dateTime} onChange={setDateTime} />
                {dateTime.getTime() <= Date.now() && (
                  <Text style={s.link}>Choose a future time.</Text>
                )}
              </>
            )}
            <TouchableOpacity style={s.pill} disabled={checking} onPress={selectHero}>
              <Text style={s.cta}>
                {checking ? 'Checking…' : choice ? 'Review booking' : ' Choose Hero '}
              </Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
