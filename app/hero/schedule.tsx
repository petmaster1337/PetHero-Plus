import {Portrait,AboutHero} from '@/components/ProfilePortrait';
import {boardingAvailability} from '@/services/directory';
import {dayKey,validStay} from '@/constants/boarding';
import {Alert} from 'react-native';
import { BookingReceipt } from '@/components/BookingReceipt';
import { ui } from '@/components/CareBrand';
import { API_ROOT_URL } from '@/config';
import { altitudo, Colors, latitudo } from '@/constants/Constants';
import { useRouter, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ScrollView, View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Image } from 'expo-image';
import { useAuth } from '@/providers/AuthProvider'
import { TextInput } from 'react-native-gesture-handler'
import { getUserByUid } from '@/services/user.service';
import { addAttention } from '@/services/attention.service';
import { Data } from '@/constants/Services';
import UserStamp from '@/components/UserStamp';
import PetStamp from '@/components/PetStamp';

const HeroSchedule = () => {
    let { item, petType, serviceSelected, petInfo, date, size } = useLocalSearchParams()
    const [ description, setDescription ] = useState<string>(``);
    const { priceTypes, user, token, services, methods } = useAuth();
    const pet = JSON.parse(`${petInfo}`);
    const router = useRouter();


    const species = petType === 'dog' || petType === 'cat' ? petType + 's' : String(petType);

    const serv = `${serviceSelected}`.trim() as keyof typeof Data;
    let periodicity = () => {
        return Data[serv].payCycle;
    }

    const calcTime = (value: number) => {
        return Data[serv].billing * value;
    }

    const serviceDate = new Date(parseInt(`${date}`));
    const endServiceDate = new Date(serviceDate);
    if(serv==="hotel")endServiceDate.setDate(serviceDate.getDate()+Number(size));
    else endServiceDate.setTime(endServiceDate.getTime() + calcTime(parseInt(`${size}`)));
    
    const hero = item ? JSON.parse(`${item}`) : {}

    const [sending,setSending]=useState(false);
    const profile={id:hero?._id,name:hero?.name||hero?.user?.name||'Hero',image:hero?.user?.image?.startsWith('https://')?hero.user.image:undefined,city:hero?.user?.city,state:hero?.user?.state,rates:{},about:hero?.about||hero?.description,interests:hero?.interests,routine:hero?.routine};
    const rate = Number(hero?.price?.[0]?.[species]?.[serv]);
    const units = Number(size);
    const quote = Math.round(rate * 100) * units / 100;
    if (!Number.isSafeInteger(units) || units < 1 || !Number.isFinite(quote) || quote < 0.50 || quote > 870000)
        return <Text>Choose a valid service and duration.</Text>;


    const generateUid = () => {
        const time = Number(new Date().getTime());
        return `C0${(Math.floor((Math.random() * Math.pow(32, 6)) + (Math.random() * Math.pow(32, 6) + time))).toString(32)}`;
    };

    const goBack = async () => {
        if(router.canGoBack()){router.back();return;}
        router.replace(`/hero/selecting?date=${encodeURIComponent(String(date))}&pet=${encodeURIComponent(String(petInfo).trim())}&service=${encodeURIComponent(String(serviceSelected).trim())}&size=${encodeURIComponent(String(size).trim())}&avoid=%5B%5D`
        );       
    };

    const sendRequest = async () => {
        if(sending)return;
        setSending(true);
        if(serv==='hotel'){
          try{
            const blocked=await boardingAvailability(hero._id,species==='cats'?'cats':'dogs');
            if(!validStay({start:dayKey(serviceDate),end:dayKey(endServiceDate)},blocked))throw new Error();
          }catch{setSending(false);Alert.alert('Check your dates','These nights could not be confirmed. No request was sent.');return}
        }
        try {
            const data = {
                uid: generateUid(),
                service: String(serviceSelected).trim(),
                contractor: user,
                pet: pet,
                contractee: hero,
                date: {
                    start: serviceDate,
                    end: endServiceDate,
                },
                contractedAt: new Date(),
                description,
                price: quote
            }
            const heroUser = await getUserByUid(hero?.uid);
            await addAttention(token, heroUser?._id, 'request', 'hero/accept', {
                contract: JSON.stringify(data),
                contractor: JSON.stringify(user),
                sendTime: String(new Date().getTime())
               });
               await methods.sendContractRequest(heroUser?._id, JSON.stringify(data));
               await methods.sendReminder(heroUser?._id, {contract: data, subject: 'reminder'});
            if (heroUser?.notification)
                await methods.sendPushNotification(heroUser?.notification, 'Pet Hero', 'Confirm service');
            methods.setChoice(null);
            router.replace(`/message?message=Successfully Filed!\n Waiting hero confirmation`);
        } catch (e) {
            setSending(false)
            router.replace(`/message?message=ERROR! Please try again later`);
        }
    }

    return (
        <ScrollView style={ui.screen} contentContainerStyle={{ paddingVertical: 40, gap: 15 }}>
            <View style={{marginHorizontal:22,gap:16}}>
              <Text style={ui.title}>Review your booking</Text>
              <View style={ui.row}><Portrait hero={profile} size={72}/><View style={{flex:1}}><Text style={ui.subtitle}>{profile.name}</Text><Text style={ui.body}>{profile.city}</Text></View></View>
              <AboutHero hero={profile}/>
              <View style={ui.card}>
                <Text style={ui.label}>{serv==='hotel'?'Boarding':serv} · {pet?.name}</Text>
                <Text style={ui.subtitle}>{units} {periodicity()}{units>1?'s':''}</Text>
                <Text style={ui.body}>{serviceDate.toLocaleString()} – {endServiceDate.toLocaleString()}</Text>
              </View>
            </View>
            <View style={{marginHorizontal: 22}}><BookingReceipt price={quote} estimate /></View>
            <Text style={{marginLeft: latitudo(5), marginBottom: 0, fontWeight: 'bold', color:'#888'}}>Extra Instructions:</Text>
            <TextInput
                numberOfLines={3}
                value={description}
                onChangeText={(value: string) => {setDescription(value)}}
                placeholder='Supporting instructions'
                style={styles.textInput}
            >
            </TextInput>

        <View style={{flexDirection: 'row'}}>
        <TouchableOpacity 
        onPress={goBack}
        style={{width: latitudo(40), height: altitudo(5), backgroundColor: '#151513', borderRadius: 26, margin: 'auto', marginTop: 10}}
        >
            <Text style={{fontFamily: 'mon-b', fontSize: latitudo(5), height: '100%', fontWeight: 'bold', color: 'white', textAlign: 'center', verticalAlign:'middle'}}>Cancel</Text>
        </TouchableOpacity>

        <TouchableOpacity 
        disabled={sending} onPress={sendRequest}
        style={{width: latitudo(40), height: altitudo(5), backgroundColor: '#151513', borderRadius: 26, margin: 'auto', marginTop: 10}}
        >
            <Text style={{fontFamily: 'mon-b', fontSize: latitudo(5), height: '100%', fontWeight: 'bold', color: 'white', textAlign: 'center', verticalAlign:'middle'}}>{sending?'Checking…':'Confirm'}</Text>
        </TouchableOpacity>

        </View>
        </ScrollView>
    )
}

const styles = StyleSheet.create({
    img: {
        aspectRatio: 1,
        width: altitudo(20),
        borderRadius: altitudo(20) / 2,
        borderWidth: latitudo(2),
        borderColor: Colors.primary,
        elevation: 10,
    },
    textDefault: {
        fontFamily: 'mon-b', 
        textAlign: 'center', 
        marginBottom: 0,
    },
    textInput: {
        borderWidth: 1, 
        height: altitudo(10), 
        width: latitudo(90), 
        margin: 'auto', 
        marginTop: 0, 
        marginBottom: 0,
        borderRadius: 10, 
        borderColor: '#DDD',
        textAlign: 'center',
        verticalAlign: 'top'
    }
})

export default HeroSchedule