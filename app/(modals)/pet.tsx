import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useAuth } from '@/providers/AuthProvider';
import { getUserByUid } from '@/services/user.service';
import { updatePet, getPetByUid, deletePet } from '@/services/pet.service';
import { uploadImage } from '@/services/event.service';
import type { PetProps, UserProps } from '@/constants/interfaces';
import { palette as c, ui as s } from '@/components/CareBrand';
import { About, ProfileSheet, readProfile } from '@/components/ProfileSheet';
import { Avatar } from '@/components/HomePets';
import ReviewList from '@/components/reviewList';

export default function PetDetails() {
  const { petProfile } = useLocalSearchParams();
  const route = readProfile<PetProps>(petProfile);
  const { user, token, methods, pets } = useAuth();
  const router = useRouter();
  const [owner, setOwner] = useState<UserProps | null>(null);
  const [resolved, setResolved] = useState<PetProps | null>(null);
  const [busy, working] = useState(false);
  const local = pets.find((p) => p.uid === route?.uid);
  const pet = local || (resolved && resolved.uid === route?.uid ? resolved : route);
  const mine = !!user?.uid && !!local && local.owner === user.uid;
  const parent = mine ? user : owner?.uid === pet?.owner ? owner : null;
  useEffect(() => {
    let active = true;
    if (route && !local && !route._id)
      getPetByUid(route.uid)
        .then((result) => {
          if (active) setResolved(result);
        })
        .catch(() => {});
    return () => {
      active = false;
    };
  }, [route?.uid, local?.uid]);
  useEffect(() => {
    let active = true;
    if (pet?.owner && !mine)
      getUserByUid(pet.owner)
        .then((data) => {
          if (active) setOwner(data);
        })
        .catch(() => {});
    return () => {
      active = false;
    };
  }, [pet?.owner, mine]);
  if (!pet)
    return (
      <ProfileSheet title="Pet profile">
        <Text style={s.body}>This pet profile is unavailable.</Text>
      </ProfileSheet>
    );
  async function ownedPet() {
    if (!mine || !local) throw Error();
    const source: PetProps = local._id ? local : await getPetByUid(local.uid);
    if (!source?._id || source.owner !== user.uid || source.uid !== local.uid) throw Error();
    return { ...source, _id: source._id };
  }
  async function change(data: Partial<PetProps>) {
    if (busy) throw Error();
    working(true);
    try {
      const source = await ownedPet();
      const saved = await updatePet(source._id, data, token);
      methods.setPets(
        pets.map((p) =>
          p.uid === source.uid
            ? { ...source, ...data, ...(saved?.uid === source.uid ? saved : {}) }
            : p,
        ),
      );
    } finally {
      working(false);
    }
  }
  async function photo() {
    if (!mine || !local || busy) return;
    working(true);
    try {
      const url = await uploadImage('pet', local.uid, token);
      if (!url) return;
      const source = await ownedPet();
      const image = url + (url.includes('?') ? '&' : '?') + 'ts=' + Date.now();
      const updated = { ...source, image };
      await updatePet(source._id, {image}, token);
      methods.setPets(pets.map((p) => (p.uid === source.uid ? updated : p)));
    } catch {
      Alert.alert('Couldn’t update photo', 'Please try again.');
    } finally {
      working(false);
    }
  }
  function remove() {
    if (!mine || !local || busy) return;
    Alert.alert(
      'Remove pet?',
      'This will delete ' + local.name + '’s profile. This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            working(true);
            try {
              const source = await ownedPet();
              await deletePet(source._id, token);
              methods.setPets(pets.filter((p) => p.uid !== source.uid));
              router.replace('/(tabs)');
            } catch {
              Alert.alert('Couldn’t remove pet', 'Please try again.');
            } finally {
              working(false);
            }
          },
        },
      ],
    );
  }
  const hasPhoto = /^https:\/\//i.test(pet.image || '');
  const sex = (
    { m: 'Male', f: 'Female', male: 'Male', female: 'Female' } as Record<string, string>
  )[pet.sex?.toLowerCase()];
  const facts = [
    ['Type', pet.type],
    ['Sex', sex],
    ['Size', pet.size],
  ].filter(([, value]) => !!value);
  return (
    <ProfileSheet title="Pet profile">
      <View style={{ alignItems: 'center', gap: 10 }}>
        <Pressable
          disabled={!mine || busy}
          accessible={mine}
          accessibilityRole="button"
          accessibilityLabel={hasPhoto ? 'Change pet photo' : 'Add pet photo'}
          onPress={photo}
          style={{ alignItems: 'center', gap: 8 }}
        >
          <View style={{ padding: 5, borderWidth: 1, borderColor: '#eccda9', borderRadius: 70 }}>
            <Avatar pet uri={pet.image} size={110} />
            {mine && (
              <View
                style={[
                  s.center,
                  {
                    position: 'absolute',
                    bottom: 0,
                    right: 0,
                    width: 38,
                    minHeight: 38,
                    borderRadius: 19,
                    backgroundColor: c.ink,
                    borderColor: c.paper,
                    borderWidth: 3,
                  },
                ]}
              >
                <Ionicons name="camera-outline" size={18} color="white" />
              </View>
            )}
          </View>
          {mine && !hasPhoto && <Text style={s.link}>Add photo</Text>}
        </Pressable>
        <Text style={[s.title, { fontSize: 34, lineHeight: 40, textAlign: 'center' }]}>
          {pet.name}
        </Text>
      </View>
      {!!facts.length && (
        <View
          style={[
            s.row,
            { backgroundColor: c.cream, paddingVertical: 17, borderRadius: 20, gap: 0 },
          ]}
        >
          {facts.map(([field, value], i) => (
            <View
              key={field}
              style={{
                flex: 1,
                alignItems: 'center',
                gap: 5,
                borderLeftWidth: i ? 1 : 0,
                borderColor: '#ecd6b9',
              }}
            >
              <Text style={[s.label, { letterSpacing: 1, fontSize: 10 }]}>{field}</Text>
              <Text
                style={{
                  fontSize: 16,
                  color: c.ink,
                  fontWeight: '600',
                  textTransform: 'capitalize',
                }}
              >
                {value}
              </Text>
            </View>
          ))}
        </View>
      )}
      <About
        title={'About ' + pet.name}
        value={pet.description}
        placeholder="Share favorite activities, daily routines or care tips for your Hero."
        save={mine ? (description) => change({ description }) : undefined}
      />
      {parent && (
        <Pressable
          style={[s.card, s.row, { padding: 14, borderRadius: 19 }]}
          accessibilityRole="button"
          onPress={() =>
            router.push({
              pathname: '/user/profile',
              params: {
                userProfile: JSON.stringify({
                  uid: parent.uid,
                  name: parent.name,
                  image: parent.image,
                  city: parent.city,
                  description: parent.description,
                  lat: parent.lat,
                  long: parent.long,
                }),
              },
            })
          }
        >
          <Avatar name={parent.name} uri={parent.image} size={48} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={[s.label, { fontSize: 10, letterSpacing: 1.2 }]}>Pet parent</Text>
            <Text style={{ fontSize: 16, fontWeight: '600', color: c.ink }}>{parent.name}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={c.muted} />
        </Pressable>
      )}
      <ReviewList uid={pet.uid} />
      {mine && (
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          style={[s.center, s.row, { marginTop: 8, gap: 6 }]}
          onPress={remove}
        >
          <Ionicons name="trash-outline" size={16} color="#a03329" />
          <Text style={{ color: '#a03329', fontSize: 14 }}>Remove pet</Text>
        </Pressable>
      )}
    </ProfileSheet>
  );
}
