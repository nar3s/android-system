// Chapter 2 — React Native under the hood.

const threads = {
  id: 'rn-threads',
  title: 'The Threads of a React Native App',
  summary: 'Your JavaScript, the native UI and layout each run on their own thread.',
  minutes: 9,
  level: 'Intermediate',
  goals: [
    'What runs on the JS thread vs the UI thread',
    'How a tap travels from native to JS and back',
    'Why a busy JS thread makes taps feel dead',
    'Running animations on the UI thread',
  ],
  legend: [
    { color: 'event', label: 'touch event' },
    { color: 'req', label: 'update' },
    { color: 'ipc', label: 'native call' },
    { color: 'res', label: 'pixels' },
  ],
  scene: {
    nodes: {
      you: { kind: 'person', at: [-7, 2.5], color: 'amber', label: 'you' },
      screen: { kind: 'phone', at: [-7, -3], color: 'slate', label: 'Screen' },
      ui: { at: [-2.5, 0], w: 1.8, d: 1.8, color: 'green', label: 'UI thread', sub: 'Android main thread' },
      js: { at: [2, -3.5], w: 1.8, d: 1.8, color: 'cyan', label: 'JS thread', sub: 'Hermes runs your code' },
      layout: { at: [2, 3.5], color: 'violet', label: 'Background thread', sub: 'Yoga computes layout' },
      native: { at: [6.5, 0], color: 'amber', label: 'Native modules', sub: 'camera, storage, sensors' },
    },
    links: [['you', 'ui'], ['ui', 'screen'], ['ui', 'js'], ['js', 'layout'], ['layout', 'ui'], ['js', 'native']],
  },
  steps: [
    {
      short: 'Overview',
      title: 'Two worlds in one app',
      body: [
        'A React Native app is a normal Android app with a JavaScript engine (Hermes) inside it. Your components, state and logic run on the JS thread.',
        'The real Android views live on the UI thread, just like in any native app. Layout is calculated by Yoga, a C++ Flexbox engine, often on a background thread.',
      ],
      idea: 'React decides what the UI should be (JS thread); Android draws it (UI thread).',
      focus: ['ui', 'js', 'layout'],
    },
    {
      short: 'Tap',
      title: 'A tap travels to JavaScript',
      body: [
        'Your finger touches a real Android view. The UI thread receives the touch, works out which React component it belongs to, and sends an event to the JS thread.',
        'Your onPress handler then runs in JavaScript.',
      ],
      idea: 'Touches start in native code and cross over to JS before your handler runs.',
      flows: [{ path: ['you', 'ui', 'js'], color: 'event', label: 'onPress' }],
      focus: ['ui', 'js'],
    },
    {
      short: 'Update',
      title: 'State change → new pixels',
      body: [
        'Your handler calls setState. React re-renders on the JS thread and produces a description of the new UI.',
        'Yoga turns the Flexbox styles into exact positions and sizes, and the UI thread updates the real Android views, which appear on the next frame.',
      ],
      idea: 'Tap → JS handler → React render → Yoga layout → native views → screen.',
      code: {
        lang: 'jsx',
        text: `function LikeButton() {
  const [liked, setLiked] = useState(false);
  return (
    <Pressable onPress={() => setLiked(!liked)}>
      <Text>{liked ? '♥ Liked' : '♡ Like'}</Text>
    </Pressable>
  );
}`,
      },
      flows: [{ path: ['js', 'layout', 'ui', 'screen'], color: 'req', label: 'new UI' }],
      focus: ['js', 'layout', 'ui'],
    },
    {
      short: 'Busy JS',
      title: 'When the JS thread is busy',
      body: [
        'Suppose a handler sorts 50,000 items. The JS thread is stuck for 300 ms. Native scrolling still works, because the UI thread is free, but taps queue up with no response.',
        'The performance monitor shows this as the JS FPS dropping while UI FPS stays at 60.',
      ],
      idea: 'A blocked JS thread doesn\'t freeze scrolling. It makes your app ignore input.',
      stats: [
        { label: 'UI FPS', value: '60' },
        { label: 'JS FPS', value: '0', tone: 'bad' },
      ],
      set: { js: { color: 'rose', sub: 'busy for 300 ms…' } },
      flows: [{ path: ['you', 'ui', 'js'], color: 'event', label: 'tap (waiting)' }],
      focus: ['js'],
    },
    {
      short: 'Animations',
      title: 'Animations on the UI thread',
      body: [
        'If every animation frame needed JavaScript, any JS hiccup would make it stutter. So animations can run entirely on the UI thread.',
        'With Animated, set useNativeDriver: true. With Reanimated, animation code runs as "worklets" on the UI thread.',
      ],
      idea: 'Run animations and gestures on the UI thread so a busy JS thread can\'t drop their frames.',
      code: {
        lang: 'js',
        text: `Animated.timing(opacity, {
  toValue: 1,
  duration: 250,
  useNativeDriver: true, // runs on the UI thread
}).start();`,
      },
      set: { js: { color: 'cyan', sub: 'Hermes runs your code' } },
      flows: [{ path: ['ui', 'screen'], color: 'res', label: 'frame' }, { path: ['ui', 'screen'], color: 'res', delay: 0.5 }],
      focus: ['ui', 'screen'],
    },
    {
      short: 'Native',
      title: 'Calling native modules',
      body: [
        'JavaScript can\'t open the camera itself. It calls a native module, written in Kotlin or C++, which uses the Android APIs and returns the result to JS.',
      ],
      idea: 'Anything platform-specific (camera, Bluetooth, files) goes through a native module.',
      flows: [{ path: ['js', 'native'], color: 'ipc', back: true, label: 'takePhoto()' }],
      focus: ['js', 'native'],
    },
  ],
  quiz: [
    {
      q: 'Where does your onPress handler run?',
      options: ['UI thread', 'JS thread', 'A new thread per tap', 'The GPU'],
      answer: 1,
      why: 'All of your React code, handlers included, runs on the JS thread.',
    },
    {
      q: 'The JS thread is busy for 1 second. What does the user notice?',
      options: ['Nothing', 'The app crashes', 'Taps don\'t respond, though native scrolling may still work', 'The screen goes black'],
      answer: 2,
      why: 'The UI thread is free, but JS can\'t handle events until it finishes.',
    },
    {
      q: 'How do you keep an animation smooth when JS is busy?',
      options: ['Use setTimeout', 'useNativeDriver: true or Reanimated worklets', 'Lower the frame rate', 'Use more state'],
      answer: 1,
      why: 'Both run the animation on the UI thread, independent of JS.',
    },
  ],
};

