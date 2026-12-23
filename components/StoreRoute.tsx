import React from 'react';
import type { ReactNode } from 'react';
import { Redirect } from 'expo-router';
import { STORE_ENABLED } from '@/constants/featureFlags';

export default function StoreRoute({ children }: { children: ReactNode }) {
  if (!STORE_ENABLED) return <Redirect href="/(auth)/initial" />;
  return <>{children}</>;
}
