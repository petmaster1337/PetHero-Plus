import { allowed, type Stage } from './studioTrial';
import * as files from 'expo-file-system/legacy';
import * as secure from 'expo-secure-store';
import { getRandomBytes, randomUUID } from 'expo-crypto';
import { gcm } from '@noble/ciphers/aes';
import { fromByteArray, toByteArray } from 'base64-js';
import type { Line } from '@/constants/studio';
export type Bag = { stage?: Stage; id: string; expires: number; lines: Line[]; imports: string[] };
export const fresh = (lines: Line[] = [], imports: string[] = []): Bag => ({
  id: randomUUID(),
  expires: Date.now() + 72 * 3600000,
  lines,
  imports,
});
const path = (scope: string) => {
  if (!files.documentDirectory || !/^[a-zA-Z0-9_-]{1,100}$/.test(scope))
    throw Error('No private file directory');
  const slot = 'studio.v2.' + scope;
  return { slot, base: files.documentDirectory + slot + '.' };
};
let queue = Promise.resolve();
function serial<T>(f: () => Promise<T>) {
  const next = queue.then(f);
  queue = next.then(
    () => {},
    () => {},
  );
  return next;
}
type Pointer = { key: string; file: string };
async function pointer(slot: string): Promise<Pointer | null> {
  const raw = await secure.getItemAsync(slot);
  return raw ? JSON.parse(raw) : null;
}
async function erase(scope: string) {
  const { slot, base } = path(scope),
    prev = await pointer(slot);
  await secure.deleteItemAsync(slot);
  if (prev) await files.deleteAsync(base + prev.file, { idempotent: true });
}
async function read(scope: string): Promise<Bag> {
  const { slot, base } = path(scope),
    p = await pointer(slot);
  if (!p) return fresh();
  if (!(await files.getInfoAsync(base + p.file)).exists) {
    // A key may survive iOS uninstall while the corresponding private file does not.
    await secure.deleteItemAsync(slot);
    return fresh();
  }
  const data = toByteArray(await files.readAsStringAsync(base + p.file));
  const text = new TextDecoder().decode(
    gcm(toByteArray(p.key), data.slice(0, 12)).decrypt(data.slice(12)),
  );
  const bag = JSON.parse(text) as Bag;
  if (bag.expires <= Date.now()) {
    await erase(scope);
    return fresh();
  }
  return bag;
}
async function write(scope: string, bag: Bag) {
  if (!bag.lines.length) return erase(scope);
  const { slot, base } = path(scope),
    old = await pointer(slot);
  const key = getRandomBytes(32),
    nonce = getRandomBytes(12),
    file = randomUUID();
  const sealed = gcm(key, nonce).encrypt(new TextEncoder().encode(JSON.stringify(bag)));
  const data = new Uint8Array(12 + sealed.length);
  data.set(nonce);
  data.set(sealed, 12);
  await files.writeAsStringAsync(base + file, fromByteArray(data));
  try {
    await secure.setItemAsync(slot, JSON.stringify({ key: fromByteArray(key), file }), {
      keychainAccessible: secure.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  } catch (e) {
    await files.deleteAsync(base + file, { idempotent: true }).catch(() => {});
    throw e;
  }
  if (old) await files.deleteAsync(base + old.file, { idempotent: true }).catch(() => {});
}
export const restore = (scope: string) => serial(() => read(scope));
export const forget = (scope: string) => serial(() => erase(scope));
export const persist = (scope: string, bag: Bag) => serial(() => write(scope, bag));
// Commit the destination first. A retry after process death must not append a second copy.
export const adopt = (scope: string, guestId: string) =>
  serial(async () => {
    if (scope === 'guest') throw Error('Sign in required');
    const guest = await read('guest'),
      mine = await read(scope);
    if (guest.id !== guestId || !guest.lines.length) throw Error('Guest bag changed');
    if (mine.imports.includes(guest.id)) {
      await erase('guest');
      return mine;
    }
    if (guest.lines.length + mine.lines.length > 4)
      throw Error('Keep up to four designs. Remove an item and reopen the store.');
    const merged = fresh([...mine.lines, ...guest.lines], [...mine.imports, guest.id]);
    await write(scope, merged);
    await erase('guest');
    return merged;
  });

export const checkoutTrial = (scope: string, id: string) =>
  serial(async () => {
    const draft = await read(scope);
    const previous = await read('trial-' + scope);
    if (previous.id !== id) {
      if (previous.stage && !['delivered', 'refunded'].includes(previous.stage))
        throw Error('Finish the current order');
      if (draft.id !== id || !draft.lines.length) throw Error('Bag changed');
      await write('trial-' + scope, {
        ...draft,
        stage: 'paid',
        expires: Date.now() + 72 * 3600000,
      });
    }
    if (draft.id === id) await erase(scope);
  });
export const advanceTrial = (scope: string, id: string, from: Stage, to: Stage) =>
  serial(async () => {
    const key = 'trial-' + scope,
      order = await read(key);
    if (order.id !== id || order.stage !== from || !allowed(from).includes(to))
      throw Error('Outdated order');
    const updated = { ...order, stage: to };
    await write(key, updated);
    return updated;
  });
