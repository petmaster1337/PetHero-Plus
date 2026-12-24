import { ui, offerings } from '@/components/CareBrand';
import { Alert } from 'react-native';
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { useAuth } from '@/providers/AuthProvider';
import { getProductById, getReceiverById, getPayerById } from '@/services/product.service';
import { useRouter } from 'expo-router';
import { Colors } from '@/constants/Constants';
import { getContractById } from '@/services/event.service';
import { getHeroById } from '@/services/hero.service';
import { getPetById } from '@/services/pet.service';

const ServiceHistory = () => {
  const [groupedPayments, setGroupedPayments] = useState<{ [key: string]: any[] }>({});
  const [loading, setLoading] = useState(true);
  const [map, setMap] = useState(new Map());
  const { user, token } = useAuth();
  const [error, failed] = useState(false);
  const router = useRouter();
  const contractMap = new Map();
  let temporary: any;
  useEffect(() => {
    fetchHistory().catch(() => {
      setLoading(false);
      failed(true);
    });
  }, []);

  const fetchHistory = async () => {
    if (user) {
      const buyer = await getPayerById(String(user._id), token);
      const seller = await getReceiverById(String(user._id), token);
      const all = buyer
        .map((item: any) => ({
          ...item,
          price: item.totalCents == null ? item.price : item.totalCents / 100,
        }))
        .concat(
          seller.map((item: any) => ({
            ...item,
            price: item.transferCents == null ? item.price : item.transferCents / 100,
          })),
        );
      const grouped = await groupPaymentsByMonth(all);
      setGroupedPayments(grouped);
      setLoading(false);
    }
  };

  const groupPaymentsByMonth = async (payments: any[]) => {
    const grouped: { [key: string]: any[] } = {};
    for (const payment of payments) {
      if (payment.products?.length) continue;
      const date = new Date(payment.createdAt);
      if (!payment.contract) continue;
      if (payment.contract?.length > 2) {
        temporary = await getContractById(payment.contract);
        if (temporary) {
          contractMap.set(payment.contract, temporary);
        }
        temporary = null;
      }
      if (!payment.products?.length && !contractMap.get(payment.contract)?.date?.start) continue;
      const monthYear = date.toLocaleString('default', { month: 'long', year: 'numeric' });
      if (!grouped[monthYear]) grouped[monthYear] = [];
      grouped[monthYear].push(payment);
    }
    setMap(contractMap);
    return grouped;
  };

  const getContractData = (item: string) => {
    const data = map.get(item);
    return data;
  };

  const seeDetails = async (contractId: string) => {
    const contract = map.get(contractId);
    const hero = await getHeroById(contract.contractee);
    const pet = await getPetById(contract.pet);

    router.push({
      pathname: '/user/serviceDetails',
      params: {
        contract: JSON.stringify(contract),
        hero: JSON.stringify(hero),
        pet: JSON.stringify(pet),
      },
    });
  };

  if (loading) {
    return <ActivityIndicator size="large" color="#666" />;
  }

  return (
    <ScrollView style={ui.screen} contentContainerStyle={ui.page}>
      {!Object.keys(groupedPayments).length && (
        <Text style={ui.body}>
          {error
            ? 'Couldn’t load bookings. Try again later.'
            : 'Completed services will appear here.'}
        </Text>
      )}
      {Object.entries(groupedPayments).map(([month, payments]) => (
        <View key={month} style={{ gap: 14 }}>
          <Text style={ui.label}>{month}</Text>
          {payments.map((item) => {
            const contract = getContractData(item.contract);
            return (
              <TouchableOpacity
                key={item._id}
                style={ui.card}
                onPress={() =>
                  seeDetails(item.contract).catch(() => Alert.alert('Couldn’t load details'))
                }
              >
                <View style={ui.between}>
                  <Text style={ui.subtitle}>
                    {offerings[contract.service as keyof typeof offerings] || contract.service}
                  </Text>
                  <Text style={ui.link}>${Number(item.price).toFixed(2)}</Text>
                </View>
                <Text style={ui.body}>{new Date(contract.date.start).toLocaleString()}</Text>
                <Text style={ui.link}>View details →</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      ))}
    </ScrollView>
  );
};
export default ServiceHistory;
