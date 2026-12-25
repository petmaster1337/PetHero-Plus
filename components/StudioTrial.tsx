import React, { useState, useEffect, useRef } from 'react';
import { View, Text, Alert, Pressable, ActivityIndicator } from 'react-native';
import { Image } from 'expo-image';
import { Feather } from '@expo/vector-icons';
import { money, catalog } from '@/constants/studio';
import { Bag, restore, checkoutTrial, advanceTrial, forget } from '@/services/studioVault';
import { Stage, allowed, trialTotal, stages } from '@/services/studioTrial';
import { ui as s, palette as c } from './CareBrand';

const copy: Record<Stage, [string, string, string]> = {
  paid: ['Payment simulated', 'We saved a copy of your designs for review.', 'Simulate payment'],
  proof: [
    'Review your designs',
    'Check the name, reference photo and variant below. This is a sample proof.',
    'Send sample proof',
  ],
  approved: ['Proof approved', 'Your designs are ready for production.', 'Approve designs'],
  making: ['In production', 'Your pieces are being made in this simulation.', 'Start production'],
  quality: ['Quality check', 'Inspect the simulated pieces before packing.', 'Review quality'],
  packed: ['Packed', 'All pieces passed the simulated quality check.', 'Approve and pack'],
  label: ['Test label ready', 'A label is not a carrier pickup.', 'Simulate a label'],
  transit: ['On the way', 'The simulated carrier has picked up the order.', 'Simulate pickup'],
  delivered: [
    'Delivered',
    'You reached the end of this test order. No shipment was made.',
    'Simulate delivery',
  ],
  refunded: [
    'Test payment reversed',
    'This simulation is closed. No money moved.',
    'Simulate a full refund',
  ],
};
function Button({ label, action, soft }: { label: string; action: () => void; soft?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={action}
      style={({ pressed }) => [
        s.pill,
        { opacity: pressed ? 0.72 : 1, backgroundColor: soft ? c.cream : c.ink },
      ]}
    >
      <Text style={[s.cta, { textAlign: 'center', color: soft ? c.ink : '#fff' }]}>{label}</Text>
    </Pressable>
  );
}
function Summary({ bag }: { bag: Bag }) {
  const { subtotal, freight, tax, total } = trialTotal(bag.lines);
  return (
    <View style={{ gap: 9 }}>
      {(
        [
          ['Items', subtotal],
          ['Test shipping', freight],
          ['Sample tax · 6.5%', tax],
        ] as const
      ).map(([label, n]) => (
        <View style={s.between} key={label}>
          <Text style={s.body}>{label}</Text>
          <Text style={{ color: c.ink, fontWeight: '600' }}>{money(n)}</Text>
        </View>
      ))}
      <View style={[s.between, { borderTopWidth: 1, borderTopColor: c.line, paddingTop: 13 }]}>
        <Text style={s.subtitle}>Test total</Text>
        <Text style={s.subtitle}>{money(total)}</Text>
      </View>
    </View>
  );
}
export function StudioTrial({
  scope,
  bag,
  history,
  done,
  lock,
  shop,
}: {
  scope: string;
  bag: Bag;
  history?: boolean;
  done: () => void;
  lock: (b: boolean) => void;
  shop: () => void;
}) {
  const [order, set] = useState<Bag | null>(null),
    [error, warn] = useState(''),
    [ready, enable] = useState(false);
  const guard = useRef(false);
  const key = 'trial-' + scope;
  useEffect(() => {
    let mounted = true;
    restore(key)
      .then((value) => {
        if (mounted) {
          set(value.stage ? value : null);
          enable(true);
        }
      })
      .catch(() => {
        if (mounted) warn('Your test order could not be opened.');
      });
    return () => {
      mounted = false;
    };
  }, [key]);
  const stage = order?.stage;
  const closed = stage === 'delivered' || stage === 'refunded';
  async function run(action: () => Promise<void>) {
    if (guard.current) return;
    guard.current = true;
    lock(true);
    warn('');
    try {
      await action();
    } catch {
      warn('Your saved order may have changed. Reopen Test orders and try again.');
    } finally {
      guard.current = false;
      lock(false);
    }
  }
  if (!ready) return error ? <Text style={s.body}>{error}</Text> : <ActivityIndicator />;
  return (
    <View style={{ gap: 15 }}>
      <View style={[s.card, { backgroundColor: c.cream, gap: 8 }]}>
        <View style={s.row}>
          <Feather name="shield" size={17} color={c.accent} />
          <Text style={s.label}>Studio V2 · Test only</Text>
        </View>
        <Text style={[s.body, { fontSize: 14, lineHeight: 20 }]}>
          No charges, uploads or shipments. This device keeps the latest sample order for 72 hours.
        </Text>
      </View>
      {!!error && <Text style={s.body}>{error}</Text>}
      {!history ? (
        <>
          <Summary bag={bag} />
          {stage && !closed ? (
            <Button label="Continue current test order" action={done} />
          ) : (
            <Button
              label="Simulate checkout"
              action={() =>
                Alert.alert(
                  'Simulate payment?',
                  money(trialTotal(bag.lines).total) +
                    ' · Sample prices only. This will replace your last test order.',
                  [
                    { text: 'Go back', style: 'cancel' },
                    {
                      text: 'Simulate',
                      onPress: () =>
                        void run(async () => {
                          await checkoutTrial(scope, bag.id);
                          done();
                        }),
                    },
                  ],
                )
              }
            />
          )}
        </>
      ) : !order || !stage ? (
        <>
          <Text style={s.subtitle}>No test orders yet</Text>
          <Button label="Explore Studio" action={shop} />
        </>
      ) : (
        <>
          <Text style={s.label}>Test order · {order.id.slice(0, 8)}</Text>
          <Text style={[s.title, { fontSize: 34, lineHeight: 39 }]}>{copy[stage][0]}</Text>
          <View style={{ flexDirection: 'row', gap: 4 }}>
            {stages.slice(0, -1).map((x, i) => (
              <View
                key={x}
                style={{
                  height: 5,
                  borderRadius: 3,
                  flex: 1,
                  backgroundColor: i <= stages.indexOf(stage) ? c.accent : c.line,
                }}
              />
            ))}
          </View>
          <Text style={s.body}>{copy[stage][1]}</Text>
          {['label', 'transit', 'delivered'].includes(stage) && (
            <Text selectable style={s.label}>
              Demo tracking · TEST-{order.id.slice(0, 8)}
            </Text>
          )}
          {order.lines.map((l, i) => (
            <View key={i} style={s.row}>
              <Image
                cachePolicy="none"
                style={{ width: 80, height: 80, borderRadius: 18 }}
                source={{ uri: 'data:image/jpeg;base64,' + l.photo }}
              />
              <View style={{ flex: 1 }}>
                <Text style={s.subtitle}>{l.name}</Text>
                <Text style={s.body}>
                  {l.quantity} × {catalog[l.product].title} ·{' '}
                  {catalog[l.product].variants[l.option][0]}
                </Text>
              </View>
            </View>
          ))}
          {allowed(stage).map((to, i) => (
            <Button
              key={to}
              soft={i > 0}
              label={to === 'paid' ? 'Request changes' : copy[to][2]}
              action={() =>
                void run(async () => {
                  set(await advanceTrial(scope, order.id, stage, to));
                })
              }
            />
          ))}
          {closed && <Button label="Back to Studio" action={shop} />}
          <Summary bag={order} />
          <Button
            soft
            label="Delete test order"
            action={() =>
              Alert.alert('Delete the saved test order?', undefined, [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Delete',
                  style: 'destructive',
                  onPress: () =>
                    void run(async () => {
                      await forget(key);
                      set(null);
                    }),
                },
              ])
            }
          />
        </>
      )}
    </View>
  );
}
