import AsyncStorage from '@react-native-async-storage/async-storage';
import { useState, useEffect } from 'react';
import { API_ROOT_URL } from '@/config';

import { getUserPets } from '@/services/pet.service';

export const useSession = () => {
  const [session, setSession] = useState({ user: {}, data: { pets: [] as unknown[], messages: { sender: [], receiver: [] }, services: { contractor: [], contractee: [] } } });
  const [token, setToken] = useState('');
  const [user, setUser] = useState<any>(null);
  const [pets, setPets] = useState<any[]>([]);

  const [restoring, setRestoring] = useState(true);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const restore = async () => {
      try {
        const storedToken = await AsyncStorage.getItem('token');
        if (!storedToken) return;
        const checked=await fetch(API_ROOT_URL+'auth/me',{signal:controller.signal, headers:{Authorization:'Bearer '+storedToken}});
        if(!checked.ok){
          if(checked.status===401)await AsyncStorage.multiRemove(['user','token','pets']);
          return;
        }
        const {password:ignored,token:oldToken,...account}=await checked.json();
        if (!active || !account?._id) return;
        const stored = await AsyncStorage.getItem('pets');
        const list = stored ? JSON.parse(stored) : await getUserPets(account);
        if (!active) return;
        const restoredPets = Array.isArray(list) ? list : [];
        setSession(previous => ({
          ...previous, user: account, data: { ...previous.data, pets: restoredPets },
        }));
        setUser(account);
        setPets(restoredPets);
        setToken(storedToken);
      } catch {
        console.warn('Unable to restore session');
      } finally {
        clearTimeout(timer);
        if (active) setRestoring(false);
      }
    };
    restore();
    return () => { active = false; clearTimeout(timer); controller.abort(); };
  }, []);

  // Keep confirmed pet edits, new photos and removals across launches.
  useEffect(() => {
    if (restoring || !token || !user?.uid || pets.some(pet => pet.owner !== user.uid)) return;
    AsyncStorage.setItem('pets', JSON.stringify(pets)).catch(() => {
      console.warn('Could not cache pet profiles');
    });
  }, [pets, restoring, token, user?.uid]);

  const updateSession = (userData: any) => {
    setSession(prev => ({ ...prev, user: userData }));
    AsyncStorage.setItem('user', JSON.stringify(userData));
  };

  return { restoring, session, token, setToken, user, setUser, pets, setPets, updateSession };
};
