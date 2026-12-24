import React from 'react';
import { View, Text } from 'react-native';
import { amounts, money } from '@/constants/servicePricing';
import { palette, ui } from '@/components/CareBrand';

export function BookingReceipt({
  price,
  demo = false,
  estimate = false,
}: {
  price: number;
  demo?: boolean;
  estimate?: boolean;
}) {
  const bill = amounts(price);
  const rows = [
    ['Caregiver', bill.transfer],
    ['PetHero software · 10%', bill.software],
    ['Processing · 2.9% + $0.30', bill.processing],
  ] as const;
  return (
    <View style={[ui.card, { gap: 16 }]}>
      <Text style={ui.label}>Your booking</Text>
      {rows.map(([label, cents]) => (
        <View key={label} style={ui.between}>
          <Text style={[ui.body, { flex: 1, fontSize: 15 }]}>{label}</Text>
          <Text style={{ color: palette.ink, fontSize: 16, fontVariant: ['tabular-nums'] }}>
            ${money(cents)}
          </Text>
        </View>
      ))}
      <View style={[ui.between, { borderTopWidth: 1, borderColor: palette.line, paddingTop: 14 }]}>
        <Text style={[ui.subtitle, { flex: 1, fontSize: 22 }]}>
          {estimate ? 'Estimated total' : 'Total'}
        </Text>
        <Text style={[ui.subtitle, { fontWeight: 'bold' }]}>${money(bill.total)}</Text>
      </View>
      <Text style={[ui.body, { fontSize: 13, lineHeight: 18 }]}>
        {demo
          ? 'Simulation only. No request is sent and no payment is taken.'
          : estimate
            ? 'Review the final price after your Hero confirms.'
            : 'Your payment method is saved now. Billing follows the service.'}
      </Text>
    </View>
  );
}
