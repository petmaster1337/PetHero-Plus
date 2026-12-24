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
    if (!(i in states)) states[i] = typeof x === 'function' ? x() : x;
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
  useWindowDimensions:()=>({width:390}),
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

  const calendar=mocks['@/constants/boarding']=load('constants/boarding.ts');
  const {validStay,chooseDate,nights,dayKey,offset}=calendar;
  assert.equal(calendar.bookedNights('2026-12-24T12:00:00','2026-12-26T12:00:00'),2);
  assert.equal(calendar.bookedNights('2026-12-24T07:00:00','2026-12-24T19:00:00'),1);
  assert.equal(calendar.bookedNights('2027-03-13T12:00:00','2027-03-15T12:00:00'),2);
  const before='2026-12-28';
  const closedDates=['2027-01-02'];
  const selected=chooseDate(calendar.emptyStay,'2026-12-31',closedDates,before);
  assert.equal(chooseDate(selected,'2027-01-03',closedDates,before),null);
  assert.equal(chooseDate(calendar.emptyStay,closedDates[0],closedDates,before),null);
  assert.equal(chooseDate(calendar.emptyStay,before,closedDates,before),null);
  assert.equal(nights(chooseDate(selected,closedDates[0],closedDates,before)),2);
  assert.equal(validStay({start:'2027-02-30',end:'2027-03-05'},[],before),false);
  assert.equal(nights({start:'2027-03-13',end:'2027-03-15'}),2);
  assert.equal(nights({start:'2028-02-28',end:'2028-03-01'}),2);
  assert(!validStay({start:'2027-01-01',end:'2027-05-01'},[],before));
  // Exercise the actual month grid in addition to the pricing and date helpers.
  {
    mocks['./CareBrand']=mocks['@/components/CareBrand'];
    const {StayCalendar}=load('components/StayCalendar.tsx');
    const base=dayKey(new Date());
    const key=n=>offset(base,n);
    let value=calendar.emptyStay;
    const grid=(single=false)=>{idx=0;return StayCalendar({single,value,blocked:single?[]:[key(4)],onChange:v=>value=v})};
    const dateButton=(n,single=false)=>{
      const label=x=>x.props?.accessibilityLabel?.startsWith(key(n));
      if(!nodes(grid(single)).some(label))find(grid(single),x=>x.props?.accessibilityLabel==='Next month').onPress();
      return find(grid(single),label);
    };
    states=[];
    dateButton(1).onPress();
    dateButton(3).onPress();
    assert.equal(nights(value),2);
    press(grid(),'Check-out');
    dateButton(5).onPress();
    assert.equal(nights(value),2);
    assert(nodes(grid()).some(x=>x.props?.accessibilityRole==='alert'));
    press(grid(),'Check-out');
    assert.equal(dateButton(4).accessibilityLabel,key(4)+' checkout only');
    dateButton(4).onPress();
    assert.equal(nights(value),3);
    press(grid(),'Check-in');
    dateButton(2).onPress();
    assert.equal(value.end,key(4));
    press(grid(),'Clear');
    assert.equal(value.start,'');
    assert(dateButton(4).disabled);
    states=[];
    dateButton(9,true).onPress();
    assert.equal(value.start,key(9));
    assert.equal(value.end,'');
    pass('calendar controls: edit either endpoint, blocked path, checkout, clear and single day');
  }
  mocks['@/components/StayCalendar']={StayCalendar:'Calendar'};
  mocks['@/components/ProfilePortrait']={portraitFor:async()=>undefined,Portrait:'Portrait',PhotoControl:'PhotoControl',AboutHero:'AboutHero'};
  pass('calendar range across years, DST, leap day, blackout crossing and check-out boundary');
  const previews = mocks['@/components/HeroPreview'] = load('components/HeroPreview.tsx');
  function detail(props) {
    const parent = [states,idx];
    states = [];
    return () => {
      idx=0;
      const page=previews.HeroProfile(props);
      return {page,restore:()=>{[states,idx]=parent;}};
    };
  }
  let guest = screen('app/(auth)/explore.tsx');
  find(guest(), (x) => x.type === 'Input').onChangeText('Boston');
  find(guest(), x=>x.props?.accessibilityLabel==='Search').onPress();
  assert(!nodes(guest()).includes('Cats'));
  find(guest(), x=>x.props?.accessibilityLabel==='Filters').onPress();
  press(guest(), 'Cats');
  guest();
  await new Promise(setImmediate);
  assert(!nodes(guest()).includes('Dog walking'));
  const liveCard=find(guest(),x=>x.type===previews.ProfileCard);
  assert.equal(liveCard.hero.city, 'Boston');
  assert(!previews.isSample(liveCard.hero));
  assert.equal(gps, 0);
  liveCard.open();
  const props=find(guest(),x=>x.type===previews.HeroProfile);
  const live=detail(props)();
  press(live.page,'Sign in to book');
  live.restore();
  props.close();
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
  const originalAuth=mocks['@/providers/AuthProvider'].useAuth;
  const writes=[];
  const profiles=[];
  mocks['@/providers/AuthProvider'].useAuth=()=>({choice:selection,methods:{
    updateSession:()=>{},setUser:()=>{},setPets:()=>{},setToken:()=>{}
  }});
  mocks['@react-native-async-storage/async-storage']={multiSet:async entries=>writes.push(...entries)};
  mocks['expo-crypto']={randomUUID:()=> 'signup-uid'};
  mocks['@/services/user.service'].createUser=async data=>profiles.push(data);
  mocks['@/services/user.service'].isUsedEmail=async email=>email==='used@example.com';
  mocks['@/services/auth']={login:async()=>({token:'session',user:{_id:'example',password:'secret',token:'old-token'}})};
  const signup=screen('app/(auth)/registerScreen.tsx');
  const input=(label,value)=>find(signup(),x=>x.props?.accessibilityLabel===label).onChangeText(value);
  input('Full name','Sample');
  input('Email address','USED@example.com');
  input('Password','secret');
  await press(signup(),'Continue');
  assert(nodes(signup()).some(v=>String(v).includes('already registered')));
  input('Email address','  SAMPLE@example.com ');
  await press(signup(),'Continue');
  input('Phone','4075550123');
  input('Street address','Test address');
  input('City','Orlando');
  await press(signup(),'Create account');
  assert.equal(profiles.length,0);
  find(signup(),x=>x.props?.accessibilityLabel==='State').onPress();
  press(signup(),'FL');
  await press(signup(),'Create account');
  assert.equal(profiles.length,1);
  assert.equal(profiles[0].email,'sample@example.com');
  assert.equal(profiles[0].state,'FL');
  assert.equal(gps,0);
  assert.equal(route,'/(tabs)/petHero');
  assert.equal(JSON.stringify(Object.fromEntries(writes)).includes('secret'),false);
  assert.equal(JSON.stringify(Object.fromEntries(writes)).includes('old-token'),false);
  mocks['@/providers/AuthProvider'].useAuth=originalAuth;
  pass('two-step registration, duplicate, validation, session and booking continuation');
  const flags=mocks['@/constants/featureFlags'];
  assert.equal(flags.BOOKING_DEMO,false);
  flags.BOOKING_DEMO=true;
  const realDiscover=mocks['@/services/directory'].discover;
  mocks['@/services/directory'].discover=async()=>{throw new Error('offline')};
  const demo=screen('app/(auth)/explore.tsx');
  demo();
  await new Promise(setImmediate);
  const cards=nodes(demo()).filter(x=>x.type===previews.ProfileCard);
  assert.deepEqual(cards.map(x=>x.props.hero.name),['Fernando','Jefferson']);
  selection=undefined;
  route='';
  for (const card of cards) {
    const hero=card.props.hero;
    assert(!previews.services(hero,'cats').includes('walk'));
    card.props.open();
    const profile=find(demo(),x=>x.type===previews.HeroProfile);
    profile.select(hero,'hotel');
    const render=detail(profile);
    press(render().page,'Try a booking');
    const today=dayKey(new Date());
    const dates=()=>find(render().page,x=>x.type==='Calendar');
    if(hero.name==='Fernando'){
      assert(!nodes(render().page).includes('Simulate booking'));
      dates().onChange({start:offset(today,1),end:offset(today,2)});
    }
    const receipt=()=>find(render().page,x=>x.type===mocks['@/components/BookingReceipt'].BookingReceipt);
    assert(receipt().demo);
    const rate=receipt().price;
    assert.equal(rate,hero.name==='Fernando'?35:20);
    if(hero.name==='Fernando') dates().onChange({start:offset(today,1),end:offset(today,3)});
    else find(render().page,x=>x.props?.accessibilityLabel==='Longer').onPress();
    assert.equal(receipt().price,rate*2);
    press(render().page,'Simulate booking');
    const finished=render();
    assert(nodes(finished.page).includes('Demo complete.'));
    press(finished.page,'Browse more Heroes');
    finished.restore();
    assert.equal(selection,undefined);
    assert.equal(route,'');
    assert.equal(posts.length,0);
    assert.equal(gps,0);
  }
  flags.BOOKING_DEMO=false;
  assert.equal(flags.STORE_ENABLED,true); flags.STORE_ENABLED=false;
  mocks['@/services/directory'].discover=realDiscover;
  pass('both sample profiles, multiple units, no auth, payment or booking handoff');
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
  flags.STORE_ENABLED=true;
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

  {
    const {StartTime}=load('components/StartTime.tsx');
    states=[];
    let time=new Date(2027,2,14,10);
    function renderClock(){idx=0;return StartTime({value:time,onChange:d=>time=d})}
    press(renderClock(),'Start time');
    find(renderClock(),x=>x.props?.testID==='dateTimePicker').onChange({type:'set'},new Date(2027,0,1,13,30));
    assert.equal(dayKey(time),'2027-03-14');
    assert.equal(time.getHours(),13);
    assert.equal(time.getMinutes(),30);
    pass('native clock preserves chosen calendar day');
  }
  mocks['@/components/StartTime']={StartTime:'Time'};
  let hire = screen('app/(tabs)/petHero.tsx');
  press(hire(), 'Sky');
  hire();
  let list = hire();
  assert(!nodes(list).includes('Dog walking'));
  press(list, 'Next');
  let times = hire();
  const setTime=d=>find(hire(),x=>x.type==='Time').onChange(d);
  setTime(new Date(Date.now()-3600000));
  press(hire(), ' Choose Hero ');
  assert.equal(alerts.at(-1), 'Check your booking');
  const tomorrow=offset(dayKey(new Date()),1);
  find(times,x=>x.type==='Calendar').onChange({start:tomorrow,end:''});
  assert.equal(dayKey(find(hire(),x=>x.type==='Time').value),tomorrow);
  setTime(new Date(Date.now()+86400000));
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
  for (const file of ['app/(tabs)/index.tsx', 'app/(auth)/loginScreen.tsx']) {
    assert(!/pixie\.webp|olive\.webp/i.test(read(file)));
    assert(read(file).includes('care-pair.svg'));
  }
  pass('no unrelated pet portraits on welcome or home');
  const sheet = mocks['@/components/ProfileSheet'] = load('components/ProfileSheet.tsx');
  assert.equal(sheet.readProfile('{invalid'), null);
  let ownPets = [];
  const owner = {uid: 'owner', name: 'Test user'};
  mocks['@/providers/AuthProvider'].useAuth = () => ({
    user:owner, pets:ownPets, methods:{setPets:list=>ownPets=list}, token:'test'
  });
  mocks['expo-router'].useRouter = () => ({canGoBack:()=>true,back:()=>{}});
  let petWrites=0, photoId;
  mocks['@/services/event.service'] = {
    uploadImage:async (_,id)=>{photoId=id;return 'https://fixture.invalid/pet.jpg'}
  };
  mocks['@/services/pet.service'] = {
    createPet: async p=>({...p,_id:'db-id'}),
    updatePet: async (id,patch)=>{assert.equal(id,'db-id');petWrites++;return {...ownPets[0],...patch}}
  };
  const add=screen('app/(modals)/addPet.tsx');
  await find(add(), x=>x.props?.accessibilityLabel==='Choose pet photo').onPress();
  assert(photoId);
  await press(add(),'Save pet');
  assert.equal(ownPets.length,0);
  find(add(), x=>x.type==='Input').onChangeText('  Milo  ');
  for(const label of ['Cat','Small','Male'])press(add(),label);
  await press(add(),'Save pet');
  assert.equal(ownPets[0].uid,photoId);
  assert.equal(ownPets[0].name,'Milo');
  assert.equal(ownPets[0].owner,owner.uid);
  assert.equal(ownPets[0]._id,'db-id');
  pass('photo and pet share one ID, required fields checked and server ID retained');
  params={petProfile: JSON.stringify(ownPets[0])};
  const showPet=screen('app/(modals)/pet.tsx');
  mocks['@/services/event.service'].uploadImage=async ()=>'';
  await find(showPet(),x=>x.props?.accessibilityLabel==='Change pet photo').onPress();
  assert.equal(petWrites,0);
  const bio=find(showPet(),x=>x.type===sheet.About);
  await bio.save('Gentle walks');
  assert.equal(petWrites,1);
  assert.equal(ownPets[0].description,'Gentle walks');
  assert(ownPets[0].image.includes('pet.jpg'));
  ownPets=[];
  mocks['@/services/user.service'].getUserByUid=async()=>owner;
  params={petProfile:JSON.stringify({uid:'someone-else',_id:'different',owner:'owner',name:'Other pet'})};
  const other=showPet();
  assert(!nodes(other).includes('Remove pet'));
  assert.equal(find(other,x=>x.type===sheet.About).save,undefined);
  pass('cancel photo, save care notes, hide edit and delete for pets outside account');

}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
