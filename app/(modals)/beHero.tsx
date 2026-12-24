import React, { useState } from 'react';
import { View } from 'react-native';
import { Redirect } from 'expo-router';
import { useAuth } from '@/providers/AuthProvider';
import BackgroundCheckButton from '@/components/checkr.button';
import HeroRates from '@/components/HeroRates';
import { ui } from '@/components/CareBrand';
export default function HeroForm() {
  const { user } = useAuth();
  const [accepted, setAccepted] = useState(false);
  const [hero, setHero] = useState<any>();
  if (!user?._id) return <Redirect href="/(auth)/loginScreen" />;
  return (
    <View style={ui.screen}>
      {accepted && hero ? (
        <HeroRates hero={hero} register />
      ) : (
        <BackgroundCheckButton
          data={{ name: user.name }}
          setAccepted={setAccepted}
          setHero={setHero}
        />
      )}
    </View>
  );
}
