import React, { useEffect, useRef } from 'react';
import { View, Text, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/providers/AuthProvider';
import { useStripeConnect } from '@/hooks/useStripeConnect';
import { Brand, ui as s, palette as c } from '@/components/CareBrand';
import { useRouter } from 'expo-router';
import Feed from '@/components/Feed';

const FeedScreen = () => {
  const router = useRouter();
  const { user, services, hero, token, methods } = useAuth();
  const memo = useRef<any>({ attempts: 2 });

  const { openDashboard, getLink, balance, link } = useStripeConnect(token, user);
  useEffect(() => {
    if (services.contractee.length === 0 && services.contractor.length === 0) {
      (async () => {
        if (memo.current.attempts > 0) {
          await methods.updateServices(false);
          await methods.updateServices(true);
          memo.current.attempts--;
        }
      })();
    }
    if (!link) {
      getLink();
    }
  }, [user, token]);

  const converter = (key: string): string => {
    const items: Record<string, string> = {
      usd: '$',
      brl: 'R$',
      cad: 'CA$',
    };
    return items[key.toLowerCase()] ?? '$';
  };

  const getBalance = () => {
    const available = balance?.available;
    const pending = balance?.pending;
    let availableTotal: any = {};
    let pendingTotal: any = {};
    for (const item of available || []) {
      if (!availableTotal.hasOwnProperty(item.currency)) {
        availableTotal[item.currency] = 0;
      }
      availableTotal[item.currency] += item.amount;
    }
    for (const item of pending || []) {
      if (!pendingTotal.hasOwnProperty(item.currency)) {
        pendingTotal[item.currency] = 0;
      }
      pendingTotal[item.currency] += item.amount;
    }
    return (['Available', 'Pending'] as const).map((title, i) => {
      const totals = i ? pendingTotal : availableTotal;
      return (
        <View key={title} style={{ flex: 1, gap: 6 }}>
          <Text style={s.label}>{title}</Text>
          {Object.keys(totals).length ? (
            Object.keys(totals).map((key) => (
              <Text key={key} style={[s.subtitle, { fontSize: 21 }]}>
                {converter(key)}
                {(totals[key] / 100).toFixed(2)}
              </Text>
            ))
          ) : (
            <Text style={s.body}>—</Text>
          )}
        </View>
      );
    });
  };
  return (
    <SafeAreaView edges={['top']} style={s.screen}>
      <Feed
        header={
          <View style={[s.page, { paddingBottom: 4 }]}>
            <Pressable accessibilityLabel="PetHero home" onPress={() => router.navigate('/(tabs)')}>
              <Brand />
            </Pressable>
            <Text style={s.title}>
              Your <Text style={s.italic}>feed.</Text>
            </Text>
            {hero?.bgAcceptedAt && (
              <View style={s.card}>
                <View style={s.row}>{getBalance()}</View>
                <Pressable accessibilityRole="button" style={s.pill} onPress={openDashboard}>
                  <Text style={s.cta}>Open Stripe dashboard</Text>
                </Pressable>
              </View>
            )}
          </View>
        }
      />
    </SafeAreaView>
  );
};
export default FeedScreen;
