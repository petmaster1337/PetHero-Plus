import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Pressable,
  FlatList,
  Text,
  ActivityIndicator,
  ListRenderItemInfo,
} from 'react-native';
import { useAuth } from '@/providers/AuthProvider';

import FeedList from './FeedList';
import { getPetById } from '@/services/pet.service';
import FloatingHire from '@/components/HiringHero';

const PER_PAGE = 25;

import { ui as s } from './CareBrand';
import { Image } from 'expo-image';

import { useRouter } from 'expo-router';
const Feed = ({ header }: { header: React.ReactElement }) => {
  const router = useRouter();
  const { services, messages } = useAuth();
  const [collection, setCollection] = useState<any[]>([]);
  const [list, setList] = useState<any[]>([]);
  const [page, setPage] = useState<number>(1);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [show, setShow] = useState<boolean>(false);
  const [pet, setPet] = useState<any>();
  const [service, setService] = useState<any>();
  const [contractee, setContractee] = useState<any>();

  useEffect(() => {
    const listing = new Map();
    let add = 0;

    for (const item of services?.contractee || []) {
      listing.set(item._id, {
        ...item,
        iam: 'contractee',
        date: item.contract?.date?.start,
        key: Math.floor(listing.size + add++).toString(32),
        subtype: 'service',
      });
    }
    for (const item of services?.contractor || []) {
      listing.set(item._id, {
        ...item,
        iam: 'contractor',
        date: item.contract?.date?.start,
        key: Math.floor(listing.size + add++).toString(32),
        subtype: 'service',
      });
    }
    for (const item of messages?.receiver || []) {
      if (item.subject === 'reminder') continue; // skip reminders
      listing.set(item._id, {
        ...item,
        iam: 'receiver',
        subtype: item.subject === 'reminder' ? 'reminder' : 'message',
        key: Math.floor(listing.size + add++).toString(32),
        date: item.message?.createdAt,
      });
    }
    for (const item of messages?.sender || []) {
      if (item.subject === 'reminder') continue; // skip reminders
      listing.set(item._id, {
        ...item,
        iam: 'sender',
        subtype: item.subject === 'reminder' ? 'reminder' : 'message',
        key: Math.floor(listing.size + add++).toString(32),
        date: item.message?.createdAt,
      });
    }

    const ordered = [...listing.values()].sort((a: any, b: any) => {
      if (a.subtype === 'service' && b.subtype === 'message') {
        return -1;
      } else if (a.subtype === b.subtype) {
        const da = new Date(a.date).getTime();
        const db = new Date(b.date).getTime();
        return db - da;
      } else {
        return 1;
      }
    });

    setCollection(ordered);
    setPage(1);
    setList(ordered.slice(0, PER_PAGE));
  }, [services, messages]);

  const hireAgain = async (params: any) => {
    const cPet = await getPetById(params.contract.pet);
    setPet(cPet);
    setService(params.contract.service);
    setContractee(params.contractee);
    setShow(true);
  };
  const closeHireAgain = () => {
    setShow(false);
  };

  const loadMore = useCallback(() => {
    if (loadingMore) return;
    const start = page * PER_PAGE;
    if (start >= collection.length) return;

    setLoadingMore(true);
    const displayItems = collection.slice(0, (page + 1) * PER_PAGE);

    setList(displayItems);
    setPage(page + 1);
    setLoadingMore(false);
  }, [collection, page, loadingMore]);

  const handleEndReached = () => {
    if (!loadingMore) loadMore();
  };

  const handleRefresh = () => {
    setRefreshing(true);
    const displayItems = collection.slice(0, page * PER_PAGE);
    setList(displayItems);
    setRefreshing(false);
  };

  const renderFooter = () =>
    loadingMore ? (
      <View style={{ padding: 12 }}>
        <ActivityIndicator size="small" />
        <Text style={{ textAlign: 'center', marginTop: 6 }}>Loading more…</Text>
      </View>
    ) : null;

  const keyExtractor = (item: any) => item.key;

  return (
    <View style={{ flex: 1 }}>
      <FlatList
        ListHeaderComponent={header}
        ListEmptyComponent={
          <View style={[s.page, { alignItems: 'center', paddingTop: 36, gap: 14 }]}>
            <Image
              source={require('@/assets/images/olive.webp')}
              contentFit="cover"
              style={{ width: 166, height: 184, borderRadius: 83 }}
            />
            <Text style={s.subtitle}>All caught up</Text>
            <Text style={[s.body, { maxWidth: 285, textAlign: 'center' }]}>
              New bookings and messages from your Hero will appear here.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/(auth)/explore')}
              style={[s.pill, { marginTop: 8 }]}
            >
              <Text style={s.cta}>Explore Heroes</Text>
            </Pressable>
          </View>
        }
        data={list}
        style={{ marginBottom: 0 }}
        keyExtractor={keyExtractor}
        renderItem={({ item }: ListRenderItemInfo<any>) => (
          <FeedList params={item} hireAgain={() => hireAgain(item)} />
        )}
        ListFooterComponent={renderFooter}
        onEndReached={handleEndReached}
        onEndReachedThreshold={0.2}
        scrollEventThrottle={300}
        refreshing={refreshing}
        onRefresh={handleRefresh}
        initialNumToRender={10}
        maxToRenderPerBatch={10}
        windowSize={5}
        removeClippedSubviews={true}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 136 }}
      />
      <FloatingHire
        visible={show}
        onClose={closeHireAgain}
        initialService={service}
        initialPet={pet}
        initialDate={null}
        targetHero={contractee}
      />
    </View>
  );
};

export default Feed;
