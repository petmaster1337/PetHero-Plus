import { ui } from './CareBrand';
import { Avatar } from './HomePets';
import { amounts, money } from '@/constants/servicePricing';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import Icon from '@/components/CustomIcon';
import { altitudo, Colors, latitudo } from '@/constants/Constants';
import React from 'react';
import { Data, getDistance } from '@/constants/Services';
import { useAuth } from '@/providers/AuthProvider';

interface HeroFlatListProps {
  hero: any;
  buyIt: (item: any, petType: string, serviceSelected: string) => void;
  petType: string;
  serviceSelected: string;
  isOnline: boolean;
  methods: any;
  user: any;
}

const HeroFlatList: React.FC<HeroFlatListProps> = ({
  hero,
  buyIt,
  petType,
  serviceSelected,
  isOnline,
  methods,
  user,
}) => {
  const key = serviceSelected.trim() as keyof typeof Data;

  const selectProvider = () => {
    buyIt(hero, petType, serviceSelected.trim());
  };

  const distance = () => {
    return getDistance(hero?.user, user);
  };

  const price = hero?.price[0][petType][serviceSelected.trim()];

  const miles = user?.lat && hero?.user?.lat ? distance() : null;
  return (
    <TouchableOpacity onPress={selectProvider} style={ui.card}>
      <View style={ui.row}>
        <Avatar name={hero.user.name || hero.name} uri={hero.user.image} size={56} />
        <View style={{ flex: 1 }}>
          <Text style={ui.subtitle}>{hero.user.name || hero.name}</Text>
          <Text style={ui.body}>
            {isOnline ? 'Online' : 'Offline'}
            {Number.isFinite(miles) ? ' · ' + miles!.toFixed(1) + ' mi' : ''}
          </Text>
        </View>
      </View>
      {!!hero.description && (
        <Text style={ui.body} numberOfLines={3}>
          {hero.description}
        </Text>
      )}
      <Text style={ui.link}>
        ${money(amounts(Number(price)).total)} per {Data[key].payCycle} incl. fees →
      </Text>
    </TouchableOpacity>
  );
};
export default HeroFlatList;
