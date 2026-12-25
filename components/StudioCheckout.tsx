import React, { useState, useEffect, useRef } from 'react';
import {
  Text,
  View,
  TextInput,
  Pressable,
  ActivityIndicator,
  Linking,
  Platform,
  StyleSheet,
  Alert,
} from 'react-native';
import { Image } from 'expo-image';
import {
  initStripe,
  initPaymentSheet,
  presentPaymentSheet,
  handleURLCallback,
} from '@stripe/stripe-react-native';
import { money, cost } from '@/constants/studio';
import type { Bag } from '@/services/studioVault';
import { ui, palette as c } from './CareBrand';
const root = process.env.EXPO_PUBLIC_STUDIO_V2_URL || '';
const pk = process.env.EXPO_PUBLIC_STRIPE_KEY || '';
// Internal branch: always sandboxed. The default path has no network calls.
export const localTrial = process.env.EXPO_PUBLIC_STUDIO_V2 !== 'test';
export const sandbox: boolean = true;
type Receipt = {
  id: string;
  revision: number;
  quoteId: string;
  validUntil: number;
  subtotal: number;
  shipping: number;
  tax: number;
  total: number;
  state: string;
  productionDays: number;
  lines: { name: string; title: string; quantity: number }[];
  packages: {
    id: string;
    tracking?: string;
    carrier?: string;
    service: string;
    days: number | null;
    status: string;
  }[];
  jobs: { id: string; step: string; line: number; proof?: string }[];
};
const empty = { name: '', street1: '', street2: '', city: '', state: '', zip: '' };
const fields = {
  name: 'Full name',
  street1: 'Street address',
  street2: 'Apt or suite (optional)',
  city: 'City',
  state: 'State',
  zip: 'ZIP code',
};
const api = async (token: string, path: string, body?: unknown, key?: string) => {
  if (
    localTrial ||
    !sandbox ||
    !token ||
    !/^https:\/\/[a-z0-9.-]+(:\d+)?\/studio\/v2$/.test(root) ||
    !pk.startsWith('pk_test_')
  )
    throw Error('Test checkout is not configured.');
  const ctrl = new AbortController(),
    timer = setTimeout(() => ctrl.abort(), 35000);
  try {
    const r = await fetch(root + '/' + path, {
      method: body ? 'POST' : 'GET',
      signal: ctrl.signal,
      headers: {
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json',
        ...(key ? { 'Idempotency-Key': key } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (r.status === 404 && path.startsWith('orders/') && !body && !path.includes('proofs/'))
      return null;
    const value = await r.json();
    if (!r.ok) throw Error(value.message || 'Check orders before retrying.');
    return value;
  } finally {
    clearTimeout(timer);
  }
};
function Pill({
  label,
  run,
  secondary = false,
}: {
  label: string;
  run: () => void;
  secondary?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.pill,
        { backgroundColor: secondary ? c.cream : c.ink, opacity: pressed ? 0.64 : 1 },
      ]}
      onPress={run}
    >
      <Text style={{ fontWeight: '700', fontSize: 15, color: secondary ? c.ink : 'white' }}>
        {label}
      </Text>
    </Pressable>
  );
}
function Pair({ label, amount }: { label: string; amount: number }) {
  return (
    <View style={ui.between}>
      <Text style={ui.body}>{label}</Text>
      <Text style={ui.subtitle}>{money(amount)}</Text>
    </View>
  );
}
type Props = {
  renew: () => void;
  token: string;
  bag: Bag;
  history?: boolean;
  paid: (key: string) => void;
  lock: (busy: boolean) => void;
};
export function StudioCheckout({ token, bag, history, paid, lock, renew }: Props) {
  const [address, setAddress] = useState(empty),
    [consent, agree] = useState(false),
    [quote, setQuote] = useState<Receipt | null>(null);
  const [orders, setOrders] = useState<Receipt[]>([]),
    [proof, setProof] = useState<Record<string, string>>({});
  const [loaded, setLoaded] = useState('');
  const [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false);
  const mounted = useRef(true),
    pending = useRef(false);
  const get = (p: string, body?: unknown, key?: string) => api(token, p, body, key);
  const subtotal = bag.lines.reduce((n, l) => n + cost(l), 0);
  async function run(f: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    lock(true);
    setMessage('');
    try {
      await f();
    } catch (e) {
      if (mounted.current)
        setMessage(e instanceof Error ? e.message : 'Check orders before retrying.');
    } finally {
      pending.current = false;
      if (mounted.current) {
        setBusy(false);
        lock(false);
      }
    }
  }
  async function refresh() {
    const data: Receipt[] = await get('orders');
    if (!mounted.current) return;
    setOrders(data);
    if (data.some((x) => x.id === bag.id && x.state === 'paid')) paid(bag.id);
  }
  useEffect(() => {
    mounted.current = true;
    const sub = Linking.addEventListener('url', (e) => {
      if (e.url.startsWith('pethero-app://studio-return')) void handleURLCallback(e.url);
    });
    if (history) void run(refresh);
    return () => {
      mounted.current = false;
      sub.remove();
    };
  }, []);
  async function price() {
    if (!consent) throw Error('Confirm permission to upload your photos.');
    const catalog = await get('catalog');
    if (catalog.mode !== 'test') throw Error('Sandbox unavailable.');
    const previous: Receipt | null = await get('orders/' + bag.id);
    if (!previous) {
      const items = [],
        seen = new Map<string, string>();
      for (const l of bag.lines) {
        const sku = l.product + '-' + l.option;
        if (!catalog.items.some((v: any) => v.sku === sku && v.unit * l.quantity === cost(l)))
          throw Error('The catalog changed. Review your items.');
        let asset = seen.get(l.photo);
        if (!asset) {
          const up = await get('assets', { photo: l.photo, consent: 'studio-photo-v1' });
          asset = String(up.id);
          seen.set(l.photo, asset);
        }
        items.push({ sku, name: l.name, quantity: l.quantity, asset });
      }
      await get('carts/import', {
        id: bag.id,
        items,
        consent: 'studio-photo-v1',
        catalog: catalog.version,
      });
    } else if (!['cart', 'quoted'].includes(previous.state)) {
      await refresh();
      setMessage('Check this order below before trying again.');
      return;
    }
    const q: Receipt = await get('quotes', { id: bag.id, address: { ...address, country: 'US' } });
    if (
      q.subtotal !== subtotal ||
      q.total !== subtotal + q.shipping + q.tax ||
      q.id !== bag.id ||
      !Number.isSafeInteger(q.total)
    )
      throw Error('Review the updated total.');
    setQuote(q);
  }
  async function checkout(q: Receipt) {
    if (q.state !== 'paying' && q.validUntil <= Date.now()) {
      setQuote(null);
      throw Error('Refresh the shipping rate.');
    }
    const r = await get(
      'orders',
      { id: q.id, quoteId: q.quoteId, expected: q.total, accept: true },
      q.id,
    );
    if (!mounted.current || !r.secret || r.order?.total !== q.total || r.order.id !== q.id)
      throw Error('Review your orders.');
    await initStripe({
      publishableKey: pk,
      merchantIdentifier: 'merchant.com.petheroplus.pethero',
      urlScheme: 'pethero-app',
    });
    const init = await initPaymentSheet({
      merchantDisplayName: 'PetHero Studio · Test',
      paymentIntentClientSecret: r.secret,
      returnURL: 'pethero-app://studio-return',
      ...(Platform.OS === 'ios'
        ? { applePay: { merchantCountryCode: 'US' } }
        : { googlePay: { merchantCountryCode: 'US', currencyCode: 'USD', testEnv: true } }),
    });
    if (init.error) throw Error('Payment sheet unavailable. Resume from orders.');
    const result = await presentPaymentSheet();
    if (!mounted.current) return;
    setQuote(null);
    await refresh();
    setMessage(
      result.error
        ? 'Payment not confirmed. Check your order.'
        : 'Check the server confirmation below.',
    );
  }
  async function change(o: Receipt, body?: object) {
    await get('orders/' + o.id + (body ? '/proofs' : '/cancel'), body || {});
    await refresh();
  }
  return (
    <View style={{ gap: 14 }}>
      <Text style={styles.badge}>STUDIO TEST / NO REAL CHARGES OR SHIPPING</Text>
      {!history && (
        <>
          <Pair label="Items" amount={subtotal} />
          <Text style={ui.subtitle}>Delivery address</Text>
          <Text style={ui.body}>Use a US test address and synthetic pet images only.</Text>
          {(Object.keys(empty) as (keyof typeof empty)[]).map((k) => (
            <TextInput
              key={k}
              accessibilityLabel={fields[k]}
              autoCorrect={false}
              placeholderTextColor={c.muted}
              placeholder={fields[k]}
              value={address[k]}
              maxLength={k === 'state' ? 2 : k === 'zip' ? 10 : 100}
              style={styles.field}
              onChangeText={(v) => {
                setQuote(null);
                setAddress({ ...address, [k]: k === 'state' ? v.toUpperCase() : v });
              }}
            />
          ))}
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: consent }}
            onPress={() => {
              agree(!consent);
              setQuote(null);
            }}
          >
            <Text style={ui.body}>
              {consent ? '☑' : '☐'} I have permission to upload these photos to PetHero for this
              test order.
            </Text>
          </Pressable>
          {quote ? (
            <View style={[ui.card, { gap: 10 }]}>
              <Text style={ui.body}>
                Production estimate · {quote.productionDays} business days
              </Text>
              {quote.packages.map((p) => (
                <Text key={p.id} style={ui.body}>
                  {p.service.replace(/_/g, ' ')} ·{' '}
                  {p.days == null ? 'Transit time pending' : p.days + ' days in transit'}
                </Text>
              ))}
              <Pair label="Shipping" amount={quote.shipping} />
              <Pair label="Sales tax" amount={quote.tax} />
              <Pair label="Total" amount={quote.total} />
              <Pill
                label={'Pay in test mode · ' + money(quote.total)}
                run={() => void run(() => checkout(quote))}
              />
            </View>
          ) : (
            <Pill label="Calculate shipping and tax" run={() => void run(price)} />
          )}
        </>
      )}
      {busy && <ActivityIndicator color={c.accent} />}
      {!!message && (
        <Text accessibilityLiveRegion="polite" style={ui.body}>
          {message}
        </Text>
      )}
      <Pill secondary label="Refresh orders" run={() => void run(refresh)} />
      {history && !busy && !orders.length && !message && (
        <Text style={ui.body}>No Studio test orders yet.</Text>
      )}
      {orders.map((o) => (
        <View key={o.id} style={[ui.card, { gap: 12 }]}>
          <Text style={ui.subtitle}>
            #{o.id.slice(0, 8)} · {o.state} · {money(o.total)}
          </Text>
          {o.lines.map((l, i) => (
            <Text key={i} style={ui.body}>
              {l.quantity} × {l.title} · {l.name}
            </Text>
          ))}
          {o.id === bag.id && ['cancelled', 'refunded'].includes(o.state) && (
            <Pill label="Start a new order with these designs" run={renew} />
          )}
          {o.state === 'paying' && (
            <Pill label="Resume test payment" run={() => void run(() => checkout(o))} />
          )}
          {o.jobs.map((j) => (
            <View key={j.id} style={{ gap: 10 }}>
              <Text style={ui.body}>
                {o.lines[j.line].name} · {j.step}
              </Text>
              {o.state === 'paid' &&
                j.step === 'proof' &&
                j.proof &&
                (proof[j.proof] ? (
                  <>
                    <Image
                      source={{ uri: proof[j.proof] }}
                      onLoad={() => setLoaded(j.proof!)}
                      cachePolicy="none"
                      style={{ height: 230, borderRadius: 12 }}
                      contentFit="contain"
                    />
                    {loaded === j.proof && (
                      <Pill
                        label="Approve this proof"
                        run={() =>
                          void run(() =>
                            change(o, {
                              revision: o.revision,
                              job: j.id,
                              proof: j.proof,
                              action: 'approve',
                            }),
                          )
                        }
                      />
                    )}
                    <Pill
                      secondary
                      label="Request changes"
                      run={() =>
                        void run(() =>
                          change(o, {
                            revision: o.revision,
                            job: j.id,
                            proof: j.proof,
                            action: 'reject',
                          }),
                        )
                      }
                    />
                  </>
                ) : (
                  <Pill
                    label="Review design"
                    run={() =>
                      void run(async () => {
                        const p = await get('orders/' + o.id + '/proofs/' + j.proof);
                        setProof({ ...proof, [j.proof!]: p.url });
                      })
                    }
                  />
                ))}
            </View>
          ))}
          {o.packages
            .filter((p) => p.tracking)
            .map((p) => (
              <Text selectable key={p.id} style={ui.body}>
                {p.carrier} · {p.tracking} · {p.status}
              </Text>
            ))}
          {(o.state === 'paying' ||
            (o.state === 'paid' &&
              o.jobs.every((j) => ['review', 'proof', 'approved'].includes(j.step)))) && (
            <Pill
              secondary
              label="Cancel test order"
              run={() =>
                Alert.alert('Cancel this test order?', undefined, [
                  { text: 'Keep order' },
                  {
                    text: 'Cancel order',
                    style: 'destructive',
                    onPress: () => void run(() => change(o)),
                  },
                ])
              }
            />
          )}
        </View>
      ))}
    </View>
  );
}
const styles = StyleSheet.create({
  badge: { fontSize: 11, fontWeight: '700', color: c.accent, letterSpacing: 1 },
  field: {
    fontSize: 16,
    color: c.ink,
    padding: 14,
    borderWidth: 1,
    borderRadius: 14,
    borderColor: c.line,
  },
  pill: {
    minHeight: 50,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 10,
  },
});
