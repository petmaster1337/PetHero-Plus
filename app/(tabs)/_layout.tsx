import { STORE_ENABLED } from '@/constants/featureFlags';
import { useAuth } from '@/providers/AuthProvider';
import { Redirect, Tabs } from 'expo-router';
import TabBar from '@/components/tabbar/TabBar';
import React from 'react';

const LayoutTabs = () => {
  if (!useAuth().isAuthenticated) return <Redirect href="/(auth)/loginScreen" />;
  return (
    <Tabs
      tabBar={(props: any) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, animation: 'fade' }}
    >
      <Tabs.Screen
        name="index"
        options={{
          tabBarLabel: 'Home',
        }}
      />

      <Tabs.Screen
        name="petHero"
        options={{
          tabBarLabel: 'Care',
        }}
      />

      <Tabs.Screen
        name="petStore"
        options={{
          tabBarLabel: 'Store',
          href: STORE_ENABLED ? undefined : null,
        }}
      />

      <Tabs.Screen
        name="feed"
        options={{
          tabBarLabel: 'Feed',
        }}
      />

      <Tabs.Screen
        name="menu"
        options={{
          tabBarLabel: 'Menu',
        }}
      />
    </Tabs>
  );
};

export default LayoutTabs;
