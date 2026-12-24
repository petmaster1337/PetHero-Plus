import { ui, offerings } from '@/components/CareBrand';
import { ScrollView as Page } from 'react-native';
import { API_ROOT_URL } from '@/config';
import { altitudo, Colors, latitudo } from '@/constants/Constants';
import { useRouter, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, SafeAreaView } from 'react-native';
import { Data } from '@/constants/Services';
import { Checkbox } from 'react-native-paper';
import FontAwesome from '@expo/vector-icons/FontAwesome';

type listType = 'walk' | 'water' | 'food' | 'custom';

const HeroCustoms = () => {
  const { date, pet, service, size } = useLocalSearchParams();
  const router = useRouter();
  const [questions, setQuestions] = useState<any[] | null>(null);
  const [list, setList] = useState<listType[]>([]);
  const [checked, setChecked] = useState<'checked' | 'unchecked'>('unchecked');
  const [index, setIndex] = useState<number>(0);
  const [additional, setAdditional] = useState<string>('');
  const [display, setDisplay] = useState<boolean>(false);
  const [input, setInput] = useState<string>('');
  const [holder, setHolder] = useState<string>('');

  const messages = {
    water:
      'Please provide instructions like:\nThe water is near the entrance, please add some more...',
    food: 'Please provide instructions like:\nThe food disposer is the one near door...',
    walk: 'Please avoid running \n walking at street X \n The dog is not friendly with cats',
    custom: 'You can use this field to provide more details on your requests',
  };

  useEffect(() => {
    const index = service as keyof typeof Data;
    const ask = Data[index]?.custom?.askFor ?? null;

    if (!ask) {
      router.replace({
        pathname: '/hero/selecting',
        params: { pet, date, service, size, avoid: '[]' },
      });
    } else if (!questions) {
      setQuestions(ask);
    }
  }, [service]);

  useEffect(() => {
    if (questions) {
      const quest: listType[] = Object.entries(questions)
        .filter(([_, value]) => value)
        .map(([item]) => item as listType);
      setList(quest);
    }
  }, [questions]);

  useEffect(() => {
    if (list) {
      setHolder(messages[list[index]]);
    }
  }, [list]);

  const handleCheckValue = () => {
    setChecked(checked === 'checked' ? 'unchecked' : 'checked');
    setDisplay(checked === 'unchecked');
  };

  const handleNext = () => {
    const notes =
      (checked === 'checked' || list[index] === 'custom') && input.trim()
        ? [additional, list[index] + ' · ' + input.trim()].filter(Boolean).join('\n')
        : additional;
    if (index === list.length - 1)
      return router.replace({
        pathname: '/hero/selecting',
        params: { pet, date, service, size, additional: notes, avoid: '[]' },
      });
    setAdditional(notes);
    setIndex(index + 1);
    setHolder(messages[list[index + 1]]);
    setDisplay(list[index + 1] === 'custom');
    setInput('');
    setChecked('unchecked');
  };
  if (!list.length) return null;
  return (
    <Page style={ui.screen} contentContainerStyle={ui.page} automaticallyAdjustKeyboardInsets>
      <Text style={ui.label}>
        Care notes · {index + 1} of {list.length}
      </Text>
      <Text style={ui.title}>
        Their <Text style={ui.italic}>routine.</Text>
      </Text>
      {list[index] && list[index] !== 'custom' && (
        <View style={ui.between}>
          <Text style={ui.subtitle}>
            {
              { walk: 'Walking', food: 'Feeding', water: 'Fresh water', custom: 'Notes' }[
                list[index]
              ]
            }
          </Text>
          <Checkbox status={checked} onPress={handleCheckValue} />
        </View>
      )}
      {display && (
        <TextInput
          key={index}
          multiline
          numberOfLines={4}
          placeholder={holder}
          onChangeText={setInput}
          style={[ui.field, { minHeight: 125 }]}
        />
      )}
      <TouchableOpacity style={ui.pill} onPress={handleNext}>
        <Text style={ui.cta}>{index === list.length - 1 ? 'Choose a Hero' : 'Next'}</Text>
      </TouchableOpacity>
    </Page>
  );
};
export default HeroCustoms;
