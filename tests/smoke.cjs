const fs = require('fs'),
  assert = require('node:assert/strict'),
  vm = require('vm');
const ts = require('typescript');
const read = (p) => fs.readFileSync(p, 'utf8');
const transform = (p) =>
  ts.transpileModule(read(p), {
    fileName: p,
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  }).outputText;
const files = [
  'app/_layout.tsx',
  'app/index.tsx',
  'constants/Services.tsx',
  'constants/featureFlags.ts',
  'components/StoreRoute.tsx',
  'services/contract.service.ts',
  'providers/AuthProvider.tsx',
  'hooks/useLocation.tsx',
  'hooks/useSession.tsx',
  'app/(tabs)/feed.tsx',
  'app/(tabs)/_layout.tsx',
  'app/(tabs)/menu.tsx',
  'app/(tabs)/petStore.tsx',
  'app/(tabs)/index.tsx',
  'app/(tabs)/petHero.tsx',
  'app/user/consumptionHistory.tsx',
  'app/user/contractPurchaseView.tsx',
  'app/user/productPurchaseView.tsx',
  'app/user/checkout.tsx',
  'app/user/history.tsx',
  'app/user/_layout.tsx',
  'app/user/ongoingService.tsx',
  'app/user/service.tsx',
  'app/user/serviceList.tsx',
  'app/user/openBill.tsx',
  'app/user/cart.tsx',
  'app/(auth)/initial.tsx',
  'app/(auth)/_layout.tsx',
  'app/(auth)/loginScreen.tsx',
  'app/(auth)/explore.tsx',
  'app/hero/_layout.tsx',
  'app/hero/selecting.tsx',
  'app/(modals)/_layout.tsx',
];
files.forEach(transform);
console.log('Transpiled', files.length, 'files');
let tests = 0;
function pass(label) {
  console.log('PASS', ++tests, label);
}
let selection;
let states = [],
  idx = 0,
  effects = [],
  params = {},
  route = '',
  alerts = [],
  user = null,
  methodCalls = [],
  posts = [],
  status = 'succeeded',
  platform = 'ios',
  tick;
const jsx = (type, props) => ({ type, props });
const react = {
  useState(x) {
    let i = idx++;
    if (!(i in states)) states[i] = x;
    return [states[i], (v) => (states[i] = typeof v === 'function' ? v(states[i]) : v)];
  },
  useRef(x) {
    return react.useState({ current: x })[0];
  },
  useEffect(f, deps) {
    let i = idx++;
    if (!(i in states) || deps?.some((v, j) => v !== states[i][j])) {
      states[i] = deps;
      effects.push(f);
    }
  },
};
const auth = () => ({
  user,
  isAuthenticated: !!user,
  pets: [{ uid: 'pet', type: 'cat', name: 'Sky' }],
  neighbors: [],
  token: 'test',
  methods: { setChoice: (c) => (selection = c) },
});
const native = {
  AppState: { currentState: 'active' },
  StyleSheet: { create: (x) => x },
  Platform: {
    get OS() {
      return platform;
    },
    select: (x) => x[platform],
  },
  Alert: { alert: (t) => alerts.push(t) },
  Animated: { View: 'Animated' },
  Text: 'Text',
  TextInput: 'Input',
  View: 'View',
  Pressable: 'Pressable',
  TouchableOpacity: 'Touch',
};
let gps = 0,
  granted = true;
