import { ui, offerings } from '@/components/CareBrand';
import { Pressable } from 'react-native';
import { altitudo, Colors, latitudo } from '@/constants/Constants';
import { useRouter, useLocalSearchParams } from 'expo-router';
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/providers/AuthProvider';
import HeroFlatList from '@/components/heroFlatList';

const HeroSelecting = () => {
  const { date, pet, service, size, avoid, additional } = useLocalSearchParams();
  const [filteredHeroes, setFilteredHeroes] = useState<any[]>([]);
  const { token, neighbors, methods, user } = useAuth();
  const router = useRouter();
  const petInfo = JSON.parse(pet as string);
  const avoidInfo = JSON.parse(avoid as string);

  const populateHeroes = async () => {
    let day = new Date(parseInt(`${date}`));
    let answer = [];
    let current;
    let ignore = false;
    if (neighbors) {
      for (const hero of neighbors) {
        if (!hero?.user?._id || !hero.price?.[0]?.[`${petInfo.type}s`]) continue;
        methods.checkUserOnline(hero.user._id, (isOnline: boolean) => {
          hero.online = isOnline;
        });

        ignore = false;
        const servicePrice = hero.price[0][`${petInfo.type}s`.trim()][`${service}`.trim()];
        if (
          servicePrice === 0 ||
          servicePrice === null ||
          servicePrice === undefined ||
          avoidInfo.includes(hero._id) ||
          hero.uid === user.uid
        ) {
          continue;
        }
        if (!ignore) {
          answer.push(hero);
        }
      }
    }
    let orderedAnswer = toSorted(answer);

    setFilteredHeroes(orderedAnswer);
  };

  function toSorted(list: any) {
    return list.sort((a: any, b: any) => {
      if (a.super > b.super) {
        return -1;
      } else if (a.super < b.super) {
        return 1;
      } else if (
        a.price[0][`${petInfo.type}s`.trim()][`${service}`.trim()] >
        b.price[0][`${petInfo.type}s`.trim()][`${service}`.trim()]
      ) {
        return 1;
      } else {
        return -1;
      }
    });
  }

  useEffect(() => {
    if (user?._id) populateHeroes();
  }, [neighbors, user?._id, pet, service, avoid]);

  useEffect(() => {
    if (user?._id) methods.registerForPushNotificationsAsync(); // Enable notification
  }, []);

  const buyIt = async (item: any, petType: string, serviceSelected: string) => {
    router.push({
      pathname: '/hero/schedule',
      params: {
        item: JSON.stringify(item),
        petType: String(petType).trim(),
        serviceSelected: String(serviceSelected).trim(),
        petInfo: JSON.stringify(petInfo),
        date: String(date),
        size: String(size),
        additional: String(additional || ''),
      },
    });
  };

  return (
    <View style={ui.screen}>
      <FlatList
        data={filteredHeroes}
        contentContainerStyle={ui.page}
        keyExtractor={(item) => item.uid}
        ListHeaderComponent={
          <Text style={ui.label}>
            {offerings[String(service).trim() as keyof typeof offerings]} for {petInfo.name}
          </Text>
        }
        renderItem={({ item }) => (
          <HeroFlatList
            hero={item}
            buyIt={buyIt}
            petType={petInfo.type + 's'}
            serviceSelected={String(service).trim()}
            isOnline={item.online}
            methods={methods}
            user={user}
          />
        )}
        ListEmptyComponent={
          <View style={ui.card}>
            <Text style={ui.subtitle}>No matches nearby</Text>
            <Text style={ui.body}>Try a different date or browse caregivers by city.</Text>
            <Pressable style={ui.pill} onPress={() => router.push('/(auth)/explore')}>
              <Text style={ui.cta}>Browse Heroes</Text>
            </Pressable>
          </View>
        }
      />
    </View>
  );
};
export default HeroSelecting;
