import React, { useState } from 'react';
import { FlatList, View, Text, Pressable } from 'react-native';
import { useAuth } from '@/providers/AuthProvider';
import { ui as s, palette as c } from '@/components/CareBrand';
import MessageFlatList from '@/components/messageFlatList';
export default function Messages() {
  const { messages } = useAuth();
  const [box, select] = useState<'receiver' | 'sender'>('receiver');
  const items = [...(messages[box] || [])].sort(
    (a, b) => Date.parse(b.message.createdAt) - Date.parse(a.message.createdAt),
  );
  return (
    <View style={s.screen}>
      <FlatList
        contentContainerStyle={s.page}
        ListHeaderComponent={
          <View style={s.row}>
            {(['receiver', 'sender'] as const).map((k) => {
              const count = messages[k].filter(
                (x) => x.type !== 'ended' && (k === 'sender' || x.type !== 'viewed'),
              ).length;
              return (
                <Pressable
                  key={k}
                  style={[s.pill, { flex: 1, backgroundColor: k === box ? c.ink : c.cream }]}
                  onPress={() => select(k)}
                  accessibilityState={{ selected: box === k }}
                >
                  <Text style={[s.cta, { color: box === k ? 'white' : c.accent }]}>
                    {k === 'receiver' ? 'Inbox' : 'Sent'}
                    {count ? ' · ' + count : ''}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        }
        data={items}
        keyExtractor={(i) => i._id || i.message._id}
        renderItem={({ item }) => <MessageFlatList params={item} />}
        ListEmptyComponent={
          <View style={s.card}>
            <Text style={s.subtitle}>
              {box === 'receiver' ? 'Your inbox is clear.' : 'No sent messages yet.'}
            </Text>
            <Text style={s.body}>Messages about your bookings will appear here.</Text>
          </View>
        }
      />
    </View>
  );
}
