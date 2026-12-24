import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/providers/AuthProvider';
import { Brand, palette as c, ui as s } from './CareBrand';

export default function SetHeader({ title = '', style }: { title?: string; style?: any }) {
  const router = useRouter();
  const { methods, incomingCall, isAuthenticated } = useAuth();
  function leave(action: 'back' | 'menu' | 'home') {
    if (incomingCall) methods.setIncomingCall(null);
    if (action === 'back' && router.canGoBack()) return router.back();
    router.dismissTo(
      !isAuthenticated ? '/(auth)/loginScreen' : action === 'menu' ? '/(tabs)/menu' : '/(tabs)',
    );
  }
  return (
    <SafeAreaView edges={['top']} style={{ backgroundColor: c.paper }}>
      <View style={[s.between, { paddingHorizontal: 14, minHeight: 58 }]}>
        {(['back', 'home', 'menu'] as const).map((key) => (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityLabel={
              key === 'back' ? 'Go back' : key === 'home' ? 'PetHero home' : 'Account menu'
            }
            onPress={() => leave(key)}
            style={({ pressed }) => [
              s.center,
              {
                minWidth: 44,
                opacity: pressed ? 0.62 : 1,
                transform: [{ scale: pressed ? 0.96 : 1 }],
              },
            ]}
          >
            {key === 'home' ? (
              <Brand />
            ) : (
              <Ionicons
                name={key === 'back' ? 'chevron-back' : 'menu-outline'}
                size={25}
                color={c.ink}
              />
            )}
          </Pressable>
        ))}
      </View>
      {!!title && (
        <Text
          accessibilityRole="header"
          style={[s.subtitle, { paddingHorizontal: 22, paddingBottom: 10 }]}
        >
          {title}
        </Text>
      )}
    </SafeAreaView>
  );
}
