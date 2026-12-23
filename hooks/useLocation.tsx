import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import * as Location from 'expo-location';

export const useLocation = () => {
  const [location, setLocation] = useState<{ latitude: number; longitude: number }>();
  useEffect(() => {
    let disposed = false;
    let subscription: Location.LocationSubscription | undefined;
    const watch = async () => {
      if (AppState.currentState !== 'active') return;
      const permission = await Location.getForegroundPermissionsAsync();
      if (disposed || !permission.granted || AppState.currentState !== 'active') return;
      const result = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, timeInterval: 10000, distanceInterval: 10 },
        ({ coords }) => {
          if (!disposed && AppState.currentState === 'active') {
            setLocation({ latitude: coords.latitude, longitude: coords.longitude });
          }
        }
      );
      if (disposed) result.remove();
      else subscription = result;
    };
    watch().catch(() => console.warn('Service location unavailable'));
    return () => {
      disposed = true;
      subscription?.remove();
    };
  }, []);
  return location;
};
