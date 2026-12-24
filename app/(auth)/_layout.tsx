import { Stack } from 'expo-router';
import React from 'react';

const LayoutAuth = () => {
  return (
    <Stack
      screenOptions={{
        presentation: 'card',
        headerShown: true,
        headerTransparent: false,
        headerTitle: '',
        animation: 'default',
      }}
    >
      <Stack.Screen name="studio" options={{ headerShown: false }} />
      <Stack.Screen
        name="initial"
        options={{
          header: () => false,
        }}
      />
      <Stack.Screen
        name="loginScreen"
        options={{
          header: () => false,
        }}
      />
      <Stack.Screen
        name="registerScreen"
        options={{
          header: () => false,
        }}
      />
      <Stack.Screen
        name="updatePassword"
        options={{
          header: () => false,
        }}
      />
    </Stack>
  );
};

export default LayoutAuth;
