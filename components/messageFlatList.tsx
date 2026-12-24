import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '@/providers/AuthProvider';
import { ui as s } from './CareBrand';
import { Avatar } from './HomePets';
export default function MessageRow({ params }: { params: any }) {
  const { sender, receiver, message } = params;
  const { user } = useAuth();
  const router = useRouter();
  const person = sender?._id === user?._id ? receiver : sender;
  if (!person || !message) return null;
  return (
    <Pressable
      style={[s.card, s.row]}
      onPress={() =>
        router.push({
          pathname: '/user/message',
          params: {
            sender: JSON.stringify(sender),
            receiver: JSON.stringify(receiver),
            message: JSON.stringify(message),
          },
        })
      }
    >
      <Avatar size={46} uri={person.image} name={person.name} />
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={s.label} numberOfLines={1}>
          {person.name}
        </Text>
        <Text style={{ fontSize: 16, fontWeight: '600' }} numberOfLines={1}>
          {message.subject}
        </Text>
        <Text numberOfLines={2} style={s.body}>
          {message.message}
        </Text>
        {!!message.createdAt && (
          <Text style={[s.body, { fontSize: 13 }]}>
            {new Date(message.createdAt).toLocaleString()}
          </Text>
        )}
      </View>
    </Pressable>
  );
}
