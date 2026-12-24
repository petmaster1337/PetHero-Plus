import React from 'react';
import { View, Image, Platform, StyleSheet, Text } from 'react-native';
export const palette = {
  paper: '#fffdf9',
  cream: '#fff4e4',
  ink: '#151513',
  accent: '#a84f00',
  orange: '#ff8a00',
  muted: '#66635f',
  line: '#e7dfd5',
};
export const serif = Platform.OS === 'ios' ? 'Georgia' : 'serif';
export const offerings = {
  walk: 'Dog walking',
  hotel: 'Boarding',
  visit: 'Home visits',
  daycare: 'Day care',
};
export function Brand() {
  return (
    <View
      style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}
      accessible
      accessibilityLabel="PetHero Plus"
    >
      <Image
        source={require('@/assets/images/logo-splash2.png')}
        style={{ width: 42, height: 42 }}
      />
      <Text
        maxFontSizeMultiplier={1.15}
        style={{
          fontFamily: serif,
          fontWeight: 'bold',
          fontSize: 27,
          letterSpacing: -1.1,
          color: palette.ink,
        }}
      >
        PetHero
      </Text>
      <Text
        maxFontSizeMultiplier={1.15}
        style={{ marginLeft: -6, marginTop: -10, fontSize: 23, color: palette.accent }}
      >
        +
      </Text>
    </View>
  );
}
export const ui = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.paper },
  page: {
    paddingHorizontal: 22,
    paddingTop: 14,
    paddingBottom: 42,
    gap: 16,
    width: '100%',
    maxWidth: 610,
    alignSelf: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  title: {
    fontFamily: serif,
    fontSize: 41,
    letterSpacing: -1.4,
    lineHeight: 45,
    color: palette.ink,
  },
  italic: { fontStyle: 'italic', color: palette.accent },
  subtitle: { fontFamily: serif, fontSize: 26, color: palette.ink, letterSpacing: -0.6 },
  label: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.6,
    textTransform: 'uppercase',
    color: palette.accent,
  },
  body: { fontSize: 16, color: palette.muted, lineHeight: 23 },
  field: {
    backgroundColor: 'white',
    borderColor: palette.line,
    borderWidth: 1,
    paddingHorizontal: 15,
    minHeight: 52,
    borderRadius: 16,
    fontSize: 16,
    color: palette.ink,
  },
  card: {
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: 24,
    backgroundColor: 'white',
    padding: 17,
    gap: 12,
  },
  pill: {
    minHeight: 50,
    borderRadius: 26,
    paddingHorizontal: 18,
    backgroundColor: palette.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cta: { color: 'white', fontSize: 16, fontWeight: '600' },
  link: { color: palette.accent, fontWeight: '600', fontSize: 15 },
  center: { alignItems: 'center', justifyContent: 'center', minHeight: 44 },
});
