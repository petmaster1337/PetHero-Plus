import React, { useState } from 'react';
import { ScrollView, View, Text, Pressable } from 'react-native';
import { ui as s, palette as c } from '@/components/CareBrand';
import { useAuth } from '@/providers/AuthProvider';
import Booking from './ongoingServiceTab';
export default function OngoingService() {
  const { hero, services } = useAuth();
  const [own, set] = useState(true),
    [index, select] = useState(0);
  const list = own || !hero ? services.contractor : services.contractee;
  return (
    <ScrollView style={s.screen} contentContainerStyle={s.page}>
      {hero && (
        <View style={s.row}>
          {[true, false].map((key) => (
            <Pressable
              key={String(key)}
              style={[s.pill, { flex: 1, backgroundColor: key === own ? c.ink : c.cream }]}
              onPress={() => {
                set(key);
                select(0);
              }}
            >
              <Text style={[s.cta, { color: key === own ? 'white' : c.accent }]}>
                {key ? 'My pets' : 'As a Hero'}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
      {list.length ? (
        list.map((item: any, i: number) => (
          <Booking
            key={item.contract?._id || i}
            item={item}
            index={i}
            selectedIndex={index}
            setSelectedIndex={select}
          />
        ))
      ) : (
        <Text style={s.body}>No upcoming bookings.</Text>
      )}
    </ScrollView>
  );
}
