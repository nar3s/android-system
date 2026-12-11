// Chapter 4 — Shipping real apps.

const screen = (color, label, z, extra = {}) => ({
  kind: 'plate', at: [0, 0.5], w: 2.6, d: 2.6, h: 0.3, z, color, label, labelSide: 'right', ...extra,
});

const navigation = {
  id: 'navigation',
  title: 'Navigation Stacks and Tabs',
  summary: 'How screens pile up, come back off, and live inside tabs.',
  minutes: 7,
  level: 'Beginner',
  goals: [
    'The stack model: push and pop',
    'Why previous screens stay mounted',
    'The Android back button',
    'Tabs with their own stacks, and deep links',
  ],
  legend: [
    { color: 'req', label: 'navigate' },
    { color: 'res', label: 'back' },
    { color: 'event', label: 'deep link' },
  ],
  scene: {
    nodes: {
      nav: { at: [-6, -2], color: 'amber', label: 'Navigator', sub: 'native stack' },
      home: screen('green', 'Home', 0, { sub: 'stack: [Home]' }),
      details: screen('cyan', 'Details', 1.5, { hidden: true }),
      settings: screen('violet', 'Settings', 3, { hidden: true }),
      tabA: { kind: 'plate', at: [-5, 4.5], w: 1.8, d: 1.8, h: 0.2, color: 'green', label: 'Shop tab', sub: 'own stack', hidden: true },
      tabB: { kind: 'plate', at: [5, 4.5], w: 1.8, d: 1.8, h: 0.2, color: 'violet', label: 'Profile tab', sub: 'own stack', hidden: true },
      link: { at: [6, -2.5], w: 1.3, d: 1.3, h: 0.4, color: 'slate', label: 'shop://product/42', sub: 'a tapped link', hidden: true },
    },
    links: [['nav', 'home'], ['link', 'nav'], ['tabA', 'home'], ['tabB', 'home']],
  },
  steps: [
    {
      short: 'Stack',
      title: 'Screens live in a stack',
      body: [
        'A stack navigator keeps screens in a pile. The top one is visible. React Navigation\'s native stack uses real Android fragments and transitions, so it looks and feels native.',
      ],
      idea: 'Navigation state is a stack: push to go forward, pop to go back.',
      code: {
        lang: 'jsx',
        text: `const Stack = createNativeStackNavigator();

<Stack.Navigator>
  <Stack.Screen name="Home" component={HomeScreen} />
  <Stack.Screen name="Details" component={DetailsScreen} />
</Stack.Navigator>`,
      },
      focus: ['home'],
    },
    {
      short: 'Push',
      title: 'Navigate: push a screen',
      body: [
        'navigation.navigate("Details", { id: 42 }) pushes Details on top. Home is not unmounted: it stays in memory underneath, keeping its scroll position and state.',
        'Pass small params like IDs, not whole objects.',
      ],
      idea: 'Screens below the top stay mounted, so state survives when you come back.',
      code: { lang: 'jsx', text: `navigation.navigate('Details', { id: 42 });` },
      show: ['details'],
      set: { home: { sub: 'stack: [Home, Details]' } },
      flows: [{ path: ['nav', 'details'], color: 'req', label: 'push' }],
      focus: ['details'],
    },
    {
      short: 'Push again',
      title: 'Deeper',
      body: [
        'Another push adds Settings on top. Three screens are mounted. Very deep stacks cost memory, so jump back with popToTop() or reset() when a flow ends, for example after checkout.',
      ],
      idea: 'Each push costs memory. End flows with popToTop or reset.',
      show: ['settings'],
      set: { home: { sub: 'stack: [Home, Details, Settings]' } },
      flows: [{ path: ['nav', 'settings'], color: 'req', label: 'push' }],
      focus: ['settings'],
    },
    {
      short: 'Back',
      title: 'Back: pop the top',
      body: [
        'The Android back button, back gesture or goBack() pops the top screen, which is unmounted. Details is visible again exactly as you left it.',
        'Android 14+ supports predictive back: users can peek at the previous screen while swiping.',
      ],
      idea: 'Back = pop. The native stack wires up the hardware back button for you.',
      hide: ['settings'],
      set: { home: { sub: 'stack: [Home, Details]' } },
      flows: [{ path: ['details', 'nav'], color: 'res', label: 'goBack' }],
      focus: ['details'],
    },
    {
      short: 'Tabs',
      title: 'Tabs with their own stacks',
      body: [
        'Bottom tabs hold several stacks side by side. Each tab remembers its own history: going Shop → Product, switching to Profile and back returns you to Product.',
      ],
      idea: 'Nest a stack inside each tab so every tab keeps its own history.',
      code: {
        lang: 'jsx',
        text: `<Tab.Navigator>
  <Tab.Screen name="Shop" component={ShopStack} />
  <Tab.Screen name="Profile" component={ProfileStack} />
</Tab.Navigator>`,
      },
      show: ['tabA', 'tabB'],
      focus: ['tabA', 'tabB'],
    },
    {
      short: 'Deep link',
      title: 'Deep links build the stack for you',
      body: [
        'A link like shop://product/42 (or a verified https link) opens the app. You map URL paths to screens in a linking config, and the navigator builds the right stack, so Back still makes sense.',
      ],
      idea: 'Deep links are URLs mapped to navigation state.',
      code: {
        lang: 'js',
        text: `const linking = {
  prefixes: ['shop://', 'https://shop.example'],
  config: { screens: { Details: 'product/:id' } },
};`,
      },
      show: ['link'],
      flows: [{ path: ['link', 'nav', 'details'], color: 'event', label: 'open URL' }],
      focus: ['link', 'details'],
    },
  ],
  quiz: [
    {
      q: 'You push Details on top of Home. What happens to Home?',
      options: ['It is unmounted', 'It stays mounted underneath', 'It is reloaded', 'It moves to a tab'],
      answer: 1,
      why: 'Stack screens stay mounted, so their state is still there when you go back.',
    },
    {
      q: 'What should you pass as navigation params?',
      options: ['Whole product objects with images', 'Small values like IDs', 'Functions', 'Redux stores'],
      answer: 1,
      why: 'Params must be serialisable for state persistence and deep links; load the data from the ID.',
    },
    {
      q: 'Why nest a stack inside each tab?',
      options: ['It is required', 'So each tab keeps its own back history', 'For faster startup', 'To use less memory'],
      answer: 1,
      why: 'Each tab can be several screens deep independently.',
    },
  ],
};

