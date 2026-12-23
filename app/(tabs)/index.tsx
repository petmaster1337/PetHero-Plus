import React from 'react';
import { Image, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '@/providers/AuthProvider';
import HomePets from '@/components/HomePets';
import ServiceList from '../user/serviceList';
import { Brand, palette as c, ui as s } from '@/components/CareBrand';

export default function Home() {
  const { user, pets } = useAuth();
  const router = useRouter();
  const pet = pets[0];
  return (
    <SafeAreaView style={s.screen}>
      <ScrollView contentContainerStyle={[s.page, { paddingBottom: 118 }]}>
        <View style={s.between}>
          <Brand />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="My profile"
            style={[s.center, { width: 44, borderRadius: 22, backgroundColor: c.cream }]}
            onPress={() =>
              router.push({ pathname: '/user/profile', params: { userProfile: JSON.stringify(user) } })
            }
          >
            {user?.image?.startsWith('https://') ? (
              <Image source={{ uri: user.image }} style={{ width: 44, height: 44, borderRadius: 22 }} />
            ) : (
              <Text style={s.link}>{user?.name?.[0] || 'Me'}</Text>
            )}
          </Pressable>
        </View>
        <Text style={s.label}>Welcome back{user?.name ? ', ' + user.name.split(' ')[0] : ''}</Text>
        <Text style={s.title}>
          Their day.{'\n'}
          <Text style={s.italic}>Beautifully planned.</Text>
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/(auth)/explore')}
          style={{
            overflow: 'hidden',
            backgroundColor: c.cream,
            borderRadius: 28,
            flexDirection: 'row',
            minHeight: 180,
          }}
        >
          <View style={{ flex: 1, padding: 19, gap: 10, justifyContent: 'center' }}>
            <Text style={s.label}>{pet?.name ? 'For ' + pet.name : 'Pet care'}</Text>
            <Text style={s.subtitle}>Find a local Hero</Text>
            <View
              style={[s.pill, { alignSelf: 'flex-start', minHeight: 44, backgroundColor: c.orange }]}
            >
              <Text style={[s.cta, { color: c.ink }]}>Find care</Text>
            </View>
          </View>
          <Image
            source={
              pet?.image?.startsWith('https://')
                ? { uri: pet.image }
                : require('@/assets/images/logo-splash2.png')
            }
            style={{ width: '43%', borderRadius: 26 }}
            resizeMode={pet?.image?.startsWith('https://') ? 'cover' : 'contain'}
          />
        </Pressable>
        <Text style={s.subtitle}>My pets</Text>
        <HomePets />
        <Text style={s.subtitle}>My bookings</Text>
        <ServiceList />
      </ScrollView>
    </SafeAreaView>
  );
}
