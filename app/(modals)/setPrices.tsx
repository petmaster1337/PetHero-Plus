import React from 'react';
import HeroRates from '@/components/HeroRates';
import { useAuth } from '@/providers/AuthProvider';
export default function Rates() {
  const { hero } = useAuth();
  return <HeroRates key={hero?._id} hero={hero} />;
}
