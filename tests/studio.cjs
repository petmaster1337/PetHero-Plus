const assert = require('node:assert/strict');
const fs = require('node:fs'),
  ts = require('typescript');
const read = (path, mocks = {}) => {
  const js = ts.transpileModule(fs.readFileSync(path, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const out = {};
  new Function('exports', 'require', 'process', js)(out, (id) => mocks[id], {
    env: { EXPO_PUBLIC_BOOKING_DEMO: '1', EXPO_PUBLIC_STUDIO_MODE: 'live' },
  });
  return out;
};
const prices = read('constants/studio.ts');
const { checkout } = read('services/studio.ts', {
  '@/config': { API_ROOT_URL: 'https://fixture.invalid/' },
  '@/constants/studio': prices,
});
const items = [
  { product: 'mini', name: 'Milo', option: 0, quantity: 1, photo: 'fixture' },
  { product: 'tee', name: 'Luna', option: 3, quantity: 2, photo: 'fixture' },
];
assert.equal(prices.total(items), 10596);
assert.equal(prices.total([]), 0);
assert.equal(prices.live, false);
const url = 'https://checkout.stripe.com/c/pay/cs_test_dummy#123';
for (const s of [
  'http://checkout.stripe.com/c/pay/cs_test_fake',
  url.replace('test', 'live'),
  url.replace('.com/', '.com.example/'),
  'javascript:alert(1)',
])
  assert(!prices.validCheckout(s));
let result = { status: 'open', id: 'fixture', url, total: 10596 };
global.fetch = async (path, options) => {
  assert(path.endsWith('/studio/orders'));
  assert.equal(options.headers.Authorization, 'Bearer fixture-user');
  assert.deepEqual(JSON.parse(options.body), {
    id: 'fixture',
    items,
    mode: 'test',
    photoConsent: true,
    expected: 10596,
  });
  return { ok: true, json: async () => result };
};
(async () => {
  const pay = () => checkout('fixture-user', 'fixture', items);
  assert.equal(await pay(), url);
  for (const patch of [
    { status: 'paid' },
    { status: 'expired' },
    { total: 1 },
    { url: 'https://example.com/' },
    { id: 'different' },
  ]) {
    const base = result;
    result = { ...base, ...patch };
    await assert.rejects(pay);
    result = base;
  }
  console.log(
    'PASS Studio pricing, consent, sandbox, origin, currency units, mismatches and repeat attempts',
  );
})();
assert.equal(prices.countPieces(items), 3);
assert.equal(prices.countPieces([]), 0);
assert.equal(prices.total([{...items[1], quantity:5}]), 15594);
assert.equal(prices.total([{...items[0], product:'lamp',option:1}]),5598);
