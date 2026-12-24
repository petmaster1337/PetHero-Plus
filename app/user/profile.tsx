import React, { useEffect, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useAuth } from '@/providers/AuthProvider';
import { updateUser } from '@/services/user.service';
import { getHeroByUser } from '@/services/hero.service';
import type { ServiceProps, UserProps } from '@/constants/interfaces';
import { getDistance } from '@/constants/Services';
import { palette as c, ui as s, offerings } from '@/components/CareBrand';
import { About, ProfileSheet, readProfile } from '@/components/ProfileSheet';
import HomePets, { Avatar } from '@/components/HomePets';
import ReviewList from '@/components/reviewList';
import FloatingHire from '@/components/HiringHero';

export default function Profile() {
  const { userProfile } = useLocalSearchParams();
  const { user, services, methods, hero } = useAuth();
  const router = useRouter();
  const route = readProfile<UserProps>(userProfile);
  const own = !!route && route.uid === user?.uid;
  const profile = own ? user : route;
  const [provider, setProvider] = useState<any>(null);
  const [show, open] = useState(false);
  const [all, expand] = useState(false);
  useEffect(() => {
    let active = true;
    setProvider(null);
    open(false);
    if (profile && !own)
      getHeroByUser(profile)
        .then((h) => {
          if (active && h) setProvider({ ...h, user: profile });
        })
        .catch(() => {});
    return () => {
      active = false;
    };
  }, [profile?.uid, own]);
  if (!profile)
    return (
      <ProfileSheet title="Profile">
        <Text style={s.body}>This profile is unavailable.</Text>
      </ProfileSheet>
    );
  const distance =
    !own && [profile.lat, profile.long, user?.lat, user?.long].every(Number.isFinite)
      ? getDistance(profile, user)
      : null;
  const bookings = own
    ? [
        ...(services?.contractor || []).map((entry: ServiceProps) => ({
          entry,
          role: 'As pet parent',
        })),
        ...(services?.contractee || []).map((entry: ServiceProps) => ({ entry, role: 'As Hero' })),
      ].filter(({ entry }) => entry?.contract)
    : [];
  const activeHero = own ? hero : provider;
  return (
    <ProfileSheet title={own ? 'My profile' : 'Profile'} settings={own}>
      <View style={{ alignItems: 'center', gap: 9, paddingTop: 6 }}>
        <View style={{ borderRadius: 66, padding: 5, borderColor: '#eccda9', borderWidth: 1 }}>
          <Avatar name={profile.name} size={112} uri={profile.image} />
        </View>
        <Text
          style={[
            s.title,
            { fontSize: 31, lineHeight: 37, textAlign: 'center', letterSpacing: -0.8 },
          ]}
        >
          {profile.name}
        </Text>
        {(!!profile.city || !!distance) && (
          <View style={[s.row, { gap: 5 }]}>
            <Ionicons name="location-outline" size={17} color={c.accent} />
            <Text style={{ flexShrink: 1, fontSize: 15, color: c.muted }}>
              {[profile.city, distance ? distance.toFixed(1) + ' mi away' : '']
                .filter(Boolean)
                .join(' · ')}
            </Text>
          </View>
        )}
        {!!activeHero?.super && <Text style={s.label}>Super Hero</Text>}
      </View>
      {provider && !own && (
        <Pressable accessibilityRole="button" style={s.pill} onPress={() => open(true)}>
          <Text style={s.cta}>Book care</Text>
        </Pressable>
      )}
      <View style={[s.card, { backgroundColor: c.cream, borderWidth: 0, borderRadius: 20 }]}>
        {own || profile.description ? (
          <About
            title={own ? 'About me' : 'About'}
            value={profile.description}
            placeholder="Share a little about yourself and your pets."
            save={
              own
                ? async (description) => {
                    if (!user?._id) throw Error();
                    const saved = await updateUser(user._id, { description });
                    methods.setUser(saved);
                  }
                : undefined
            }
          />
        ) : (
          <Text style={s.body}>No introduction yet.</Text>
        )}
      </View>
      {own && (
        <>
          <HomePets />
          <View style={{ gap: 12 }}>
            <Text style={[s.subtitle, { fontSize: 23 }]}>My bookings</Text>
            {!bookings.length ? (
              <Pressable
                accessibilityRole="button"
                style={[s.row, { minHeight: 48 }]}
                onPress={() => router.push('/(auth)/explore')}
              >
                <Ionicons name="calendar-outline" size={22} color={c.accent} />
                <Text style={[s.body, { flex: 1 }]}>No bookings yet</Text>
                <Text style={s.link}>Find care</Text>
              </Pressable>
            ) : (
              bookings.slice(0, all ? bookings.length : 3).map(({ entry, role }, i) => {
                const contract = entry.contract;
                const date = new Date(contract.date?.start);
                return (
                  <Pressable
                    accessibilityRole="button"
                    key={role + i}
                    style={[s.row, { minHeight: 54 }]}
                    onPress={() =>
                      router.push({
                        pathname: '/user/service',
                        params: {
                          service: JSON.stringify(contract),
                          hero: JSON.stringify(entry.contractee),
                          contractor: JSON.stringify(entry.contractor),
                        },
                      })
                    }
                  >
                    <Ionicons name="calendar-outline" size={21} color={c.accent} />
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text style={{ fontSize: 16, fontWeight: '600', color: c.ink }}>
                        {offerings[contract.service as keyof typeof offerings] || contract.service}
                      </Text>
                      <Text style={{ color: c.muted }}>
                        {role}
                        {Number.isFinite(date.getTime())
                          ? ' · ' +
                            date.toLocaleString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                              hour: 'numeric',
                              minute: '2-digit',
                            })
                          : ''}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" color={c.muted} size={18} />
                  </Pressable>
                );
              })
            )}
            {bookings.length > 3 && (
              <Pressable accessibilityRole="button" style={s.center} onPress={() => expand(!all)}>
                <Text style={s.link}>{all ? 'Show less' : 'See all bookings'}</Text>
              </Pressable>
            )}
          </View>
        </>
      )}
      <ReviewList uid={profile.uid} />
      {provider && !own && show && (
        <FloatingHire
          visible={show}
          onClose={() => open(false)}
          initialPet={null}
          initialDate={null}
          initialService={null}
          targetHero={provider}
        />
      )}
    </ProfileSheet>
  );
}