const mocks = {
  react,
  'react-native': native,
  '@/components/CareBrand': {
    offerings: { hotel: 'Boarding', walk: 'Dog walking', visit: 'Home visits', daycare: 'Day care' },
    palette: {},
    ui: {},
  },
  '@/services/attention.service': { removeAttention: async () => {} },
  '@/services/directory': {
    discover: async (q) => ({
      heroes: [{ id: 'hero', name: 'Caregiver', city: 'Boston', rates: { visit: 12 } }],
      hasMore: false,
    }),
  },
  'expo-router': {
    Stack: { Screen: 'Screen' },
    Redirect: 'Redirect',
    useRouter: () => ({ replace: (x) => (route = x), push: (x) => (route = x) }),
    useLocalSearchParams: () => params,
  },
  '@/constants/Constants': { latitudo: (x) => x, altitudo: (x) => x, Colors: { primary: '#F7931A' } },
  '@/providers/AuthProvider': { useAuth: auth },
  '@/config': { STRIPE_KEY: 'pk_test_fixture', API_ROOT_URL: 'https://fixture.invalid/' },
  '@/services/user.service': { getUserByUid: async () => ({ _id: 'receiver' }) },
  '@/services/hero.service': { getHeroById: async () => ({ uid: 'provider' }) },
  '@stripe/stripe-react-native': {
    initStripe: async () => {},
    StripeProvider: 'Stripe',
    CardField: 'CardField',
    PlatformPay: { PaymentType: { Immediate: 'Immediate' } },
    isPlatformPaySupported: async () => true,
    createPaymentMethod: async () => {
      methodCalls.push('card');
      return { paymentMethod: { id: 'pm_card' } };
    },
    createPlatformPayPaymentMethod: async (x) => {
      methodCalls.push(x);
      return { paymentMethod: { id: 'pm_wallet' } };
    },
    handleNextActionForSetup: async () => ({ setupIntent: { status: 'Succeeded' } }),
  },
  'expo-location': {
    Accuracy: { High: 4 },
    requestForegroundPermissionsAsync: async () => ({ status: granted ? 'granted' : 'denied' }),
    getCurrentPositionAsync: async () => {
      gps++;
      return { coords: { latitude: 1, longitude: 2 } };
    },
  },
  './event.service': { startTrack: async () => ({ _id: 't' }), updateTrack: async () => {} },
};
function load(p) {
  let exports = {};
  vm.runInNewContext(
    transform(p),
    {
      exports,
      process: { env: {} },
      require: (n) => (n.endsWith('jsx-runtime') ? { jsx, jsxs: jsx } : (mocks[n] ?? {})),
      console,
      setTimeout,
      clearTimeout,
      AbortController,
      setInterval: (f) => {
        tick = f;
        return 1;
      },
      clearInterval: () => {},
      fetch: async (url, req) => {
        assert.equal(url, 'https://fixture.invalid/payment/intent');
        posts.push(JSON.parse(req.body));
        return {
          ok: true,
          json: async () => ({ object: 'setup_intent', status, client_secret: 'fixture' }),
        };
      },
    },
    { filename: p },
  );
  return exports;
}
function screen(p) {
  states = [];
  let f = load(p).default;
  return () => {
    idx = 0;
    const result = f();
    effects.splice(0).forEach((e) => e());
    return result;
  };
}
const nodes = (n) =>
  !n
    ? []
    : Array.isArray(n)
      ? n.flatMap(nodes)
      : typeof n === 'object'
        ? [n, ...nodes(n.props?.children)]
        : [n];
