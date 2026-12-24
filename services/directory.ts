import { API_ROOT_URL } from '@/config';
import type { DataPropsIndex as Service } from '@/constants/Services';

export type Species = 'dogs' | 'cats';
export type Choice = {
  id: string;
  name: string;
  pet: Species;
  service: Service;
  rate: number;
  stay?: import('@/constants/boarding').Stay;
};
export type Card = Pick<Choice, 'id' | 'name'> & {
  city: string;
  state: string;
  image?: string;
  about?: string;
  routine?: string;
  interests?: string;
  distanceBand?: string;
  rates: Partial<Record<Service, number>>;
};
export type Search = {
  id?: string;
  city?: string;
  lat?: number;
  lng?: number;
  pet: Species;
  service?: Service;
  page: number;
};
export type Results = { heroes: Card[]; hasMore: boolean };

async function post(path: string, body: object, token?: string, signal?: AbortSignal) {
  const response = await fetch(API_ROOT_URL + 'heroes/' + path, {
    method: 'POST',
    signal,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error('Directory unavailable');
  return response.json();
}
export async function discover(params: Search, signal: AbortSignal): Promise<Results> {
  const result = await post('discover', params, undefined, signal);
  if (
    !Array.isArray(result?.heroes) ||
    !result.heroes.every((entry: Card) => entry?.id && entry.name && entry.rates)
  )
    throw new Error('Invalid directory');
  return result;
}
export async function bookingProfile(choice: Choice, token: string) {
  if (!token) throw new Error('Sign in to book');
  const { id, pet, service, stay } = choice;
  const hero = await post('booking-profile', { id, pet, service, stay }, token);
  if (hero?._id !== id || !hero.user?._id || !(hero.price?.[0]?.[pet]?.[service] > 0))
    throw new Error('Unavailable');
  return hero;
}

export async function boardingAvailability(
  id: string,
  pet: Species,
  signal?: AbortSignal,
): Promise<string[]> {
  if (!/^[0-9a-f]{24}$/i.test(id)) throw new Error('Invalid profile');
  const result = await post('boarding-calendar', { id, pet }, undefined, signal);
  if (
    !Array.isArray(result?.blocked) ||
    result.blocked.some((v: unknown) => typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v))
  )
    throw new Error('Invalid availability');
  return result.blocked;
}