const bridge = {
  id: 'bridge-vs-jsi',
  title: 'The Bridge vs the New Architecture',
  summary: 'How JavaScript talks to native code: the old async bridge and its replacement, JSI.',
  minutes: 10,
  level: 'Intermediate',
  goals: [
    'How the old Bridge worked and why it was slow',
    'What JSI changes',
    'TurboModules and Fabric',
    'Where Codegen fits',
  ],
  legend: [
    { color: 'req', label: 'JSON message' },
    { color: 'ipc', label: 'direct call' },
    { color: 'res', label: 'reply' },
  ],
  scene: {
    nodes: {
      js: { at: [-6, 0], w: 1.8, d: 1.8, color: 'cyan', label: 'JavaScript', sub: 'Hermes' },
      bridge: { at: [0, 0], w: 2.8, d: 1.1, h: 0.4, color: 'amber', label: 'Bridge', sub: 'async JSON queue' },
      jsi: { at: [0, 0], w: 1.8, d: 1.8, color: 'violet', label: 'JSI', sub: 'C++ interface', hidden: true },
      native: { at: [6, 0], w: 1.8, d: 1.8, color: 'green', label: 'Native code', sub: 'Kotlin / Java / C++' },
      turbo: { at: [3.5, -4], color: 'amber', label: 'TurboModules', sub: 'loaded on first use', hidden: true },
      fabric: { at: [3.5, 4], color: 'rose', label: 'Fabric', sub: 'C++ renderer', hidden: true },
      codegen: { at: [-2.5, -4.5], w: 1.3, d: 1.3, h: 0.4, color: 'slate', label: 'Codegen', sub: 'typed specs → C++', hidden: true },
    },
    links: [
      ['js', 'bridge'], ['bridge', 'native'], ['js', 'jsi'], ['jsi', 'native'],
      ['jsi', 'turbo'], ['jsi', 'fabric'], ['codegen', 'turbo'],
    ],
  },
  steps: [
    {
      short: 'Bridge',
      title: 'The old way: the Bridge',
      body: [
        'Before the New Architecture, JS and native code could not call each other directly. Every call was turned into a JSON message, put in a queue, and sent across the "bridge" in batches.',
        'The native side parsed the JSON, did the work and sent a JSON reply back the same way.',
      ],
      idea: 'Bridge = serialise to JSON → queue → batch → parse. Always asynchronous.',
      flows: [{ path: ['js', 'bridge', 'native'], color: 'req', back: true, label: '{"module":"Camera"…}' }],
      focus: ['bridge'],
    },
    {
      short: 'Cost',
      title: 'Why it hurt',
      body: [
        'Serialising and copying every message costs time. Busy screens (fast scrolling, gestures, large lists) flooded the queue.',
        'Because everything was async, JS couldn\'t ask "how big is this view?" and get an answer in the same frame, which caused layout flicker.',
      ],
      idea: 'The cost wasn\'t one slow call. It was thousands of small async copies.',
      stats: [
        { label: 'Calls', value: 'async only', tone: 'bad' },
        { label: 'Data', value: 'copied as JSON', tone: 'bad' },
      ],
      flows: [
        { path: ['js', 'bridge', 'native'], color: 'req' },
        { path: ['js', 'bridge', 'native'], color: 'req', delay: 0.3 },
        { path: ['js', 'bridge', 'native'], color: 'req', delay: 0.6 },
        { path: ['native', 'bridge', 'js'], color: 'res', delay: 0.9 },
      ],
      focus: ['bridge'],
    },
    {
      short: 'JSI',
      title: 'JSI: calling native directly',
      body: [
        'JSI (JavaScript Interface) is a C++ API that lets the JS engine hold references to C++ objects and call their methods directly, synchronously when needed, with no JSON involved.',
        'Native modules and the renderer are exposed to JS through JSI.',
      ],
      idea: 'JSI replaces message passing with direct function calls.',
      hide: ['bridge'],
      show: ['jsi'],
      flows: [{ path: ['js', 'jsi', 'native'], color: 'ipc', back: true, label: 'direct call' }],
      focus: ['jsi'],
    },
    {
      short: 'TurboModules',
      title: 'TurboModules',
      body: [
        'Old native modules were all created at startup, even ones you never used. TurboModules are created lazily, the first time JS touches them, which helps startup time.',
        'They are called through JSI, so a method can even return a value synchronously.',
      ],
      idea: 'TurboModules = native modules built on JSI and loaded on demand.',
      show: ['turbo'],
      flows: [{ path: ['js', 'jsi', 'turbo'], color: 'ipc', label: 'first use → load' }],
      focus: ['turbo'],
    },
    {
      short: 'Fabric',
      title: 'Fabric: the new renderer',
      body: [
        'Fabric keeps the UI tree (the "shadow tree") in C++, where both JS and native can reach it. Layout can be measured synchronously when needed, so the flicker goes away.',
        'It also supports React\'s concurrent features, such as transitions and Suspense.',
      ],
      idea: 'Fabric = a shared C++ UI tree, synchronous layout when needed, and concurrent React.',
      show: ['fabric'],
      flows: [{ path: ['js', 'jsi', 'fabric', 'native'], color: 'req', label: 'commit' }],
      focus: ['fabric'],
    },
    {
      short: 'Codegen',
      title: 'Codegen: type-safe glue',
      body: [
        'You describe a module\'s interface in TypeScript or Flow. Codegen generates the C++ and Kotlin glue at build time, so JS and native agree on types and mismatches fail at build time, not at runtime.',
        'The New Architecture is the default since React Native 0.76.',
      ],
      idea: 'Write a typed spec once; Codegen writes the boilerplate on both sides.',
      code: {
        lang: 'ts',
        text: `// NativeBattery.ts — a TurboModule spec
export interface Spec extends TurboModule {
  getLevel(): number;          // synchronous!
  isCharging(): Promise<boolean>;
}
export default TurboModuleRegistry.getEnforcing<Spec>('Battery');`,
      },
      show: ['codegen'],
      flows: [{ path: ['codegen', 'turbo'], color: 'req', label: 'generated glue' }],
      focus: ['codegen', 'turbo'],
    },
  ],
  quiz: [
    {
      q: 'What was the main overhead of the old Bridge?',
      options: ['Hermes was slow', 'Every call was serialised to JSON, queued and handled asynchronously', 'It used the network', 'It ran on the GPU'],
      answer: 1,
      why: 'Serialising, copying and async batching made busy screens slow.',
    },
    {
      q: 'What does JSI allow that the Bridge couldn\'t?',
      options: ['Running Kotlin in JS', 'Direct, even synchronous, calls into native objects', 'Writing CSS', 'Multiple JS threads'],
      answer: 1,
      why: 'JS holds references to C++ host objects and calls them directly.',
    },
    {
      q: 'Why do TurboModules help startup time?',
      options: ['They are written in Rust', 'They are loaded lazily, on first use', 'They skip Hermes', 'They cache screenshots'],
      answer: 1,
      why: 'Only modules you actually use get initialised.',
    },
  ],
};

