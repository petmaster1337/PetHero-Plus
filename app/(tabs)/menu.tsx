import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  KeyboardAvoidingView,
  Platform,
  Switch,
  Pressable,
  ScrollView,
  TextInput,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Avatar } from '@/components/HomePets';
import { useAuth } from '@/providers/AuthProvider';
import { Brand, ui as s, palette as c } from '@/components/CareBrand';
import { API_ROOT_URL } from '@/config';
import { uploadImage } from '@/services/event.service';
import { updateUser, updateUserPassword } from '@/services/user.service';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { updateHero } from '@/services/hero.service';

const Menu = () => {
  const router = useRouter();
  const { user, token, methods, hero } = useAuth();

  const [editing, edit] = useState(false);
  const [draft, setDraft] = useState({ name: '', city: '', address: '' });
  const [busy, setBusy] = useState(false);
  const [password, setPassword] = useState<string | null>(null);
  useEffect(() => {
    methods.setImune(true);
    return () => methods.setImune(false);
  }, []);
  async function submit(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    try {
      await action();
    } catch {
      Alert.alert('Couldn’t save changes', 'Please check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }
  function save() {
    const data = {
      name: draft.name.trim(),
      city: draft.city.trim(),
      address: draft.address.trim(),
    };
    if (!data.name || (data.address && data.address.length < 4))
      return Alert.alert(
        'Check your details',
        'Enter your name and a complete street address if provided.',
      );
    submit(async () => {
      if (!user?._id) throw Error();
      const updated = await updateUser(user._id, data);
      methods.setUser(updated);
      edit(false);
    });
  }
  const updateImage = async () => {
    if (user) {
      const uid: string = `${user.uid}`;
      const img: any = await uploadImage('user', uid, token);

      if (img) {
        if (!user._id) throw Error();
        const image = img + (img.includes('?') ? '&' : '?') + 'ts=' + Date.now();
        const updated = await updateUser(user._id, { image });
        methods.setUser(updated);
      }
    } else {
      logout();
    }
  };

  const removeAccount = async () => {
    Alert.alert(
      'Delete Account',
      'Are you sure you want to delete your account? This action cannot be undone.',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const response = await fetch(`${API_ROOT_URL}users/${user?._id}`, {
                method: 'DELETE',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${token}`,
                },
              });
              if (response.ok) {
                console.log('Account deleted successfully');
                logout();
              } else {
                Alert.alert('Account not deleted', 'Please try again later.');
              }
            } catch (err) {
              Alert.alert('Account not deleted', 'Check your connection and try again.');
            }
          },
        },
      ],
    );
  };

  const logout = () => {
    methods.logOut();
    router.replace('/(auth)/loginScreen');
  };

  const setPrices = () => {
    router.push('/(modals)/setPrices');
  };

  const beaHero = () => {
    router.push('/(modals)/beHero');
  };

  function row(
    icon: React.ComponentProps<typeof Ionicons>['name'],
    title: string,
    action: () => void,
    danger = false,
  ) {
    const color = danger ? '#a52b25' : c.ink;
    return (
      <Pressable
        accessibilityRole="button"
        disabled={busy}
        style={[s.row, { minHeight: 56 }]}
        onPress={action}
      >
        <Ionicons name={icon} size={21} color={danger ? color : c.accent} />
        <Text style={{ flex: 1, color, fontSize: 16, fontWeight: '500' }}>{title}</Text>
        <Ionicons name="chevron-forward" size={17} color={c.muted} />
      </Pressable>
    );
  }
  const group = [s.card, { gap: 0, paddingVertical: 3, borderRadius: 20 }];
  const separator = <View style={{ height: 1, backgroundColor: c.line }} />;
  const controls = (cancel: () => void, commit: () => void) => (
    <View style={s.between}>
      <Pressable accessibilityRole="button" style={s.center} disabled={busy} onPress={cancel}>
        <Text style={s.link}>Cancel</Text>
      </Pressable>
      <Pressable accessibilityRole="button" style={s.pill} disabled={busy} onPress={commit}>
        <Text style={s.cta}>{busy ? 'Saving…' : 'Save changes'}</Text>
      </Pressable>
    </View>
  );
  return (
    <SafeAreaView edges={['top']} style={s.screen}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[s.page, { paddingBottom: 140, gap: 18 }]}
        >
          <Pressable accessibilityLabel="PetHero home" onPress={() => router.navigate('/(tabs)')}>
            <Brand />
          </Pressable>
          <Text style={s.title}>
            Settings<Text style={s.italic}>.</Text>
          </Text>
          <View style={s.card}>
            <View style={s.row}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Change profile photo"
                disabled={busy}
                onPress={() => submit(updateImage)}
              >
                <Avatar uri={user?.image} name={user?.name} size={66} />
                <View
                  style={{
                    position: 'absolute',
                    right: -1,
                    bottom: 0,
                    padding: 5,
                    backgroundColor: c.ink,
                    borderRadius: 15,
                  }}
                >
                  <Ionicons name="camera-outline" color="white" size={16} />
                </View>
              </Pressable>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={[s.subtitle, { fontSize: 21 }]}>{user?.name}</Text>
                {!!user?.city && <Text style={{ color: c.muted }}>{user.city}</Text>}
              </View>
              {!editing && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Edit profile"
                  style={[s.center, { width: 44 }]}
                  disabled={busy}
                  onPress={() => {
                    setDraft({
                      name: user.name || '',
                      city: user.city || '',
                      address: user.address || '',
                    });
                    edit(true);
                    setPassword(null);
                  }}
                >
                  <Text style={s.link}>Edit</Text>
                </Pressable>
              )}
            </View>
            {editing && (
              <>
                {(['name', 'city', 'address'] as const).map((key) => (
                  <View key={key} style={{ gap: 6 }}>
                    <Text style={s.label}>{key}</Text>
                    <TextInput
                      editable={!busy}
                      accessibilityLabel={key}
                      style={s.field}
                      value={draft[key]}
                      autoCapitalize="words"
                      onChangeText={(v) => setDraft((prev) => ({ ...prev, [key]: v }))}
                    />
                  </View>
                ))}
                {controls(() => edit(false), save)}
              </>
            )}
          </View>
          <Text style={s.label}>Hero services</Text>
          <View style={group}>
            {hero?.bgAcceptedAt ? (
              <>
                {row('pricetag-outline', 'Set prices', setPrices)}
                {separator}
                <View style={[s.between, { minHeight: 58 }]}>
                  <Text style={{ flex: 1, fontSize: 16, color: c.ink }}>
                    Available for bookings
                  </Text>
                  <Switch
                    accessibilityLabel="Available for bookings"
                    disabled={busy}
                    value={!!hero.available}
                    trackColor={{ true: c.orange }}
                    onValueChange={(available) =>
                      submit(async () => {
                        await updateHero(hero._id, { ...hero, available });
                        methods.setHero({ ...hero, available });
                      })
                    }
                  />
                </View>
              </>
            ) : hero ? (
              <Text style={[s.body, { paddingVertical: 14 }]}>
                Your Hero profile is under review.
              </Text>
            ) : (
              row('paw-outline', 'Become a Hero', beaHero)
            )}
          </View>
          <Text style={s.label}>Account</Text>
          <View style={group}>
            {row('lock-closed-outline', 'Change password', () => {
              setPassword('');
              edit(false);
            })}
            {password !== null && (
              <View style={{ gap: 10, paddingBottom: 12 }}>
                <TextInput
                  secureTextEntry
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!busy}
                  placeholder="New password"
                  accessibilityLabel="New password"
                  style={s.field}
                  value={password}
                  onChangeText={setPassword}
                />
                {controls(
                  () => setPassword(null),
                  () => {
                    if (password.length < 6) return Alert.alert('Use at least 6 characters');
                    submit(async () => {
                      if (!user?._id) throw Error();
                      await updateUserPassword(user._id, password);
                      setPassword(null);
                      Alert.alert('Password updated');
                    });
                  },
                )}
              </View>
            )}
            {separator}
            {row('log-out-outline', 'Log out', logout)}
          </View>
          <View style={{ paddingHorizontal: 14 }}>
            {row('trash-outline', 'Delete account', removeAccount, true)}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};
export default Menu;
