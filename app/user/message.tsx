import { ui } from '@/components/CareBrand';
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import Animated from 'react-native-reanimated';
import { useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { useAuth } from '@/providers/AuthProvider';
import { Ionicons } from '@expo/vector-icons';
import { altitudo, dstyles, dtexts, latitudo, Colors } from '@/constants/Constants';
import { SafeAreaView } from 'react-native-safe-area-context';
import SendMessageForm from '@/components/SendMessageForm';
import MessageReplies from '@/components/message.replies';

const MessageDetail = () => {
  const { sender, receiver, message } = useLocalSearchParams();
  const [senderProfile, setSenderProfile] = useState<any>(null);
  const [receiverProfile, setReceiverProfile] = useState<any>(null);
  const [chat, setChat] = useState<any>(null);
  const [chatHour, setChatHour] = useState<any>(null);
  const [blackScreen, setBlackScreen] = useState<boolean>(false);
  const [alertVisible, setAlertVisible] = useState<boolean>(false);
  const { user, messages, methods } = useAuth();
  const [listMessages, setListMessages] = useState<any[]>([]);
  const [oneRep, setOneRep] = useState(1);
  useEffect(() => {
    if (oneRep === 1) {
      setOneRep(0);
      setSenderProfile(JSON.parse(`${sender}`));
      setReceiverProfile(JSON.parse(`${receiver}`));
      setChat(JSON.parse(`${message}`));
    }
  }, [chat]);

  useEffect(() => {
    setChatHour(chat?.createdAt);
  }, [chat]);

  useEffect(() => {
    setListMessages(treatMessages());
  }, [chat, messages]);

  const sendMessage = () => {
    setAlertVisible(!alertVisible);
  };

  const treatMessages = () => {
    let msgs = messages.sender.concat(messages.receiver);
    const msgList = msgs.filter((msg: any) => msg.message.contract === chat?.contract);
    let msgMap = new Map<string, any>();
    let answer: any[] = [];

    for (const msg of msgList) {
      msgMap.set(msg.message?._id, { message: msg, replies: [] });
    }

    for (const msg of msgList) {
      let msgObj = msgMap.get(msg.message?._id);
      if (!msgObj) continue;

      if (msg.message.reply === 'false') {
        answer.push(msgObj);
      } else {
        let parentMsg = msgMap.get(msg.message.reply);
        if (parentMsg) {
          parentMsg.replies.push(msgObj);
        }
      }
    }

    return answer;
  };

  const other = user?._id === senderProfile?._id ? receiverProfile : senderProfile;
  return (
    <ScrollView style={ui.screen} contentContainerStyle={ui.page} automaticallyAdjustKeyboardInsets>
      <View style={ui.card}>
        <Text style={ui.label}>
          From {senderProfile?.name} · To {receiverProfile?.name}
        </Text>
        <Text style={ui.subtitle}>{chat?.subject}</Text>
        <Text style={ui.body}>{chat?.message}</Text>
        {!!chatHour && <Text style={ui.body}>{new Date(chatHour).toLocaleString()}</Text>}
      </View>
      {!!other?._id && (
        <TouchableOpacity onPress={sendMessage} style={ui.pill}>
          <Text style={ui.cta}>Reply</Text>
        </TouchableOpacity>
      )}
      <SendMessageForm
        alertVisible={alertVisible}
        setAlertVisible={setAlertVisible}
        subject={chat?.subject}
        reference={{
          sender: user?._id,
          receiver: other?._id,
          type: 'Reply',
          reply: chat?._id,
          contract: chat?.contract || '',
        }}
      />
      {listMessages.length > 0 && <Text style={ui.subtitle}>Conversation</Text>}
      {listMessages.map((entry) => (
        <MessageReplies
          key={entry.message?._id}
          message={entry.message}
          replies={entry.replies}
          sender={entry.message?.sender}
          receiver={entry.message?.receiver}
          contract={entry.message.contract}
          pressable={false}
        />
      ))}
    </ScrollView>
  );
};
export default MessageDetail;
