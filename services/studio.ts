import { API_ROOT_URL } from '@/config';
import { Line, total, validCheckout, mode } from '@/constants/studio';
export type Receipt = {
  id: string;
  status: 'paid' | 'open' | 'expired';
  total: number;
  summary: string;
  url?: string;
};
export async function studio(path: string, token: string, body?: object) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  try {
    const r = await fetch(API_ROOT_URL + 'studio/' + path, {
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      signal: controller.signal,
      ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}),
    });
    if (!r.ok) throw Error('Checkout unavailable');
    return await r.json();
  } finally {
    clearTimeout(timeout);
  }
}
export async function checkout(token: string, id: string, items: Line[]) {
  const r: Receipt = await studio('orders', token, {
    id,
    items,
    mode,
    photoConsent: true,
    expected: total(items),
  });
  if (
    r.id !== id ||
    r.total !== total(items) ||
    r.status !== 'open' ||
    !r.url ||
    !validCheckout(r.url)
  )
    throw Error('Review order');
  return r.url;
}