const render = {
  id: 'render-pipeline',
  title: 'From JSX to Android Views',
  summary: 'What really happens between returning JSX and pixels changing on screen.',
  minutes: 8,
  level: 'Intermediate',
  goals: [
    'Render vs commit vs mount',
    'What reconciliation (diffing) does',
    'Where layout is calculated',
    'Which Android view each component becomes',
  ],
  legend: [
    { color: 'req', label: 'tree' },
    { color: 'res', label: 'pixels' },
  ],
  scene: {
    nodes: {
      code: { at: [-7, -1], color: 'cyan', label: 'Your component', sub: 'returns JSX' },
      react: { at: [-2.5, -1], color: 'violet', label: 'React tree', sub: 'reconcile (diff)' },
      shadow: { at: [2, -1], color: 'amber', label: 'Shadow tree', sub: 'C++ · Yoga layout' },
      host: { at: [6.5, -1], color: 'green', label: 'Native views', sub: 'android.view.*' },
      screen: { kind: 'phone', at: [6.5, 4], color: 'slate', label: 'Screen' },
    },
    links: [['code', 'react'], ['react', 'shadow'], ['shadow', 'host'], ['host', 'screen']],
  },
  steps: [
    {
      short: 'Render',
      title: 'Render: call your function',
      body: [
        'When state changes, React calls your component function. The JSX it returns is just plain JavaScript objects describing what you want: no views exist yet.',
      ],
      idea: 'JSX is a description, not a view. <View> compiles to a plain object.',
      code: {
        lang: 'jsx',
        text: `function Price({ amount }) {
  return (
    <View style={{ padding: 12 }}>
      <Text>{amount} €</Text>
    </View>
  );
}`,
      },
      flows: [{ path: ['code', 'react'], color: 'req', label: 'elements' }],
      focus: ['code'],
    },
    {
      short: 'Diff',
      title: 'Reconcile: what changed?',
      body: [
        'React compares the new description with the previous one. If only the price text changed, only that difference continues down the pipeline. Everything else is left alone.',
        'This is why `key` matters in lists: it tells React which item is which between renders.',
      ],
      idea: 'Rendering is cheap-ish; React only sends the differences onward.',
      flows: [{ path: ['code', 'react'], color: 'req' }],
      focus: ['react'],
    },
    {
      short: 'Layout',
      title: 'Commit: shadow tree and layout',
      body: [
        'The changes are committed to the shadow tree, a C++ mirror of your UI. Yoga reads your Flexbox styles and computes the exact x, y, width and height of every node.',
        'This happens off the main thread, so heavy layout doesn\'t block drawing.',
      ],
      idea: 'Your styles become numbers in the shadow tree before any Android view is touched.',
      flows: [{ path: ['react', 'shadow'], color: 'req', label: 'commit' }],
      focus: ['shadow'],
    },
    {
      short: 'Mount',
      title: 'Mount: real Android views',
      body: [
        'Finally the UI thread creates or updates the actual Android views: a <View> becomes a ViewGroup, a <Text> becomes a TextView-based view, an <Image> an ImageView-based view.',
        'They are real native views, which is why React Native apps feel native.',
      ],
      idea: '<View> → ViewGroup · <Text> → TextView · <Image> → ImageView · <ScrollView> → ScrollView.',
      flows: [{ path: ['shadow', 'host', 'screen'], color: 'res', label: 'mount' }],
      focus: ['host', 'screen'],
    },
    {
      short: 'Recap',
      title: 'The full pipeline',
      body: [
        'Render (JS thread) → Reconcile (JS thread) → Commit + layout (background) → Mount (UI thread).',
        'If an update feels slow, find which stage is slow: too many re-renders, expensive layout, or too many native views.',
      ],
      idea: 'Render → diff → layout → mount. Optimise the stage that is actually slow.',
      flows: [{ path: ['code', 'react', 'shadow', 'host', 'screen'], color: 'req' }],
    },
  ],
  quiz: [
    {
      q: 'What does your component function return?',
      options: ['Android View objects', 'A description of the UI as plain JS objects', 'Pixels', 'A C++ shadow node'],
      answer: 1,
      why: 'JSX creates React elements, plain objects. Views are created later, during mount.',
    },
    {
      q: 'Who calculates where each element goes on screen?',
      options: ['Android\'s ConstraintLayout', 'Yoga, in the shadow tree', 'Hermes', 'The GPU'],
      answer: 1,
      why: 'Yoga is the Flexbox layout engine used by React Native.',
    },
    {
      q: 'What does a <Text> become on Android?',
      options: ['A WebView', 'A TextView-based native view', 'A canvas drawing', 'An image'],
      answer: 1,
      why: 'React Native renders real native views.',
    },
  ],
};

export default {
  id: 'rn-internals',
  title: 'React Native Internals',
  color: 'cyan',
  lessons: [threads, bridge, render],
};
