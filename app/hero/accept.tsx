import { ui, offerings } from '@/components/CareBrand';
import { ScrollView as Page } from 'react-native';
import { bookedNights } from '@/constants/boarding';
import { API_ROOT_URL } from '@/config';
import { altitudo, Colors, latitudo } from '@/constants/Constants';
import { useRouter, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useAuth } from '@/providers/AuthProvider';
import { ScrollView, TextInput } from 'react-native-gesture-handler';
import { getUserByHeroId, getUserByUid } from '@/services/user.service';
import { getPetById } from '@/services/pet.service';
import { Data, PayType } from '@/constants/Services';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { useSharedValue, withTiming } from 'react-native-reanimated';
import { addAttention, removeAttention } from '@/services/attention.service';
import PetStamp from '@/components/PetStamp';

const HeroAccept = () => {
  const [petInfo, setPetInfo] = useState<any>();

  const [changePriceVisible, setChangePriceVisible] = useState<boolean>(false);
  const { contract, contractor, sendTime } = useLocalSearchParams();
  const { user, token, services, methods } = useAuth();
  const [justify, setJustify] = useState<string>('');

  const contractorObj = JSON.parse(`${contractor}`);
  const contractObj = JSON.parse(`${contract}`);
  const [price, setPrice] = useState<string>(String(Number(contractObj?.price)));
  const router = useRouter();

  useEffect(() => {
    const populatePet = async () => {
      const pet = await getPetById(`${contractObj?.pet?._id}`);
      setPetInfo(pet);
    };
    const populatePrice = async () => {
      setPrice(String(Number(contractObj.price)));
    };
    populatePet();
    populatePrice();
  }, []);

  const periodicity = () => {
    const service = contractObj?.service;
    const serv = service as keyof typeof Data;
    return Data[serv].payCycle;
  };

  const getSize = () => {
    const end = contractObj?.date.end;
    const start = contractObj?.date.start;
    const service = contractObj?.service;
    const ms = new Date(end).getTime() - new Date(start).getTime();
    const serv = service as keyof typeof Data;
    const answer =
      serv === 'hotel' ? bookedNights(start, end) : Math.floor(ms / Data[serv].billing);
    return answer;
  };

  const changePrice = async () => {
    setChangePriceVisible(false);
    setTimeout(async () => {
      await answerOffer(true, true);
    }, 200);
  };

  const togglePrice = () => {
    setChangePriceVisible(!changePriceVisible);
  };

  const answerOffer = async (accept: boolean, changedPrice: boolean = false) => {
    try {
      const newContract = { ...contractObj };
      for (const item in newContract) {
        if (
          typeof newContract[item] === 'string' &&
          (newContract[item].startsWith('{') || newContract[item].startsWith('['))
        ) {
          newContract[item] = JSON.parse(newContract[item]);
          for (const sub in newContract[item]) {
            if (
              typeof newContract[item][sub] === 'string' &&
              (newContract[item][sub].startsWith('{') || newContract[item][sub].startsWith('['))
            )
              newContract[item][sub] = JSON.parse(newContract[item][sub]);
          }
        }
      }

      newContract.status = accept ? 'accepted' : 'rejected';
      if (accept && !changedPrice) {
        const data = {
          service: JSON.stringify(newContract),
          hero: JSON.stringify(user),
          pet: JSON.stringify(petInfo),
          contractor: JSON.stringify(contractorObj),
          confirm: 'false',
          justify: '',
        };
        await addAttention(token, contractorObj._id, 'request', '/user/openBill', data);
        ///

        ///
        await methods.sendContractRequest(contractorObj._id, JSON.stringify(data));
        await methods.sendReminder(contractorObj?._id, { contract: data, subject: 'reminder' });
      } else if (accept && changedPrice) {
        const requested = Number(price.trim());
        if (
          !Number.isFinite(requested) ||
          requested < 0.5 ||
          requested > 870000 ||
          Math.abs(requested * 100 - Math.round(requested * 100)) > 1e-6
        ) {
          Alert.alert('Check your rate', 'Enter a valid USD amount with up to two decimal places.');
          return;
        }
        newContract.price = requested;
        const data = {
          service: JSON.stringify(newContract),
          hero: JSON.stringify(user),
          pet: JSON.stringify(petInfo),
          contractor: JSON.stringify(contractorObj),
          confirm: 'true',
          justify: justify,
        };
        await addAttention(token, newContract?.contractor._id, 'request', '/user/accepts', {
          contract: JSON.stringify(newContract),
          contractee: JSON.stringify(user),
          pet: JSON.stringify(petInfo),
          justify,
        });

        await methods.sendContractRequest(newContract?.contractor?._id, JSON.stringify(data));
        await methods.sendReminder(newContract?.contractor?._id, {
          contract: data,
          subject: 'reminder',
        });
      } else {
        const data = {
          date: String(newContract?.date.start),
          service: String(newContract?.service),
          pet: JSON.stringify(petInfo),
          size: getSize(),
          additional: String(newContract?.description),
          avoid: JSON.stringify([newContract?.contractee._id]),
        };
        if (newContract?.contractee?.user?._id) {
          await removeAttention(
            token,
            String(newContract?.contractee.user._id),
            String(newContract?.uid),
          );
        } else {
          const heroUser = await getUserByHeroId(newContract.contractee._id);
          await removeAttention(token, String(heroUser._id), String(newContract?.uid));
        }
        await methods.sendContractRequest(newContract?.contractor?._id, JSON.stringify(data));
        await methods.sendReminder(newContract?.contractor?._id, {
          contract: data,
          subject: 'reminder',
        });
      }

      if (user?._id) {
        await removeAttention(token, user._id, newContract?.uid);
      }

      // TEST REAL NOTIFICATIONS
      if (contractorObj.notification)
        await methods.sendPushNotification(
          contractorObj.notification,
          'Pet Hero',
          accept ? 'Service Accepted' : 'Service Rejected',
        );
      if (user?.notification)
        await methods.sendPushNotification(
          user?.notification,
          'Pet Hero',
          accept ? 'Service Accepted' : 'Service Rejected',
        );
      router.replace(`/message?message=Successfully Filed!\n Waiting confirmation`);
    } catch (e) {
      console.log('error', e);
      router.replace(`/message?message=ERROR! Please try again later`);
    }
  };

  return (
    <Page
      style={ui.screen}
      contentContainerStyle={ui.page}
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
    >
      <Text style={ui.label}>
        {offerings[contractObj.service as keyof typeof offerings]} · {getSize()} {periodicity()}
        {getSize() === 1 ? '' : 's'}
      </Text>
      <Text style={ui.title}>
        Care for <Text style={ui.italic}>{petInfo?.name || 'a pet'}?</Text>
      </Text>
      {petInfo && (
        <View style={{ alignItems: 'center' }}>
          <PetStamp pet={petInfo} />
        </View>
      )}
      <View style={ui.card}>
        <Text style={ui.label}>Your payout</Text>
        <Text style={ui.subtitle}>${Number(contractObj.price).toFixed(2)}</Text>
        <Text style={ui.body}>
          {new Date(contractObj.date.start).toLocaleString()} –{' '}
          {new Date(contractObj.date.end).toLocaleString()}
        </Text>
        {!!contractObj.description && <Text style={ui.body}>{contractObj.description}</Text>}
      </View>
      <TouchableOpacity style={ui.center} onPress={togglePrice}>
        <Text style={ui.link}>
          {changePriceVisible ? 'Keep original rate' : 'Propose a new price'}
        </Text>
      </TouchableOpacity>
      {changePriceVisible ? (
        <>
          <TextInput
            style={ui.field}
            placeholder="Reason for the change"
            value={justify}
            onChangeText={setJustify}
            multiline
            maxLength={150}
          />
          <TextInput
            style={ui.field}
            placeholder="New price in USD"
            keyboardType="decimal-pad"
            value={price}
            onChangeText={(v) => {
              if (/^\d{0,3}([.,]\d{0,2})?$/.test(v)) setPrice(v.replace(',', '.'));
            }}
          />
          <TouchableOpacity style={ui.pill} onPress={changePrice}>
            <Text style={ui.cta}>Send proposal</Text>
          </TouchableOpacity>
        </>
      ) : (
        <>
          <TouchableOpacity style={ui.pill} onPress={() => answerOffer(true, false)}>
            <Text style={ui.cta}>Accept request</Text>
          </TouchableOpacity>
          <TouchableOpacity style={ui.center} onPress={() => answerOffer(false, false)}>
            <Text style={ui.link}>Decline</Text>
          </TouchableOpacity>
        </>
      )}
    </Page>
  );
};
export default HeroAccept;