const data = {
  id: 'data-storage',
  title: 'Fetching and Storing Data',
  summary: 'Load data from an API, cache it, and keep it on the device the right way.',
  minutes: 9,
  level: 'Intermediate',
  goals: [
    'Fetching with loading and error states',
    'Why a query cache helps',
    'AsyncStorage vs SQLite vs MMKV',
    'Where tokens and secrets belong',
  ],
  legend: [
    { color: 'req', label: 'request' },
    { color: 'res', label: 'data' },
    { color: 'ipc', label: 'storage' },
  ],
  scene: {
    nodes: {
      comp: { at: [-6.5, 0], w: 1.8, d: 1.8, color: 'cyan', label: 'Component', sub: 'ProductList' },
      query: { at: [-2, -3.5], color: 'violet', label: 'Query cache', sub: 'TanStack Query', hidden: true },
      api: { kind: 'cyl', at: [3.5, -3.5], color: 'slate', label: 'API server', sub: 'https' },
      async: { kind: 'cyl', at: [0, 2.5], color: 'amber', label: 'AsyncStorage', sub: 'key → string', hidden: true },
      db: { kind: 'cyl', at: [4.5, 2.5], color: 'green', label: 'SQLite / MMKV', sub: 'bigger or faster data', hidden: true },
      secure: { at: [-3.5, 5.5], color: 'rose', label: 'SecureStore', sub: 'Android Keystore', hidden: true },
    },
    links: [['comp', 'api'], ['comp', 'query'], ['query', 'api'], ['query', 'async'], ['comp', 'db'], ['comp', 'secure']],
  },
  steps: [
    {
      short: 'fetch',
      title: 'Fetching from an API',
      body: [
        'The simplest approach: call fetch in useEffect, and track loading, error and data in state. The request runs asynchronously, so the UI stays responsive.',
        'You must handle all three states, plus the component unmounting before the response arrives.',
      ],
      idea: 'Every fetch has three outcomes to show: loading, error and data.',
      code: {
        lang: 'jsx',
        text: `useEffect(() => {
  let cancelled = false;
  fetch('https://api.example.com/products')
    .then((r) => r.json())
    .then((d) => !cancelled && setProducts(d))
    .catch(setError);
  return () => { cancelled = true; };
}, []);`,
      },
      flows: [{ path: ['comp', 'api'], color: 'req', back: true, label: 'GET /products' }],
      focus: ['comp', 'api'],
    },
    {
      short: 'Cache',
      title: 'A query cache',
      body: [
        'Hand-written fetching gets repetitive and every screen refetches. A query library such as TanStack Query caches results by key, dedupes identical requests, retries and refreshes in the background.',
        'A second screen asking for the same data gets it instantly from the cache.',
      ],
      idea: 'Treat server data as a cache, not as state you own.',
      code: {
        lang: 'jsx',
        text: `const { data, isPending, error } = useQuery({
  queryKey: ['products'],
  queryFn: () => api.getProducts(),
});`,
      },
      show: ['query'],
      flows: [
        { path: ['comp', 'query', 'api'], color: 'req', label: 'first time' },
        { path: ['query', 'comp'], color: 'res', delay: 2.2, label: 'cached' },
      ],
      focus: ['query'],
    },
    {
      short: 'Persist',
      title: 'Keeping data on the device',
      body: [
        'AsyncStorage is a simple asynchronous key-value store that saves strings, so you JSON.stringify objects. It\'s good for settings, a cached feed or a "seen onboarding" flag.',
        'It isn\'t encrypted and it isn\'t a database, so don\'t put secrets or thousands of records in it.',
      ],
      idea: 'AsyncStorage: small, non-secret data as strings.',
      code: {
        lang: 'js',
        text: `await AsyncStorage.setItem('cart', JSON.stringify(cart));
const cart = JSON.parse(await AsyncStorage.getItem('cart') ?? '[]');`,
      },
      show: ['async'],
      flows: [{ path: ['query', 'async'], color: 'ipc', label: 'persist' }],
      focus: ['async'],
    },
    {
      short: 'Bigger',
      title: 'Bigger data: SQLite or MMKV',
      body: [
        'For lots of records you want to query (offline catalogues, chat history), use SQLite, for example expo-sqlite or op-sqlite.',
        'For very fast synchronous key-value reads (feature flags, session data), MMKV built on JSI is many times faster than AsyncStorage.',
      ],
      idea: 'Relational or queried data → SQLite. Hot key-value reads → MMKV.',
      show: ['db'],
      flows: [{ path: ['comp', 'db'], color: 'ipc', back: true, label: 'SELECT …' }],
      focus: ['db'],
    },
    {
      short: 'Secrets',
      title: 'Secrets go in the Keystore',
      body: [
        'Auth tokens and passwords must not sit in plain storage: on a rooted phone or in a backup, they can be read.',
        'SecureStore libraries (expo-secure-store, react-native-keychain) encrypt values with keys held by the Android Keystore, often in hardware.',
      ],
      idea: 'Tokens → SecureStore / Keystore. Never AsyncStorage.',
      code: { lang: 'js', text: `await SecureStore.setItemAsync('token', accessToken);` },
      show: ['secure'],
      flows: [{ path: ['comp', 'secure'], color: 'ipc', label: 'encrypted' }],
      focus: ['secure'],
    },
  ],
  quiz: [
    {
      q: 'Where should an auth token be stored?',
      options: ['AsyncStorage', 'A global variable', 'SecureStore / Android Keystore', 'In the URL'],
      answer: 2,
      why: 'Only the Keystore-backed store encrypts it properly.',
    },
    {
      q: 'What does a query cache like TanStack Query give you?',
      options: ['Faster JavaScript', 'Caching, deduping, retries and background refresh of server data', 'A database', 'Push notifications'],
      answer: 1,
      why: 'It manages server data as a cache keyed by query.',
    },
    {
      q: 'AsyncStorage stores values as…',
      options: ['Objects', 'Strings', 'Binary blobs', 'SQL rows'],
      answer: 1,
      why: 'Serialise objects with JSON.stringify and parse them back.',
    },
  ],
};

