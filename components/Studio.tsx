import React, { useEffect, useRef, useState } from 'react';
import {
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
import { Receipt, studio, checkout } from '@/services/studio';
import { useAuth } from '@/providers/AuthProvider';
const images = {
  mini: require('@/assets/studio/mini.webp'),
  tee: require('@/assets/studio/tee.webp'),
  lamp: require('@/assets/studio/lamp.webp'),
};
const photoUri = (raw: string) => 'data:image/jpeg;base64,' + raw;
type Step = 'shop' | 'design' | 'bag' | 'orders';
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
}: {
  icon: React.ComponentProps<typeof Feather>['name'];
  label: string;
  run: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={run}
      style={({ pressed }) => [
        s.center,
        { width: 44, borderRadius: 22, backgroundColor: pressed ? c.line : c.cream },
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
  return <Boutique key={user?._id || 'guest'} token={user?._id ? token : ''} />;
}
function Boutique({ token }: { token: string }) {
  const router = useRouter();
  const [step, go] = useState<Step>('shop');
  const [draft, edit] = useState<Line>(initial('mini'));
  const [index, setIndex] = useState(-1);
  const [bag, update] = useState<Line[]>([]);
  const [orders, list] = useState<Receipt[]>([]);
  const [error, warn] = useState('');
  const [busy, setBusy] = useState(false);
  const [ready, enable] = useState(false);
  const [consent, agree] = useState(false);
  const lock = useRef(false);
  const request = useRef('');
  const active = useRef(true);
  const product = catalog[draft.product];
  const home = () => router.dismissTo(token ? '/(tabs)' : '/(auth)/loginScreen');
  const back = () =>
    step === 'shop'
      ? router.canGoBack()
        ? router.back()
        : home()
      : go(step === 'design' && index >= 0 ? 'bag' : 'shop');
  useFocusEffect(
    React.useCallback(() => {
      const entry = BackHandler.addEventListener('hardwareBackPress', () => {
        if (step === 'shop') return false;
        back();
        return true;
      });
      return () => entry.remove();
    }, [step, index]),
  );
  useEffect(() => {
    active.current = true;
    if (token)
      studio('status', token)
        .then((v) => {
          if (active.current) enable(v.mode === mode);
        })
        .catch(() => {});
    return () => {
      active.current = false;
    };
  }, [token]);
  async function refresh() {
    if (!token) return;
    try {
      if ((await studio('status', token)).mode !== mode) throw Error();
      const data = await studio('orders', token);
      if (!Array.isArray(data)) throw Error();
      if (!active.current) return;
      list(data);
      warn('');
      if (data.some((o) => o.id === request.current && o.status === 'paid')) change([]);
      else if (data.some((o) => o.id === request.current && o.status === 'expired'))
        request.current = '';
    } catch {
      if (active.current) warn('Couldn’t refresh orders. Please try again.');
    }
  }
  useEffect(() => {
    if (step !== 'orders') return;
    refresh();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => sub.remove();
  }, [step, token]);
  function change(next: Line[]) {
    update(next);
    request.current = '';
    agree(false);
  }
  function choose(kind: Product, i = -1) {
    setIndex(i);
    edit(i >= 0 ? bag[i] : initial(kind));
    go('design');
  }
  async function pick() {
    try {
      const result = await Picker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 1,
        allowsMultipleSelection: false,
        exif: false,
      });
      if (result.canceled) return;
      const img = result.assets[0];
      const edge = Math.min(1800, Math.max(img.width, img.height));
      const out = await manipulateAsync(
        img.uri,
        [{ resize: img.width >= img.height ? { width: edge } : { height: edge } }],
        { compress: 0.84, format: SaveFormat.JPEG, base64: true },
      );
      if (!out.base64 || out.base64.length > 2800000) throw Error();
      edit({ ...draft, photo: out.base64 });
    } catch {
      Alert.alert('Choose another photo', 'Use a clear, smaller photo of one pet.');
    }
  }
  async function pay() {
    if (!token || !bag.length || !consent || lock.current) return;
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
  return (
    <SafeAreaView edges={['top']} style={s.screen}>
      <View style={[s.page, s.between, { paddingBottom: 8, paddingHorizontal: 15, paddingTop: 8 }]}>
        <Button icon="chevron-left" label="Go back" run={back} />
        <Pressable accessibilityRole="button" accessibilityLabel="PetHero home" onPress={home}>
          <Brand />
        </Pressable>
        <View>
          <Button label={'Shopping bag, ' + bag.length} icon="shopping-bag" run={() => go('bag')} />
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
              {bag.length}
            </Text>
          )}
        </View>
      </View>
      <ScrollView
        key={step}
        contentContainerStyle={[s.page, { paddingBottom: token ? 145 : 48 }]}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        {step === 'shop' && (
          <>
            <View style={[s.between, { minHeight: 44 }]}>
              <Text style={s.label}>PetHero Studio</Text>
              {!!token && <Link label="Orders" run={() => go('orders')} />}
            </View>
            <Text style={[s.title, { fontSize: 37, lineHeight: 40 }]}>
              Good things.{'\n'}
              <Text style={s.italic}>Made personal.</Text>
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => choose('mini')}
              style={({ pressed }) => ({
                overflow: 'hidden',
                borderRadius: 25,
                opacity: pressed ? 0.85 : 1,
                backgroundColor: c.cream,
              })}
            >
              <Image
                source={images.mini}
                style={{ width: '100%', aspectRatio: 1.5 }}
                contentFit="cover"
                accessibilityLabel="Example of a miniature on a personalized base"
              />
              <View style={{ padding: 18, gap: 8 }}>
                <Text style={s.label}>Custom 3D figurines</Text>
                <View style={[s.between, { flexWrap: 'wrap' }]}>
                  <Text style={s.subtitle}>PetHero Mini</Text>
                  <Text style={s.link}>From {money(catalog.mini.variants[0][1])}</Text>
                </View>
                <Text style={s.body}>Turn your pet’s photo into a miniature.</Text>
                <View style={[s.pill, s.row, { marginTop: 4 }]}>
                  <Text style={s.cta}>Customize a Mini</Text>
                  <Feather name="arrow-right" color={c.orange} size={19} />
                </View>
              </View>
            </Pressable>
            <Text style={s.subtitle}>More from the studio</Text>
            <View style={[s.row, { gap: 14, alignItems: 'flex-start' }]}>
              {(['lamp', 'tee'] as const).map((kind) => (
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
                    {kind === 'lamp' ? 'From ' : ''}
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
            <Text style={s.label}>{product.tag}</Text>
            <Text style={[s.title, { fontSize: 35 }]}>{product.title}</Text>
            <Image
              source={images[draft.product]}
              style={{ width: '100%', aspectRatio: 1.5, borderRadius: 24 }}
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
                  {draft.product !== 'tee' && <Text style={s.link}>{money(amount)}</Text>}
                </Pressable>
              ))}
            </View>
            <Text style={s.label}>Pet’s name</Text>
            <TextInput
              accessibilityLabel="Pet name"
              style={s.field}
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
              onPress={pick}
            >
              {draft.photo ? (
                <Image
                  contentFit="contain"
                  style={{ height: 170, width: '100%', borderRadius: 14 }}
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
              Your photo stays on this device until checkout. The finished design may vary from the
              example.
            </Text>
            {token ? (
              <Action
                label={(index < 0 ? 'Add to bag' : 'Save changes') + ' · ' + money(cost(draft))}
                disabled={!draft.photo || !draft.name.trim()}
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
            ) : (
              <>
                <Text style={s.body}>
                  Sign in to start an order. You’ll need to reselect your photo.
                </Text>
                <Action label="Sign in" run={home} />
              </>
            )}
          </>
        )}
        {step === 'bag' && (
          <>
            <Text style={s.title}>
              Your <Text style={s.italic}>bag.</Text>
            </Text>
            {!bag.length ? (
              <Text style={s.body}>Choose a piece to make it your own.</Text>
            ) : (
              <>
                {bag.map((item, i) => (
                  <View style={s.card} key={i}>
                    <View style={s.row}>
                      <Image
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
                        run={() => change(bag.filter((_, n) => n !== i))}
                      />
                    </View>
                    <View style={s.between}>
                      <Link label="Edit" run={() => choose(item.product, i)} />
                      <View style={s.row}>
                        {([-1, 1] as const).map((d) => (
                          <React.Fragment key={d}>
                            {d === 1 && <Text style={s.body}>{item.quantity}</Text>}
                            <Button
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
                <View style={s.between}>
                  <Text style={s.body}>US shipping</Text>
                  <Text style={s.body}>{money(shipping)}</Text>
                </View>
                <View style={s.between}>
                  <Text style={s.subtitle}>Before tax</Text>
                  <Text style={s.subtitle}>{money(total(bag))}</Text>
                </View>
                {!live && <Text style={s.body}>Test order only. No charge or shipment.</Text>}
                {ready ? (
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
                        I have permission to share these photos with PetHero to personalize this
                        order.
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
                    <Text style={s.body}>
                      Checkout is offline. Keep this bag open and try again later.
                    </Text>
                    <Link
                      label="Check availability"
                      run={async () => {
                        try {
                          if ((await studio('status', token)).mode === mode) return enable(true);
                        } catch {}
                        Alert.alert('Checkout is still offline');
                      }}
                    />
                  </View>
                )}
                <Link label="View orders" run={() => go('orders')} />
              </>
            )}
            <Link label="Continue shopping" run={() => go('shop')} />
          </>
        )}
        {step === 'orders' && (
          <>
            <Text style={s.title}>
              Studio <Text style={s.italic}>orders.</Text>
            </Text>
            {!live && <Text style={s.body}>Test orders only. Nothing will be shipped.</Text>}
            {error ? (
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
      </ScrollView>
    </SafeAreaView>
  );
}
