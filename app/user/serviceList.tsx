import { Ionicons } from '@expo/vector-icons';
import { ui, palette } from '@/components/CareBrand';
import React, { useEffect, useState } from 'react';
import { View, Text } from 'react-native';
import { useAuth } from '@/providers/AuthProvider';

import FeedList from '@/components/FeedList';
import { ScrollView } from 'react-native-gesture-handler';

const ServiceList: React.FC = () => {
  const { services } = useAuth();
  const [list, setList] = useState<any[]>([]);

  useEffect(() => {
    const listing = new Map();
    let add = 0;

    for (const item of services?.contractee || []) {
      if (isNearStart(item)) {
        listing.set(item._id, {
          ...item,
          iam: 'contractee',
          date: item.contract?.date?.start,
          key: Math.floor(listing.size + add).toString(32),
          subtype: 'service',
        });
        add++;
      }
    }
    for (const item of services?.contractor || []) {
      if (isNearStart(item)) {
        listing.set(item._id, {
          ...item,
          iam: 'contractor',
          date: item.contract?.date?.start,
          key: Math.floor(listing.size + add).toString(32),
          subtype: 'service',
        });
        add++;
      }
    }

    const ordered = [...listing.values()].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
    );
    setList(ordered);
  }, [services.contractee, services.contractor]);

  function isNearStart(params: any) {
    const week = 7 * 24 * 60 * 60 * 1000;
    return new Date(params.contract?.date?.start).getTime() <= Date.now() + week;
  }

  return (
    <View style={{ width: '100%', minHeight: 65, maxHeight: 330 }}>
      <ScrollView nestedScrollEnabled={true} style={[{ marginTop: 2, width: '100%' }]}>
        {list.length === 0 ? (
          <View style={[ui.card, ui.row, { padding: 16, borderRadius: 20 }]}>
            <Ionicons name="calendar-outline" size={26} color={palette.accent} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ fontSize: 16, fontWeight: '600', color: palette.ink }}>
                No recent bookings
              </Text>
              <Text style={{ color: palette.muted, lineHeight: 19 }}>
                Upcoming bookings appear here a week before they start.
              </Text>
            </View>
          </View>
        ) : (
          list.map((item) => <FeedList params={item} hireAgain={false} key={item.key} />)
        )}
      </ScrollView>
    </View>
  );
};

export default ServiceList;