const ship = {
  id: 'build-ship',
  title: 'Building and Shipping an APK',
  summary: 'From your JavaScript to an app on someone\'s phone.',
  minutes: 8,
  level: 'Intermediate',
  goals: [
    'What Metro does',
    'Why Hermes bytecode starts faster',
    'Gradle, signing and AAB vs APK',
    'Over-the-air updates and their limits',
  ],
  legend: [
    { color: 'req', label: 'build step' },
    { color: 'res', label: 'delivery' },
    { color: 'event', label: 'OTA update' },
  ],
  scene: {
    nodes: {
      src: { at: [-7, 0], color: 'cyan', label: 'Your code', sub: 'JS / TS + assets' },
      metro: { at: [-3.5, -3.5], color: 'amber', label: 'Metro', sub: 'bundler' },
      hermes: { at: [0.5, -3.5], color: 'violet', label: 'Hermes compiler', sub: '→ bytecode (.hbc)' },
      gradle: { at: [0.5, 2.5], w: 1.8, d: 1.8, color: 'green', label: 'Gradle', sub: 'native build + signing' },
      aab: { kind: 'cyl', at: [4.5, 0], w: 1.3, h: 0.8, color: 'slate', label: 'app-release.aab', sub: 'signed bundle' },
      play: { at: [7.5, -3.5], color: 'rose', label: 'Play Store', sub: 'per-device APKs' },
      phone: { kind: 'phone', at: [8.5, 2.5], color: 'slate', label: 'User\'s phone' },
      ota: { at: [4.5, -6.5], w: 1.3, d: 1.3, h: 0.4, color: 'cyan', label: 'OTA update', sub: 'JS-only changes', hidden: true },
    },
    links: [['src', 'metro'], ['metro', 'hermes'], ['hermes', 'gradle'], ['gradle', 'aab'], ['aab', 'play'], ['play', 'phone'], ['ota', 'phone']],
  },
  steps: [
    {
      short: 'Bundle',
      title: 'Metro bundles your JavaScript',
      body: [
        'Metro starts at index.js, follows every import, transforms the code with Babel (JSX, TypeScript) and produces one bundle.',
        'In development Metro serves the bundle over HTTP and pushes changes instantly with Fast Refresh. For release it writes the bundle to a file.',
      ],
      idea: 'Metro = the bundler. Dev: a live server. Release: one file in the app.',
      flows: [{ path: ['src', 'metro'], color: 'req', label: 'imports' }],
      focus: ['metro'],
    },
    {
      short: 'Bytecode',
      title: 'Hermes compiles ahead of time',
      body: [
        'For release builds the bundle is compiled into Hermes bytecode on your build machine. The phone skips parsing JavaScript at startup and can memory-map the bytecode.',
        'The result is faster startup and lower memory use, which matters most on cheap phones.',
      ],
      idea: 'Parse and compile at build time, not on the user\'s phone.',
      flows: [{ path: ['metro', 'hermes'], color: 'req', label: 'bundle.js' }],
      focus: ['hermes'],
    },
    {
      short: 'Gradle',
      title: 'Gradle builds the Android app',
      body: [
        'Gradle compiles the Kotlin/Java code, links the C++ libraries (React Native, Hermes, your native modules), packages the bytecode and assets, then signs it with your upload key.',
        'Lose that key and you can\'t update the app easily, so back it up. Play App Signing holds the final signing key for you.',
      ],
      idea: 'Gradle turns everything into one signed bundle. Guard your keystore.',
      code: {
        lang: 'bash',
        text: `cd android
./gradlew bundleRelease   # → app/build/outputs/bundle/release/app-release.aab
./gradlew assembleRelease # → an .apk for sideloading / testing`,
      },
      flows: [{ path: ['hermes', 'gradle', 'aab'], color: 'req', label: 'package + sign' }],
      focus: ['gradle', 'aab'],
    },
    {
      short: 'Store',
      title: 'Play Store delivers optimised APKs',
      body: [
        'You upload an Android App Bundle (AAB), not an APK. Google Play splits it into APKs for each device\'s CPU architecture, screen density and language, so users download less.',
        'Ship to an internal or closed testing track first, then a staged rollout.',
      ],
      idea: 'Upload an AAB; Play builds smaller per-device APKs.',
      flows: [{ path: ['aab', 'play', 'phone'], color: 'res', label: 'install' }],
      focus: ['play', 'phone'],
    },
    {
      short: 'OTA',
      title: 'Over-the-air updates',
      body: [
        'Because most of your app is a JS bundle, a fix that only touches JS and assets can be downloaded at launch without a store release, for example with EAS Update.',
        'Changes to native code, permissions or native libraries still need a new store build. Store policies require OTA updates not to change the app\'s core purpose.',
      ],
      idea: 'OTA updates replace the JS bundle only. Native changes need the store.',
      show: ['ota'],
      flows: [{ path: ['ota', 'phone'], color: 'event', label: 'new bundle' }],
      focus: ['ota', 'phone'],
    },
  ],
  quiz: [
    {
      q: 'What does Metro do?',
      options: ['Compiles Kotlin', 'Bundles and transforms your JavaScript', 'Signs the APK', 'Uploads to Play'],
      answer: 1,
      why: 'Metro is React Native\'s JavaScript bundler.',
    },
    {
      q: 'Why does Hermes bytecode start faster?',
      options: ['It is smaller than an image', 'Parsing and compiling happened at build time', 'It runs on the GPU', 'It skips React'],
      answer: 1,
      why: 'The phone loads ready-made bytecode instead of parsing JS source.',
    },
    {
      q: 'You added a new native camera library. Can you ship it OTA?',
      options: ['Yes', 'No, native changes need a new store build', 'Only on Android 15', 'Only with Hermes disabled'],
      answer: 1,
      why: 'OTA updates can only replace JS and assets, not native code.',
    },
  ],
};

export default {
  id: 'real-apps',
  title: 'Real Apps',
  color: 'amber',
  lessons: [navigation, data, ship],
};
