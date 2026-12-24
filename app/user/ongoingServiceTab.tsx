import React from 'react';
import { Pressable, View, Text } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { ui as s, offerings } from '@/components/CareBrand';
import { useAuth } from '@/providers/AuthProvider';
import { Avatar } from '@/components/HomePets';
import PetStamp from '@/components/PetStamp';
import UserStamp from '@/components/UserStamp';
export default function Booking({ item, index, selectedIndex, setSelectedIndex }: any) {
  const router = useRouter();
  const { user } = useAuth();
  if (!item?.contract) return <Redirect href="/user/ongoingService" />;
  const { contract, pet, contractor, contractee } = item;
  const owner = user?._id === contractor?._id;
  const person = owner ? contractee?.user : contractor;
  const open = index === selectedIndex;
  return (
    <View style={s.card}>
      <Pressable
        accessibilityState={{ expanded: open }}
        style={s.row}
        onPress={() => setSelectedIndex(open ? -1 : index)}
      >
        <Avatar pet name={pet?.name} uri={pet?.image} size={50} />
        <View style={{ flex: 1 }}>
          <Text style={s.label}>{offerings[contract.service as keyof typeof offerings]}</Text>
          <Text style={s.subtitle}>{pet?.name}</Text>
          <Text style={s.body}>{new Date(contract.date.start).toLocaleString()}</Text>
        </View>
        <Text style={s.link}>{open ? '−' : '+'}</Text>
      </Pressable>
      {open && (
        <>
          <Text style={s.body}>Until {new Date(contract.date.end).toLocaleString()}</Text>
          <Text style={s.body}>
            {person?.name} · {person?.city}
          </Text>
          {!!contract.description && <Text style={s.body}>{contract.description}</Text>}
          <View style={[s.row, { justifyContent: 'center', flexWrap: 'wrap' }]}>
            {pet && <PetStamp pet={pet} />}
            {person && <UserStamp user={person} superUser={owner && contractee?.super} />}
          </View>
          <Pressable
            style={s.pill}
            onPress={() =>
              router.push({
                pathname: '/user/serviceDetails',
                params: {
                  contract: JSON.stringify(contract),
                  hero: JSON.stringify(contractee),
                  pet: JSON.stringify(pet),
                },
              })
            }
          >
            <Text style={s.cta}>View details</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}
