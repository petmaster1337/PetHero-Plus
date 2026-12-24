import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '@/providers/AuthProvider';
import HomePets, { Avatar } from '@/components/HomePets';
import ServiceList from '../user/serviceList';
import { Brand, palette as c, ui as s } from '@/components/CareBrand';

export default function Home() {
  const { user, pets } = useAuth();
  const router = useRouter();
  const pet = pets[0];
  const first = user?.name?.trim().split(/\s+/)[0];
  return (
    <SafeAreaView edges={['top']} style={s.screen}>
      <ScrollView
        contentContainerStyle={[s.page, { paddingBottom: 132, gap: 19 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.between}>
          <Brand />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="My profile"
            onPress={() =>
              router.push({
                pathname: '/user/profile',
                params: { userProfile: JSON.stringify(user) },
              })
            }
          >
            <Avatar name={user?.name} uri={user?.image} size={44} />
          </Pressable>
        </View>
        <Text style={[s.title, { fontSize: 34, lineHeight: 40 }]}>
          {first ? 'Hello, ' : 'Welcome '}
          <Text style={s.italic}>{first || 'back'}.</Text>
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            router.push({
              pathname: '/(auth)/explore',
              params: { pet: pet?.type === 'cat' ? 'cats' : 'dogs' },
            })
          }
          style={({ pressed }) => ({
            backgroundColor: c.cream,
            borderRadius: 25,
            overflow: 'hidden',
            flexDirection: 'row',
            opacity: pressed ? 0.85 : 1,
          })}
        >
          <View
            style={{ flex: 1, padding: 18, paddingRight: 8, justifyContent: 'center', gap: 10 }}
          >
            <Text style={s.label} numberOfLines={1}>
              {pet?.name ? 'For ' + pet.name : 'Pet care'}
            </Text>
            <Text style={[s.subtitle, { fontSize: 25, lineHeight: 29 }]}>Find a local Hero</Text>
            <View
              style={[
                s.pill,
                s.row,
                {
                  alignSelf: 'flex-start',
                  backgroundColor: c.ink,
                  minHeight: 44,
                  paddingHorizontal: 14,
                  gap: 7,
                },
              ]}
            >
              <Text style={s.cta}>Find care</Text>
              <Ionicons name="arrow-forward" color={c.orange} size={17} />
            </View>
          </View>
          <View style={{ width: '43%', minHeight: 180, overflow: 'hidden' }}>
            <Image
              source={
                pet?.type === 'cat'
                  ? require('@/assets/images/olive.webp')
                  : require('@/assets/images/pixie.webp')
              }
              contentFit="cover"
              contentPosition={{ top: '68%' }}
              style={{ position: 'absolute', height: '100%', width: '100%' }}
            />
          </View>
        </Pressable>
        <HomePets />
        <View style={{ gap: 8 }}>
          <View style={s.between}>
            <Text style={s.subtitle}>My bookings</Text>
            <Pressable
              style={s.center}
              accessibilityRole="button"
              onPress={() => router.push('/(tabs)/feed')}
            >
              <Text style={s.link}>View feed</Text>
            </Pressable>
          </View>
          <ServiceList />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
