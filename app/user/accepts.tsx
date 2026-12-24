import { ui, offerings } from '@/components/CareBrand';
import { ScrollView as Page } from 'react-native';
import { BookingReceipt } from '@/components/BookingReceipt';
import { bookedNights } from '@/constants/boarding';
import { altitudo, Colors, latitudo } from '@/constants/Constants';
import { Data, DataPropsIndex } from '@/constants/Services';
import { useRouter, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useAuth } from '@/providers/AuthProvider';
import { SafeAreaView } from 'react-native-safe-area-context';
import { addAttention, removeAttention } from '@/services/attention.service';
import PetStamp from '@/components/PetStamp';
import UserStamp from '@/components/UserStamp';
import { getUserByHeroId } from '@/services/user.service';

const UserAccept = () => {
  const { contract, contractee, justify, pet } = useLocalSearchParams();
  const { user, token, methods } = useAuth();
  const router = useRouter();

  const heroObj = JSON.parse(`${contractee}`);
  const contractObj = JSON.parse(`${contract}`);
  const petObj = JSON.parse(`${pet}`);
  const [petInfo, setPetInfo] = useState<any>();
  const [heroInfo, setHeroInfo] = useState<any>();
  const [contractInfo, setContractInfo] = useState<any>();

  useEffect(() => {
    const populate = async () => {
      setContractInfo(contractObj);
      setPetInfo(petObj);
      setHeroInfo(await getUserByHeroId(contractObj.contractee._id));
    };
    populate();
  }, []);

  const answerOffer = async (accept: boolean) => {
    try {
      const newContract = { ...contractObj };
      newContract.status = accept ? 'accepted' : 'rejected';
      if (accept) {
        const data = {
          service: JSON.stringify(newContract),
          hero: JSON.stringify(heroInfo),
          pet: JSON.stringify(petInfo),
          contractor: JSON.stringify(newContract.contractor),
          confirm: 'false',
          justify: '',
        };

        await addAttention(token, newContract.contractor._id, 'request', '/user/openBill', data);
        router.push({
          pathname: '/user/openBill',
          params: {
            service: JSON.stringify(newContract),
            hero: JSON.stringify(user),
            pet: JSON.stringify(pet),
            contractor: JSON.stringify(newContract.contractor),
            confirm: 'false',
            justify: '',
          },
        });
      } else {
        router.push({
          pathname: '/hero/selecting',
          params: {
            date: String(new Date(contractObj.date.start).getTime()),
            pet: JSON.stringify(petObj),
            service: String(contractObj.service),
            size: encodeURIComponent(String(calculateSize())),
            avoid: JSON.stringify([heroObj._id]),
          },
        });
        if (newContract?.contractor?._id) {
          await removeAttention(token, newContract?.contractor._id, newContract?.uid);
        }
      }
    } catch (e) {
      console.log('error', e);
      router.replace(`/message?message='ERROR! Please try again later'`);
    }
  };

  const calculateSize = () => {
    const time =
      new Date(contractObj.date.end).getTime() - new Date(contractObj.date.start).getTime();
    const index: DataPropsIndex = contractObj.service;
    let param = Data[index].billing;
    return index === 'hotel'
      ? bookedNights(contractObj.date.start, contractObj.date.end)
      : Math.floor(time / param);
  };

  return (
    <Page style={ui.screen} contentContainerStyle={ui.page}>
      <Text style={ui.label}>{offerings[contractObj.service as keyof typeof offerings]}</Text>
      <Text style={ui.subtitle}>
        {heroInfo?.name || 'Your Hero'} proposed a new rate for {petInfo?.name || 'your pet'}.
      </Text>
      <Text style={ui.body}>
        {new Date(contractObj.date.start).toLocaleString()} –{' '}
        {new Date(contractObj.date.end).toLocaleString()}
      </Text>
      {!!justify && <Text style={ui.body}>{justify}</Text>}
      <BookingReceipt price={Number(contractObj.price)} estimate />
      <TouchableOpacity style={ui.pill} onPress={() => answerOffer(true)}>
        <Text style={ui.cta}>Review payment</Text>
      </TouchableOpacity>
      <TouchableOpacity style={ui.center} onPress={() => answerOffer(false)}>
        <Text style={ui.link}>Decline proposal</Text>
      </TouchableOpacity>
    </Page>
  );
};
export default UserAccept;
