import { Stack, useRouter } from 'expo-router';
import React from 'react';
import SetHeader from '@/components/default.menu';

const LayoutModals = () => {
  const router = useRouter();

  return (
    <Stack
      screenOptions={{
        presentation: 'card',
        headerTransparent: false,
        headerTitle: '',
        animation: 'default',
      }}
    >
      <Stack.Screen
        name="pet"
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="beHero"
        options={{
          header: () => <SetHeader title="" style={{ marginTop: 0 }} />,
        }}
      />
      <Stack.Screen
        name="infoHeroes"
        options={{
          header: () => <SetHeader title="" style={{ marginTop: 0 }} />,
        }}
      />
      <Stack.Screen
        name="setPrices"
        options={{
          header: () => <SetHeader title="" style={{ marginTop: 0 }} />,
        }}
      />
      <Stack.Screen
        name="addPet"
        options={{
          headerShown: false,
        }}
      />
    </Stack>
  );
};

export default LayoutModals;
