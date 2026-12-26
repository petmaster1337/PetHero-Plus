import { StudioTrial } from './StudioTrial';
import { StudioCheckout, sandbox, localTrial } from './StudioCheckout';
import { fresh, persist, restore, adopt, forget, Bag } from '@/services/studioVault';
import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  AppState,
  BackHandler,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
  TextInput,
  Alert,
} from 'react-native';
import { Image } from 'expo-image';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { randomUUID } from 'expo-crypto';
import * as Picker from 'expo-image-picker';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { Brand, ui as s, palette as c } from './CareBrand';
import {
  live,
  countPieces,
  mode,
  catalog,
  Line,
  Product,
  cost,
  money,
  shipping,
  total,
  validCheckout,
} from '@/constants/studio';
import { BOOKING_DEMO } from '@/constants/featureFlags';
import { Receipt, studio, checkout } from '@/services/studio';
import { useAuth } from '@/providers/AuthProvider';
const images = {
  mini: require('@/assets/studio/mini.webp'),
  tee: require('@/assets/studio/tee.webp'),
  lamp: require('@/assets/studio/lamp.webp'),
};
const photoUri = (raw: string) => 'data:image/jpeg;base64,' + raw;
type Step = 'shop' | 'design' | 'bag' | 'orders' | 'review';
function Action({
  label,
  run,
  disabled = false,
}: {
  label: string;
  run: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={run}
      style={({ pressed }) => [
        s.pill,
        s.row,
        {
          opacity: disabled ? 0.55 : pressed ? 0.78 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
      ]}
    >
      <Text style={[s.cta, { flexShrink: 1 }]}>{label}</Text>
      <Feather name="arrow-right" size={18} color={c.orange} />
    </Pressable>
  );
}
function Link({ label, run }: { label: string; run: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={run} style={s.center}>
      <Text style={s.link}>{label}</Text>
    </Pressable>
  );
}
function Button({
  icon,
  label,
  run,
  disabled = false,
}: {
  disabled?: boolean;
  icon: React.ComponentProps<typeof Feather>['name'];
  label: string;
  run: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      accessibilityLabel={label}
      onPress={run}
      style={({ pressed }) => [
        s.center,
        {
          opacity: disabled ? 0.35 : 1,
          width: 44,
          borderRadius: 22,
          backgroundColor: pressed ? c.line : c.cream,
        },
      ]}
    >
      <Feather name={icon} size={20} color={c.ink} />
    </Pressable>
  );
}
function initial(product: Product): Line {
  return { product, option: 0, name: '', photo: '', quantity: 1 };
}
export default function Studio() {
  const { user, token } = useAuth();
  return (
    <Boutique
      scope={user?._id ? 'user-' + user._id : 'guest'}
      key={user?._id || 'guest'}
      token={user?._id ? token : ''}
    />
  );
}
function Boutique({ token, scope }: { token: string; scope: string }) {
  const router = useRouter();
  const [step, go] = useState<Step>('shop');
  const [draft, edit] = useState<Line>(initial('mini'));
  const [index, setIndex] = useState(-1);
  const [snapshot, setSnapshot] = useState<Bag>(() => fresh());
  const bag = snapshot.lines;
  const [hydrated, setHydrated] = useState(!sandbox);
  const [guest, setGuest] = useState<Bag | null>(null);
  const [vaultError, setVaultError] = useState('');
  useEffect(() => {
    if (!sandbox) return;
    let open = true;
    const resume = async () => {
      const mine = await restore(scope);
      const other = scope !== 'guest' ? await restore('guest') : null;
      if (!open) return;
      setSnapshot(mine);
      setGuest(other?.lines.length ? other : null);
      setHydrated(true);
    };
    const report = () => {
      if (open) setVaultError('Could not open your private bag. Please reopen Studio.');
    };
    const sub = AppState.addEventListener('change', (x) => {
      if (x === 'active') resume().catch(report);
    });
    const interval = setInterval(() => {
      if (open && AppState.currentState === 'active') resume().catch(report);
    }, 3600000);
    resume().catch(report);
    return () => {
      open = false;
      clearInterval(interval);
      sub.remove();
    };
  }, [scope]);
  async function useGuest(importBag: boolean) {
    if (!guest) return;
    setBusy(true);
    try {
      if (importBag) setSnapshot(await adopt(scope, guest.id));
      else await forget('guest');
      setGuest(null);
      go('bag');
    } catch {
      Alert.alert(
        'Could not import',
        'Keep up to four designs across both bags. Your guest bag is still on this device.',
      );
    } finally {
      setBusy(false);
    }
  }
  function renewBag() {
    setBusy(false);
    change([...snapshot.lines]);
    go('bag');
  }
  function clearPaid(key: string) {
    if (snapshot.id === key) {
      setBusy(false);
      change([]);
      go('orders');
    }
  }
  const [featured, feature] = useState<Product>('mini');
  const focus = catalog[featured];
  const count = countPieces(bag);
  const [reading, read] = useState(false);
  const [checking, check] = useState(false);
  const [discarded, undo] = useState<{ line: Line; index: number } | null>(null);
  const [motion, setMotion] = useState(false);
  const fade = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => {
        if (mounted) setMotion(!v);
      })
      .catch(() => {});
    const handle = AccessibilityInfo.addEventListener('reduceMotionChanged', (v) => setMotion(!v));
    return () => {
      mounted = false;
      handle.remove();
    };
  }, []);
  useEffect(() => {
    if (!motion) {
      fade.setValue(1);
      return;
    }
    fade.setValue(0.65);
    const transition = Animated.timing(fade, {
      toValue: 1,
      duration: 190,
      useNativeDriver: Platform.OS !== 'web',
    });
    transition.start();
    return () => transition.stop();
  }, [step, featured, motion, fade]);
  const [orders, list] = useState<Receipt[]>([]);
  const [error, warn] = useState('');
  const [busy, setBusy] = useState(false);
  const [ready, enable] = useState(false);
  const [consent, agree] = useState(false);
  const lock = useRef(false);
  const request = useRef('');
  const active = useRef(true);
  const product = catalog[draft.product];
  const home = () => (token ? router.navigate('/(tabs)') : router.dismissTo('/(auth)/loginScreen'));
  const back = () =>
    step === 'shop'
      ? router.canGoBack()
        ? router.back()
        : home()
      : go(step === 'review' || (step === 'design' && index >= 0) ? 'bag' : 'shop');
  useFocusEffect(
    React.useCallback(() => {
      const entry = BackHandler.addEventListener('hardwareBackPress', () => {
        if (busy || reading || lock.current) return true;
        if (step === 'shop') return false;
        back();
        return true;
      });
      return () => entry.remove();
    }, [step, index, reading, busy]),
  );
  useEffect(() => {
    let cancelled = false;
    active.current = true;
    enable(false);
    if (token && !sandbox)
      studio('status', token)
        .then((v) => {
          if (!cancelled) enable(v.mode === mode);
        })
        .catch(() => {});
    return () => {
      cancelled = true;
      active.current = false;
    };
  }, [token]);
  const statusCheck = useRef(0);
  async function refresh() {
    if (!token || !ready) return;
    const id = ++statusCheck.current;
    check(true);
    try {
      if ((await studio('status', token)).mode !== mode) throw Error();
      const data = await studio('orders', token);
      if (
        !Array.isArray(data) ||
        data.some(
          (o) =>
            !o ||
            typeof o.id !== 'string' ||
            typeof o.summary !== 'string' ||
            !Number.isSafeInteger(o.total) ||
            o.total < 0 ||
            !['open', 'paid', 'expired'].includes(o.status),
        )
      )
        throw Error();
      if (statusCheck.current !== id) return;
      if (!active.current) return;
      list(data);
      warn('');
      if (data.some((o) => o.id === request.current && o.status === 'paid')) change([]);
      else if (data.some((o) => o.id === request.current && o.status === 'expired'))
        request.current = '';
    } catch {
      if (active.current && statusCheck.current === id)
        warn('Couldn’t refresh orders. Please try again.');
    } finally {
      if (active.current && statusCheck.current === id) check(false);
    }
  }
  useEffect(() => {
    if (sandbox || step !== 'orders') return;
    refresh();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => sub.remove();
  }, [step, token, ready]);
  function change(next: Line[]) {
    undo(null);
    const nextBag = fresh(next, snapshot.imports);
    setSnapshot(nextBag);
    if (sandbox)
      void persist(scope, nextBag)
        .then(() => setVaultError(''))
        .catch(() =>
          setVaultError('Save failed. Keep Studio open and try again before signing in.'),
        );
    request.current = '';
    agree(false);
  }
  function choose(kind: Product, i = -1) {
    setIndex(i);
    edit(i >= 0 ? bag[i] : initial(kind));
    go('design');
  }
  async function pick() {
    if (reading) return;
    read(true);
    try {
      const result = await Picker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 1,
        allowsMultipleSelection: false,
        exif: false,
      });
      if (result.canceled) return;
      const img = result.assets[0];
      const edge = Math.min(
        localTrial ? 1440 : sandbox ? 3000 : 1800,
        Math.max(img.width, img.height),
      );
      const out = await manipulateAsync(
        img.uri,
        [{ resize: img.width >= img.height ? { width: edge } : { height: edge } }],
        {
          compress: localTrial ? 0.82 : sandbox ? 0.92 : 0.84,
          format: SaveFormat.JPEG,
          base64: true,
        },
      );
      if (!out.base64 || out.base64.length > (localTrial ? 2200000 : sandbox ? 6000000 : 2800000))
        throw Error();
      const photo = out.base64;
      if (active.current) edit((prev) => ({ ...prev, photo }));
    } catch {
      if (active.current)
        Alert.alert('Choose another photo', 'Use a clear, smaller photo of one pet.');
    } finally {
      if (active.current) read(false);
    }
  }
  async function pay() {
    if (!token || !ready || !bag.length || !consent || lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      if (!request.current) request.current = randomUUID();
      const url = await checkout(token, request.current, bag);
      if (!active.current) return;
      go('orders');
      await Linking.openURL(url);
    } catch {
      if (active.current)
        Alert.alert(
          'Checkout couldn’t open',
          'Check Orders before retrying. Your bag is still here.',
        );
    } finally {
      lock.current = false;
      if (active.current) setBusy(false);
    }
  }
  if (!hydrated)
    return (
      <SafeAreaView style={s.screen}>
        <View style={s.page}>
          {vaultError ? (
            <>
              <Text style={s.body}>{vaultError}</Text>
              <Link label="Return" run={home} />
            </>
          ) : (
            <ActivityIndicator />
          )}
        </View>
      </SafeAreaView>
    );
  return (
    <SafeAreaView edges={['top']} style={s.screen}>
      <View style={[s.page, s.between, { paddingBottom: 8, paddingHorizontal: 15, paddingTop: 8 }]}>
        <Button disabled={busy || reading} icon="chevron-left" label="Go back" run={back} />
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          accessibilityLabel="PetHero home"
          onPress={home}
        >
          <Brand />
        </Pressable>
        <View>
          <Button
            disabled={reading || busy}
            label={'Shopping bag, ' + count}
            icon="shopping-bag"
            run={() => go('bag')}
          />
          {!!bag.length && (
            <Text
              pointerEvents="none"
              style={{
                position: 'absolute',
                right: -3,
                top: -3,
                borderRadius: 10,
                overflow: 'hidden',
                backgroundColor: c.ink,
                color: 'white',
                textAlign: 'center',
                width: 19,
                lineHeight: 19,
                fontSize: 12,
              }}
            >
              {count}
            </Text>
          )}
        </View>
      </View>
      <ScrollView
        key={step}
        contentContainerStyle={[s.page, { paddingBottom: token ? 145 : 48 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        automaticallyAdjustKeyboardInsets
      >
        <Animated.View pointerEvents={busy ? 'none' : 'auto'} style={{ gap: 16, opacity: fade }}>
          {!!vaultError && (
            <Text accessibilityLiveRegion="polite" style={s.body}>
              {vaultError}
            </Text>
          )}
          {sandbox && !!token && !!guest && (
            <View style={[s.card, { gap: 10 }]}>
              <Text style={s.body}>
                Bring {guest.lines.length} guest design(s) into this account? Photos stay on this
                device in this preview.
              </Text>
              <Action label="Keep my guest designs" run={() => void useGuest(true)} />
              <Link
                label="Discard guest bag"
                run={() =>
                  Alert.alert('Delete guest designs?', undefined, [
                    { text: 'Keep' },
                    { text: 'Delete', style: 'destructive', onPress: () => void useGuest(false) },
                  ])
                }
              />
            </View>
          )}
          {step === 'shop' && (
            <>
              <View style={[s.between, { flexWrap: 'wrap' }]}>
                <Text
                  accessibilityRole="header"
                  style={[s.title, { fontSize: 34, lineHeight: 40 }]}
                >
                  PetHero <Text style={s.italic}>Studio</Text>
                </Text>
                {(localTrial || (!!token && (sandbox || ready))) && (
                  <Link label={localTrial ? 'Test orders' : 'Orders'} run={() => go('orders')} />
                )}
              </View>
              <View style={{ gap: 7 }}>
                <Text style={[s.body, { fontSize: 15 }]}>
                  {localTrial
                    ? 'Studio V2 · Design, simulate checkout and track a sample order.'
                    : live
                      ? 'Turn a favorite photo into a keepsake.'
                      : 'Preview a design with your pet’s photo.'}
                </Text>
                <View
                  style={{
                    flexDirection: 'row',
                    backgroundColor: '#f3eee7',
                    padding: 3,
                    borderRadius: 18,
                  }}
                >
                  {(['mini', 'lamp', 'tee'] as const).map((k) => (
                    <Pressable
                      key={k}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: featured === k }}
                      onPress={() => feature(k)}
                      style={[
                        s.center,
                        {
                          flex: 1,
                          borderRadius: 15,
                          backgroundColor: featured === k ? 'white' : 'transparent',
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 15,
                          fontWeight: featured === k ? '700' : '500',
                          color: featured === k ? c.ink : c.muted,
                        }}
                      >
                        {{ mini: 'Mini', lamp: 'Light', tee: 'Tee' }[k]}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  (featured === 'mini' ? 'Björn and his figurine. ' : '') +
                  'Customize ' + focus.title + ', ' + money(focus.variants[0][1])
                }
                onPress={() => choose(featured)}
                style={({ pressed }) => ({
                  overflow: 'hidden',
                  borderRadius: 26,
                  opacity: pressed ? 0.87 : 1,
                  backgroundColor: c.cream,
                })}
              >
                <View>
                  <Image
                    source={images[featured]}
                    style={{ width: '100%', aspectRatio: featured === 'mini' ? 1.42 : 1.18 }}
                    contentFit="cover"
                    accessibilityLabel={focus.title + ' design example'}
                  />
                  {featured === 'mini' && (
                    <Image
                      source={require('@/assets/studio/bjorn.webp')}
                      accessibilityLabel="Björn, the golden retriever"
                      style={{
                        position: 'absolute',
                        top: 14,
                        left: 14,
                        width: '21%',
                        maxWidth: 88,
                        aspectRatio: 1,
                        borderRadius: 44,
                        borderWidth: 2,
                        borderColor: 'white',
                      }}
                    />
                  )}
                </View>
                <View style={{ padding: 17, gap: 9 }}>
                  <Text style={s.label}>
                    {featured === 'mini' ? '3D figurine · Featuring Björn' : focus.tag}
                  </Text>
                  <View style={[s.between, { flexWrap: 'wrap' }]}>
                    <Text style={s.subtitle}>{focus.title}</Text>
                    <Text style={s.link}>
                      {featured !== 'tee' ? 'From ' : ''}
                      {money(focus.variants[0][1])}
                    </Text>
                  </View>
                  <View style={[s.pill, s.row, { marginTop: 3 }]}>
                    <Text style={[s.cta, { flexShrink: 1 }]}>
                      {
                        { mini: 'Customize a Mini', lamp: 'Create a light', tee: 'Design a tee' }[
                          featured
                        ]
                      }
                    </Text>
                    <Feather name="arrow-right" color={c.orange} size={19} />
                  </View>
                </View>
              </Pressable>
              <Text style={s.subtitle}>More from the studio</Text>
              <View style={[s.row, { gap: 14, alignItems: 'flex-start' }]}>
                {(['mini', 'lamp', 'tee'] as const)
                  .filter((k) => k !== featured)
                  .map((kind) => (
                    <Pressable
                      key={kind}
                      accessibilityRole="button"
                      onPress={() => choose(kind)}
                      style={({ pressed }) => ({ flex: 1, gap: 6, opacity: pressed ? 0.8 : 1 })}
                    >
                      <Image
                        source={images[kind]}
                        style={{ width: '100%', aspectRatio: 1, borderRadius: 18 }}
                      />
                      <Text style={{ fontSize: 17, color: c.ink, fontWeight: '600' }}>
                        {catalog[kind].title}
                      </Text>
                      <Text style={s.link}>
                        {kind === 'tee' ? '' : 'From '}
                        {money(catalog[kind].variants[0][1])}
                      </Text>
                    </Pressable>
                  ))}
              </View>
              <Text style={s.body}>
                {live
                  ? 'Design examples · Made to order in your chosen style.'
                  : 'Design examples · Test collection. No real charges or shipments.'}
              </Text>
            </>
          )}
          {step === 'design' && (
            <>
              <Text style={s.label}>
                {product.tag} · {money(product.variants[draft.option][1])}
              </Text>
              <Text style={[s.title, { fontSize: 35 }]}>{product.title}</Text>
              <Image
                accessibilityLabel={product.title + ' example'}
                source={images[draft.product]}
                style={{
                  width: '100%',
                  aspectRatio: draft.product === 'mini' ? 1.5 : 1.16,
                  borderRadius: 24,
                }}
                contentFit="cover"
              />
              <Text style={s.body}>{product.copy}</Text>
              <Text style={s.label}>{draft.product === 'tee' ? 'Size' : 'Finish'}</Text>
              <View
                style={{
                  gap: 8,
                  flexDirection: draft.product === 'tee' ? 'row' : 'column',
                  flexWrap: 'wrap',
                }}
              >
                {product.variants.map(([label, amount], option) => (
                  <Pressable
                    key={label}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: draft.option === option }}
                    onPress={() => edit({ ...draft, option })}
                    style={[
                      s.between,
                      {
                        minWidth: 47,
                        minHeight: 48,
                        borderRadius: 17,
                        paddingHorizontal: 12,
                        borderWidth: 1,
                        borderColor: draft.option === option ? c.accent : c.line,
                        backgroundColor: draft.option === option ? c.cream : 'white',
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 15, flexShrink: 1, color: c.ink, fontWeight: '600' }}>
                      {label}
                    </Text>
                    {draft.product !== 'tee' && draft.option === option && (
                      <Feather name="check-circle" size={17} color={c.accent} />
                    )}
                    {draft.product !== 'tee' && <Text style={s.link}>{money(amount)}</Text>}
                  </Pressable>
                ))}
              </View>
              {index < 0 && !!bag.length && (
                <View style={{ gap: 6 }}>
                  <Text style={s.label}>Use a photo from your bag</Text>
                  <View style={[s.row, { flexWrap: 'wrap' }]}>
                    {bag.map((line, i) => (
                      <Pressable
                        key={i}
                        accessibilityRole="button"
                        accessibilityLabel={'Use photo of ' + line.name}
                        onPress={() => edit({ ...draft, name: line.name, photo: line.photo })}
                        style={[
                          s.row,
                          {
                            padding: 5,
                            paddingRight: 12,
                            borderRadius: 25,
                            backgroundColor: c.cream,
                            maxWidth: '100%',
                          },
                        ]}
                      >
                        <Image
                          cachePolicy="none"
                          source={{ uri: photoUri(line.photo) }}
                          style={{ width: 36, height: 36, borderRadius: 18 }}
                        />
                        <Text style={[s.link, { flexShrink: 1 }]}>{line.name}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              )}
              <Text style={s.label}>Pet’s name</Text>
              <TextInput
                accessibilityLabel="Pet name"
                style={s.field}
                placeholderTextColor={c.muted}
                returnKeyType="done"
                autoCorrect={false}
                placeholder="Name for your piece"
                maxLength={24}
                value={draft.name}
                onChangeText={(name) => edit({ ...draft, name })}
              />
              <Pressable
                style={[
                  s.card,
                  { alignItems: 'center', borderStyle: 'dashed', borderColor: c.accent },
                ]}
                accessibilityRole="button"
                disabled={reading}
                onPress={pick}
              >
                {reading ? (
                  <ActivityIndicator accessibilityLabel="Preparing image" color={c.accent} />
                ) : draft.photo ? (
                  <Image
                    contentFit="contain"
                    style={{ height: 170, width: '100%', borderRadius: 14 }}
                    cachePolicy="none"
                    source={{ uri: photoUri(draft.photo) }}
                  />
                ) : (
                  <Feather name="camera" size={27} color={c.accent} />
                )}
                <Text style={s.link}>{draft.photo ? 'Change photo' : 'Choose a photo'}</Text>
                <Text style={[s.body, { fontSize: 14, textAlign: 'center' }]}>
                  One pet, facing the camera in natural light.
                </Text>
              </Pressable>
              <Text style={[s.body, { fontSize: 14 }]}>
                {sandbox
                  ? 'Your bag stays encrypted on this device for 72 hours. Test images only.'
                  : token && ready
                    ? 'Photos stay on this device until you agree to share them at checkout.'
                    : 'This preview stays on your device. Leaving the store may clear your designs.'}{' '}
                The finished piece may vary from the example.
              </Text>
              <Action
                label={(index < 0 ? 'Add to bag' : 'Save changes') + ' · ' + money(cost(draft))}
                disabled={reading || !draft.photo || !draft.name.trim()}
                run={() => {
                  const line = { ...draft, name: draft.name.trim() };
                  if (index < 0 && bag.length >= 4)
                    return Alert.alert('Up to four designs per order');
                  change(
                    index >= 0 ? bag.map((item, k) => (k === index ? line : item)) : [...bag, line],
                  );
                  go('bag');
                }}
              />
              {(!draft.photo || !draft.name.trim()) && (
                <Text style={[s.body, { fontSize: 14, textAlign: 'center' }]}>
                  {!draft.name.trim()
                    ? 'Enter your pet’s name' + (!draft.photo ? ' and select a photo.' : '.')
                    : 'Select a photo to continue.'}
                </Text>
              )}
            </>
          )}
          {step === 'bag' && (
            <>
              <Text accessibilityRole="header" style={s.title}>
                Your <Text style={s.italic}>bag.</Text>
              </Text>
              {!!discarded && (
                <View
                  style={[
                    s.between,
                    { paddingHorizontal: 14, borderRadius: 17, backgroundColor: c.cream },
                  ]}
                >
                  <Text style={[s.body, { flex: 1 }]} accessibilityLiveRegion="polite">
                    Design removed
                  </Text>
                  <Link
                    label="Undo"
                    run={() => {
                      const next = bag.slice();
                      next.splice(discarded.index, 0, discarded.line);
                      change(next);
                    }}
                  />
                </View>
              )}
              {!bag.length ? (
                <Text style={s.body}>Choose a piece to make it your own.</Text>
              ) : (
                <>
                  {bag.map((item, i) => (
                    <View style={s.card} key={i}>
                      <View style={s.row}>
                        <Image
                          cachePolicy="none"
                          source={{ uri: photoUri(item.photo) }}
                          style={{ width: 65, height: 74, borderRadius: 13 }}
                        />
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontWeight: '600', fontSize: 17 }}>
                            {catalog[item.product].title}
                          </Text>
                          <Text style={s.body}>
                            {item.name} · {catalog[item.product].variants[item.option][0]}
                          </Text>
                          <Text style={s.link}>{money(cost(item))}</Text>
                        </View>
                        <Button
                          label="Remove item"
                          icon="trash-2"
                          run={() => {
                            change(bag.filter((_, n) => n !== i));
                            undo({ line: item, index: i });
                          }}
                        />
                      </View>
                      <View style={[s.between, { flexWrap: 'wrap' }]}>
                        <Link label="Edit" run={() => choose(item.product, i)} />
                        <View style={s.row}>
                          {([-1, 1] as const).map((d) => (
                            <React.Fragment key={d}>
                              {d === 1 && <Text style={s.body}>{item.quantity}</Text>}
                              <Button
                                disabled={d === 1 ? item.quantity >= 5 : item.quantity <= 1}
                                label={d === 1 ? 'Increase quantity' : 'Decrease quantity'}
                                icon={d === 1 ? 'plus' : 'minus'}
                                run={() =>
                                  change(
                                    bag.map((line, k) =>
                                      k === i
                                        ? {
                                            ...line,
                                            quantity: Math.min(5, Math.max(1, item.quantity + d)),
                                          }
                                        : line,
                                    ),
                                  )
                                }
                              />
                            </React.Fragment>
                          ))}
                        </View>
                      </View>
                    </View>
                  ))}
                  {localTrial ? (
                    <>
                      <StudioTrial
                        key={snapshot.id}
                        scope={scope}
                        bag={snapshot}
                        done={() => {
                          setBusy(false);
                          void restore(scope)
                            .then(setSnapshot)
                            .catch(() => setVaultError('Reopen your bag to refresh it.'));
                          go('orders');
                        }}
                        lock={setBusy}
                        shop={() => go('shop')}
                      />
                      {!token && <Link label="Sign in to keep these designs" run={home} />}
                    </>
                  ) : sandbox ? (
                    token ? (
                      <StudioCheckout
                        key={snapshot.id}
                        token={token}
                        bag={snapshot}
                        renew={renewBag}
                        paid={clearPaid}
                        lock={setBusy}
                      />
                    ) : (
                      <View style={[s.card, { gap: 12 }]}>
                        <Text style={s.body}>
                          Your bag is saved for 72 hours. Sign in and reopen Studio to bring your
                          designs with you.
                        </Text>
                        <Action disabled={!!vaultError} label="Sign in to continue" run={home} />
                      </View>
                    )
                  ) : (
                    <>
                      <View style={[s.between, { flexWrap: 'wrap' }]}>
                        <Text style={s.body}>
                          {count} {count === 1 ? 'piece' : 'pieces'}
                        </Text>
                        <Text style={s.body}>{money(total(bag) - shipping)}</Text>
                      </View>
                      <View style={[s.between, { flexWrap: 'wrap' }]}>
                        <Text style={s.body}>US shipping{live ? '' : ' estimate'}</Text>
                        <Text style={s.body}>{money(shipping)}</Text>
                      </View>
                      <View style={[s.between, { flexWrap: 'wrap' }]}>
                        <Text style={s.subtitle}>Before tax</Text>
                        <Text style={s.subtitle}>{money(total(bag))}</Text>
                      </View>
                      {!live && <Text style={s.body}>Test order only. No charge or shipment.</Text>}
                      {token && ready ? (
                        <>
                          <Text style={s.body}>
                            Enter a US shipping address in Stripe Checkout. Pay by card or{' '}
                            {Platform.OS === 'ios' ? 'Apple Pay' : 'Google Pay'} when available.
                          </Text>
                          <Pressable
                            accessibilityRole="checkbox"
                            accessibilityState={{ checked: consent }}
                            onPress={() => agree(!consent)}
                            style={s.row}
                          >
                            <Feather
                              name={consent ? 'check-square' : 'square'}
                              color={c.accent}
                              size={24}
                            />
                            <Text style={[s.body, { flex: 1, fontSize: 14 }]}>
                              I have permission to share these photos with PetHero to personalize
                              this order.
                            </Text>
                          </Pressable>
                          <Action
                            label={
                              busy
                                ? 'Opening Stripe…'
                                : live
                                  ? 'Continue to checkout'
                                  : 'Continue to test checkout'
                            }
                            run={pay}
                            disabled={!consent || busy}
                          />
                        </>
                      ) : (
                        <View style={s.card}>
                          {BOOKING_DEMO && !live ? (
                            <>
                              <Text style={s.body}>
                                Preview your designs and estimated total. No payment or address
                                required.
                              </Text>
                              <Action label="Review designs" run={() => go('review')} />
                            </>
                          ) : (
                            <Text style={s.body}>
                              {token
                                ? 'Checkout is unavailable. Please try again later.'
                                : 'Sign in before customizing to check out. Guest designs will be cleared.'}
                            </Text>
                          )}
                          {token ? (
                            <Link
                              label="Check availability"
                              run={async () => {
                                try {
                                  if ((await studio('status', token)).mode === mode)
                                    return enable(true);
                                } catch {}
                                Alert.alert('Checkout is still unavailable');
                              }}
                            />
                          ) : (
                            !BOOKING_DEMO && <Link label="Return to sign in" run={home} />
                          )}
                        </View>
                      )}
                      {!!token && ready && <Link label="View orders" run={() => go('orders')} />}
                    </>
                  )}
                </>
              )}
              <Link label="Continue shopping" run={() => go('shop')} />
            </>
          )}
          {step === 'review' && !live && BOOKING_DEMO && !!bag.length && (
            <>
              <Text accessibilityRole="header" style={s.title}>
                Your <Text style={s.italic}>designs.</Text>
              </Text>
              <Text style={s.body}>
                Preview only. Your photos are on this device. No order was placed.
              </Text>
              {bag.map((line, i) => (
                <View key={i} style={s.card}>
                  <View style={[s.row, { gap: 6 }]}>
                    <View style={{ flex: 1 }}>
                      <Image
                        contentFit="contain"
                        cachePolicy="none"
                        source={{ uri: photoUri(line.photo) }}
                        accessibilityLabel={'Your photo of ' + line.name}
                        style={{
                          width: '100%',
                          aspectRatio: 1,
                          borderRadius: 16,
                          backgroundColor: c.cream,
                        }}
                      />
                    </View>
                    <Feather name="arrow-right" color={c.muted} size={15} />
                    <View style={{ flex: 1 }}>
                      <Image
                        source={images[line.product]}
                        accessibilityLabel="Product example"
                        style={{ width: '100%', aspectRatio: 1, borderRadius: 16 }}
                      />
                    </View>
                  </View>
                  <Text style={s.subtitle}>{line.name}</Text>
                  <Text style={s.body}>
                    {line.quantity} × {catalog[line.product].title} ·{' '}
                    {catalog[line.product].variants[line.option][0]}
                  </Text>
                  <View style={[s.between, { flexWrap: 'wrap' }]}>
                    <Link label="Edit design" run={() => choose(line.product, i)} />
                    <Text style={s.link}>{money(cost(line))}</Text>
                  </View>
                </View>
              ))}
              <Text style={s.body}>
                Product photos are examples. Includes {money(shipping)} estimated US shipping before
                tax.
              </Text>
              <Text style={s.subtitle}>Estimated total · {money(total(bag))}</Text>
              <Action label="Back to bag" run={() => go('bag')} />
            </>
          )}
          {step === 'orders' && localTrial && (
            <StudioTrial
              key="history"
              scope={scope}
              bag={snapshot}
              history
              done={() => go('orders')}
              lock={setBusy}
              shop={() => go('shop')}
            />
          )}
          {step === 'orders' && !localTrial && sandbox && !!token && (
            <StudioCheckout
              history
              token={token}
              bag={snapshot}
              renew={renewBag}
              paid={clearPaid}
              lock={setBusy}
            />
          )}
          {step === 'orders' && !sandbox && !!token && ready && (
            <>
              <Text style={s.title}>
                Studio <Text style={s.italic}>orders.</Text>
              </Text>
              {!live && <Text style={s.body}>Test orders only. Nothing will be shipped.</Text>}
              {checking ? (
                <ActivityIndicator accessibilityLabel="Checking orders" color={c.accent} />
              ) : error ? (
                <Text style={s.link}>{error}</Text>
              ) : !orders.length ? (
                <Text style={s.body}>No orders yet.</Text>
              ) : null}
              {orders.map((o) => (
                <View key={o.id} style={s.card}>
                  <Text style={s.label}>
                    {o.status === 'paid'
                      ? live
                        ? 'Payment confirmed'
                        : 'Test payment confirmed'
                      : o.status === 'expired'
                        ? 'Expired'
                        : 'Awaiting payment'}
                  </Text>
                  <Text style={s.body}>{o.summary}</Text>
                  <Text style={s.subtitle}>{money(o.total)}</Text>
                  {o.status === 'open' && o.url && validCheckout(o.url) && (
                    <Action
                      label="Resume checkout"
                      run={() =>
                        Linking.openURL(o.url!).catch(() => Alert.alert('Couldn’t open Stripe'))
                      }
                    />
                  )}
                </View>
              ))}
              <Link label="Refresh status" run={refresh} />
              <Link label="Continue shopping" run={() => go('shop')} />
            </>
          )}
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}
