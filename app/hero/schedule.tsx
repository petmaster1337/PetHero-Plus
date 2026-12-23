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
    endServiceDate.setTime(endServiceDate.getTime() + calcTime(parseInt(`${size}`)));
    
    const hero = item ? JSON.parse(`${item}`) : {}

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
        router.replace(`/hero/selecting?date=${encodeURIComponent(String(date))}&pet=${encodeURIComponent(String(petInfo).trim())}&service=${encodeURIComponent(String(serviceSelected).trim())}&size=${encodeURIComponent(String(size).trim())}&avoid=%5B%5D`
        );       
    };

    const sendRequest = async () => {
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
            console.log('error', e)
            router.replace(`/message?message=ERROR! Please try again later`);
        }
    }

    return (
        <ScrollView style={ui.screen} contentContainerStyle={{ paddingVertical: 40, gap: 15 }}>
            <Text style={[styles.textDefault, { fontSize: altitudo(6), color: Colors.g1 }]}>
                Scheduling
            </Text>
            <Text style={[styles.textDefault,{ fontSize: altitudo(4), color: Colors.g3 }]}>
                {species.slice(0,-1)} {`${serviceSelected}`.trim()}
            </Text>
            <Text style={[styles.textDefault,{ fontSize: altitudo(2), color: Colors.g3 }]}>
            {size}{Number(size) === 1 ? ` ${periodicity()}`: ` ${periodicity()}s`}
            </Text>
            <Text style={[styles.textDefault,{ fontSize: altitudo(2), color: Colors.g3 }]}>
                {hero?.name} and {pet?.name}
            </Text>
            <View style={{ flexDirection: 'row', width: '100%' }}>
            <View style={{margin: 'auto'}}>
                <UserStamp user={hero?.user} superUser={hero?.super}/>
            </View>
            <View style={{margin: 'auto'}}>
                <PetStamp pet={pet} />                            
            </View>
            </View>
            <Text style={{ fontFamily: 'mon-b', textAlign: 'center', fontSize: altitudo(2), color: Colors.g3 }}>
                {`In ${serviceDate.toLocaleString()}`}
            </Text>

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
        onPress={sendRequest}
        style={{width: latitudo(40), height: altitudo(5), backgroundColor: '#151513', borderRadius: 26, margin: 'auto', marginTop: 10}}
        >
            <Text style={{fontFamily: 'mon-b', fontSize: latitudo(5), height: '100%', fontWeight: 'bold', color: 'white', textAlign: 'center', verticalAlign:'middle'}}>Confirm</Text>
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