const find = (n, test) => {
  let item = nodes(n).find(test);
  assert.ok(item, String(test));
  return item.props;
};
const press = (n, label) => find(n, (x) => x.props?.onPress && nodes(x).includes(label)).onPress();
async function main() {
  const pricing = mocks['@/constants/servicePricing'] = load('constants/servicePricing.ts');
  for (const [price, software, processing, total] of [[5,50,47,597],[35,350,146,3996],[100,1000,359,11359]]) {
    const expected = {base: price*100, transfer:price*100, software, processing, total};
    assert.deepEqual({...pricing.amounts(price)}, expected);
  }
  pass('caregiver gets the full quote, software fee and processing gross-up');
  mocks['@/components/BookingReceipt'] = load('components/BookingReceipt.tsx');
  const receipt = mocks['@/components/BookingReceipt'].BookingReceipt({price: 35});
  for (const value of ['35.00','3.50','1.46','39.96']) assert(nodes(receipt).includes(value));
  pass('receipt shows full caregiver price, software fee, processing and total');
  mocks['@/constants/featureFlags'] = load('constants/featureFlags.ts');
  mocks['@/components/StoreRoute'] = load('components/StoreRoute.tsx');
  assert.equal(require(process.cwd() + '/package.json').main, 'expo-router/entry');
  assert.equal(screen('app/index.tsx')().props.href, '/(auth)/initial');
  assert.equal(screen('app/(auth)/initial.tsx')().props.href, '/(auth)/loginScreen');
  press(screen('app/(auth)/loginScreen.tsx')(), 'Explore as a guest');
  assert.equal(route, '/(auth)/explore');
  pass('index → initial → login → guest');
  mocks['@/constants/Services'] = load('constants/Services.tsx');
  mocks['@/constants/Constants'].TRANSACTION_FEE = 0.04;
  let guest = screen('app/(auth)/explore.tsx');
  find(guest(), (x) => x.type === 'Input').onChangeText('Boston');
  press(guest(), 'Search');
  press(guest(), 'Cats');
  guest();
  await new Promise(setImmediate);
  assert(!nodes(guest()).includes('Dog walking'));
  assert(nodes(guest()).includes('Boston'));
  assert.equal(gps, 0);
  press(guest(), 'Sign in to book');
  assert.equal(route, '/(auth)/loginScreen');
  assert.equal(selection.id, 'hero');
  assert.equal(selection.service, 'visit');
  pass('city, cats, no GPS and sign-in handoff');
  granted = false;
  await press(guest(), 'Near me');
  assert.equal(gps, 0);
  assert(nodes(guest()).some((v) => String(v).includes('Location unavailable')));
  pass('location denial keeps list');
  await new Promise(setImmediate);
  granted = true;
  for (let path of [
    '(tabs)/petStore',
    'user/cart',
    'user/checkout',
    'user/consumptionHistory',
    'user/productPurchaseView',
  ]) {
    let view = screen('app/' + path + '.tsx')();
    assert.equal(view.type(view.props).props.href, '/(auth)/initial');
    pass(path + ' redirect');
  }
  user = { _id: 'u' };
  assert.equal(screen('app/(auth)/initial.tsx')().props.href, '/(tabs)');
  pass('authenticated launch');
  mocks['expo-crypto'] = { randomUUID: () => 'local-test' };
  const config = mocks['@/config'];
  const previous = config.STRIPE_KEY;
  config.STRIPE_KEY = 'non-sandbox';
  const originalURL = config.API_ROOT_URL;
  const noCharge = async () => {
    const billing = load('services/stripe.service.ts');
    assert.equal((await billing.chargeService('existing-booking', 'test')).status, 'disabled');
  };
  await noCharge();
  config.STRIPE_KEY = previous;
  config.API_ROOT_URL = 'https://petheroplus.com/';
  await noCharge();
  config.API_ROOT_URL = originalURL;
  config.STRIPE_KEY = 'non-sandbox';
  pass('beta blocks off-session charges for saved cards and the production API');
  const screening = load('app/hero/PayBCScreen.tsx').default;
  const blocked = screening({setAccepted: () => {}, setHero: () => {}, setPaid: () => {}});
  assert(!nodes(blocked).some(x => x.type === 'CardField'));
  assert(nodes(blocked).some(x => String(x).includes('No payment will be taken')));
  config.STRIPE_KEY = previous;
  pass('beta blocks live Checkr checkout before requesting payment');

  let hire = screen('app/(tabs)/petHero.tsx');
  press(hire(), 'Sky');
  hire();
  let list = hire();
  assert(!nodes(list).includes('Dog walking'));
  press(list, 'Next');
  let times = hire();
  press(times, ' Choose Hero ');
  assert.equal(alerts.at(-1), 'Check your booking');
  find(times, (x) => x.props?.onPress?.name === 'showDatepicker').onPress();
  find(hire(), (x) => x.props?.testID === 'dateTimePicker').onChange({
    type: 'set',
    nativeEvent: { timestamp: Date.now() + 86400000 },
  });
  press(hire(), ' Choose Hero ');
  assert.equal(route.pathname, '/hero/selecting');
  assert.notEqual(route.params.service, 'walk');
  pass('cat booking: reject past time and route future time');
  const contract = {
    uid: 'book',
    contractor: user,
    contractee: { _id: 'h' },
    pet: { _id: 'p' },
    date: { start: 1, end: 2 },
    price: 12,
    service: 'walk',
  };
  params = { service: JSON.stringify(contract), confirm: 'false' };
  for (let type of ['card', 'apple', 'google', 'failed', 'requires_action']) {
    platform = type === 'google' ? 'android' : 'ios';
    status =
      type === 'failed' ? 'requires_payment_method' : type === 'requires_action' ? type : 'succeeded';
    let bill = screen('app/user/openBill.tsx');
    bill();
    await new Promise(setImmediate);
    let view = bill();
    if (type === 'apple' || type === 'google') {
      await find(
        view,
        (x) => x.type === 'Touch' && x.props.accessibilityLabel === (type === 'apple' ? 'Apple Pay' : 'Google Pay'),
      ).onPress();
      assert.equal(posts.at(-1).paymentMethodId, 'pm_wallet');
      assert.equal(posts.at(-1).type, type);
      if (type === 'google') assert.equal(methodCalls.at(-1).googlePay.testEnv, true);
    } else {
      let before = posts.length;
      await press(view, 'Authorize card');
      assert.equal(posts.length, before);
      find(view, (x) => x.type === 'CardField').onCardChange({ complete: true });
      await press(bill(), 'Authorize card');
      assert.equal(posts.at(-1).paymentMethodId, 'pm_card');
    }
    assert.equal(posts.at(-1).totalCents, 1390);
    if (type === 'google') assert.equal(methodCalls.at(-1).googlePay.amount, 1390);
    if (type === 'apple') assert.equal(methodCalls.at(-1).applePay.cartItems[0].amount, '13.90');
    assert.equal(alerts.at(-1), type === 'failed' ? 'Authorization incomplete' : 'Service authorized');
    pass('mock authorization ' + type);
  }
  params = { service: 'bad' };
  let invalid = screen('app/user/openBill.tsx');
  invalid();
  assert(!nodes(invalid()).includes('Authorize card'));
  pass('malformed booking rejected');
  const Tracker = load('services/contract.service.ts').default;
  const service = new Tracker({}, contract, 'fixture');
  granted = false;
  await service.startTracking();
  assert(!service.tracking);
  assert.equal(gps, 0);
  granted = true;
  await service.startTracking();
  assert.equal(gps, 1);
  native.AppState.currentState = 'background';
  await tick();
  assert.equal(gps, 1);
  native.AppState.currentState = 'active';
  await tick();
  assert.equal(gps, 2);
  await service.endTracking();
  await tick();
  assert.equal(gps, 2);
  pass('denial, foreground, background, resume, stop');
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
