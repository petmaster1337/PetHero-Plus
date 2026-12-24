import React from 'react';
import { Pressable, Text } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { palette as c } from '@/components/CareBrand';
const icons = {
  index: 'home',
  petHero: 'heart',
  feed: 'list',
  menu: 'menu',
  petStore: 'shopping-bag',
} as const;
export default function TabBarButton({ isFocused, label, routeName, onPress, onLongPress }: any) {
  const icon = icons[routeName as keyof typeof icons];
  if (!icon) return null;
  const color = isFocused ? 'white' : c.ink;
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: isFocused }}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => ({
        alignItems: 'center',
        justifyContent: 'center',
        flex: 1,
        gap: 3,
        transform: [{ scale: pressed ? 0.93 : 1 }],
        paddingVertical: 9,
        minHeight: 54,
        backgroundColor: isFocused ? c.ink : pressed ? c.cream : 'white',
        borderRadius: 30,
      })}
    >
      <Feather name={icon} size={19} color={isFocused ? c.orange : color} />
      <Text
        numberOfLines={1}
        maxFontSizeMultiplier={1.3}
        adjustsFontSizeToFit
        style={{ fontSize: 11.5, fontWeight: '600', color }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
