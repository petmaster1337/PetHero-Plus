const { test } = require('node:test'),
  assert = require('node:assert/strict');
const fs = require('node:fs'),
  crypto = require('node:crypto'),
  ts = require('typescript');
const files = new Map(),
  secrets = new Map();
let fail = false;
const stubs = {
  'expo-crypto': { randomUUID: crypto.randomUUID, getRandomBytes: crypto.randomBytes },
  'expo-secure-store': {
    getItemAsync: async (k) => secrets.get(k),
    deleteItemAsync: async (k) => secrets.delete(k),
    setItemAsync: async (k, v) => {
      if (fail) throw Error('locked');
      secrets.set(k, v);
    },
  },
  'expo-file-system/legacy': {
    documentDirectory: 'test/',
    getInfoAsync: async (k) => ({ exists: files.has(k) }),
    writeAsStringAsync: async (k, v) => files.set(k, v),
    readAsStringAsync: async (k) => files.get(k),
    deleteAsync: async (k) => files.delete(k),
  },
};
function open(path = 'services/studioVault.ts') {
  const o = {},
    src = fs.readFileSync(path, 'utf8');
  const js = ts.transpileModule(src, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText;
  new Function('exports', 'require', js)(o, (k) =>
    k === './studioTrial'
      ? open('services/studioTrial.ts')
      : k === '@/constants/studio'
        ? open('constants/studio.ts')
        : stubs[k] || require(k),
  );
  return o;
}
const line = {
  product: 'mini',
  name: 'Lúcia ♥',
  quantity: 1,
  option: 0,
  photo: 'synthetic test image',
};
test('encrypted bag, restart, guest migration, account isolation', async () => {
  const s = open(),
    b = s.fresh([line]);
  await s.persist('guest', b);
  assert.ok(![...files.values()].join('').includes(line.photo));
  const restarted = open();
  assert.deepEqual(await restarted.restore('guest'), b);
  await restarted.adopt('user-A', b.id);
  assert.deepEqual((await s.restore('user-A')).lines, [line]);
  assert.deepEqual((await s.restore('user-B')).lines, []);
  assert.deepEqual((await s.restore('guest')).lines, []);
  await assert.rejects(s.adopt('user-B', b.id));
});
test('private key write failure preserves previous committed state', async () => {
  const s = open(),
    b = s.fresh([line]);
  await s.persist('guest', b);
  fail = true;
  await assert.rejects(s.persist('guest', s.fresh([line, line])));
  fail = false;
  assert.equal((await s.restore('guest')).id, b.id);
});
test('expired bag is removed and excess items are never truncated', async () => {
  const s = open(),
    b = s.fresh([line]);
  await s.persist('guest', b);
  await s.persist('user-A', s.fresh([line, line, line, line]));
  await assert.rejects(s.adopt('user-A', b.id));
  assert.equal((await s.restore('guest')).id, b.id);
  await s.persist('guest', { ...b, expires: 1 });
  assert.equal((await s.restore('guest')).lines.length, 0);
});
test('offline TestFlight flow: retry, restart, proof, shipping and refund', async () => {
  const m = open(),
    scope = 'user-40',
    b = m.fresh([line]);
  await m.persist(scope, b);
  const sim = open('services/studioTrial.ts');
  assert.deepEqual(sim.trialTotal(b.lines), {
    subtotal: 3999,
    freight: 855,
    tax: 316,
    total: 5170,
  });
  await Promise.all([m.checkoutTrial(scope, b.id), m.checkoutTrial(scope, b.id)]);
  assert.equal((await m.restore(scope)).lines.length, 0);
  assert.equal((await open().restore('trial-' + scope)).stage, 'paid');
  await assert.rejects(m.advanceTrial(scope, b.id, 'paid', 'delivered'));
  let from = 'paid';
  for (const to of [
    'proof',
    'paid',
    'proof',
    'approved',
    'making',
    'quality',
    'packed',
    'label',
    'transit',
    'delivered',
  ]) {
    const o = await m.advanceTrial(scope, b.id, from, to);
    assert.equal(o.stage, to);
    from = to;
  }
  const n = m.fresh([line]);
  await m.persist(scope, n);
  await m.checkoutTrial(scope, n.id);
  assert.equal((await m.advanceTrial(scope, n.id, 'paid', 'refunded')).stage, 'refunded');
  assert.equal((await m.restore('trial-user-41')).lines.length, 0);
});
