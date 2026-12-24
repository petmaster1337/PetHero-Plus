import React from 'react';
import { Redirect } from 'expo-router';
import StoreRoute from '@/components/StoreRoute';
// Old client-priced cart links cannot submit purchases.
export default function LegacyProductLink() {
  return (
    <StoreRoute>
      <Redirect href="/(tabs)/petStore" />
    </StoreRoute>
  );
}
