import React from 'react';
import { Redirect } from 'expo-router';
import { useAuth } from '@/providers/AuthProvider';
export default function HeroCenter() {
  const { hero } = useAuth();
  return <Redirect href={hero?._id ? '/(modals)/setPrices' : '/(modals)/beHero'} />;
}
