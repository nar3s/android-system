// Chapter 7 — Performance & reliability.

const startup = {
  id: 'startup-performance',
  title: 'Measuring and Speeding Up Startup',
  summary: 'Measure startup properly, then make it faster with Baseline Profiles and lazy init.',
  minutes: 10,
  level: 'Advanced',
  goals: [
    'TTID vs TTFD, and how to report them',
    'Measuring with Macrobenchmark, not a stopwatch',
    'Baseline Profiles and why they help',
    'Deferring initialisation and the splash screen',
  ],
  legend: [
    { color: 'req', label: 'startup work' },
    { color: 'ipc', label: 'measurement' },
    { color: 'res', label: 'frame' },
  ],
  scene: {
    nodes: {
      bench: { at: [-6.5, -3], color: 'violet', label: 'Macrobenchmark', sub: 'runs on a real device' },
      process: { at: [-2.5, 0], w: 1.8, d: 1.8, color: 'green', label: 'App process', sub: 'Application.onCreate' },
      sdks: { at: [-6.5, 3.5], color: 'rose', label: '5 SDK inits', sub: 'analytics, ads, crash…' },
      ttid: { kind: 'phone', at: [2, -3.5], color: 'slate', label: 'First frame', sub: 'TTID' },
      ttfd: { kind: 'phone', at: [5.5, -0.5], color: 'slate', label: 'Content shown', sub: 'TTFD' },
      profile: { at: [2, 4], color: 'amber', label: 'Baseline Profile', sub: 'hot methods, pre-compiled', hidden: true },
    },
    links: [['bench', 'process'], ['sdks', 'process'], ['process', 'ttid'], ['ttid', 'ttfd'], ['profile', 'process']],
  },
  steps: [
    {
      short: 'Two numbers',
      title: 'TTID and TTFD',
      body: [
        'Time to initial display (TTID) is when the first frame appears; Android logs it as "Displayed". Time to full display (TTFD) is when the screen shows real content, not just a spinner. Only your app knows when that is, so you call reportFullyDrawn().',
        'Users feel TTFD. Optimising only TTID by showing an empty screen sooner doesn\'t help them.',
      ],
      idea: 'Track both: TTID (first frame) and TTFD (useful content, via reportFullyDrawn).',
      code: {
        lang: 'kotlin',
        text: `// Compose: report once the feed has data
ReportDrawnWhen { feed.isNotEmpty() }

// Views
viewModel.feed.observe(this) { if (it.isNotEmpty()) reportFullyDrawn() }`,
      },
      flows: [{ path: ['process', 'ttid', 'ttfd'], color: 'res', label: 'frames' }],
      focus: ['ttid', 'ttfd'],
    },
    {
      short: 'Measure',
      title: 'Measure with Macrobenchmark',
      body: [
        'Startup varies a lot between runs, devices and builds. Macrobenchmark installs a release-like build on a real device, kills it, cold-starts it many times and reports the median and spread.',
        'Measure on a mid-range phone. Your flagship dev device hides problems.',
      ],
      idea: 'Startup numbers mean nothing without many runs on a realistic device in a release build.',
      code: {
        lang: 'kotlin',
        text: `@Test fun coldStartup() = benchmarkRule.measureRepeated(
    packageName = "com.example.shop",
    metrics = listOf(StartupTimingMetric()),
    iterations = 10,
    startupMode = StartupMode.COLD,
) { pressHome(); startActivityAndWait() }`,
      },
      stats: [
        { label: 'timeToInitialDisplay', value: 'median 812 ms' },
        { label: 'timeToFullDisplay', value: 'median 1,430 ms', tone: 'bad' },
      ],
      flows: [{ path: ['bench', 'process', 'ttid', 'ttfd'], color: 'ipc', label: 'cold start × 10' }],
      focus: ['bench'],
    },
    {
      short: 'Lazy init',
      title: 'Stop doing everything up front',
      body: [
        'The most common startup problem is Application.onCreate initialising every SDK before the first frame. Most of them aren\'t needed for the first screen.',
        'Initialise lazily on first use, after the first frame, or in the background. The App Startup library and Hilt\'s Lazy<T> help.',
      ],
      idea: 'Nothing should run before the first frame unless the first frame needs it.',
      code: {
        lang: 'kotlin',
        text: `override fun onCreate() {
    super.onCreate()
    CrashReporter.init(this)                 // needed early: keep
    appScope.launch(Dispatchers.Default) {   // everything else: later
        Analytics.init(this@ShopApp)
        Ads.init(this@ShopApp)
    }
}`,
      },
      stats: [{ label: 'onCreate', value: '420 ms → 60 ms' }],
      flows: [{ path: ['sdks', 'process'], color: 'req', label: 'deferred' }],
      focus: ['sdks', 'process'],
    },
    {
      short: 'Baseline Profiles',
      title: 'Baseline Profiles: pre-compile hot code',
      body: [
        'On a fresh install, ART interprets or JIT-compiles your code at first, which is slow. A Baseline Profile lists the classes and methods used during startup and key journeys, so they are compiled to machine code at install time.',
        'Google reports around 30% faster startup and smoother first scrolls. Libraries like Compose ship their own profiles; you generate one for your app.',
      ],
      idea: 'Baseline Profiles tell ART what to compile ahead of time for the paths users hit first.',
      code: {
        lang: 'kotlin',
        text: `@Test fun generate() = baselineProfileRule.collect("com.example.shop") {
    pressHome()
    startActivityAndWait()
    device.findObject(By.res("feed")).fling(Direction.DOWN)
}`,
      },
      show: ['profile'],
      flows: [{ path: ['profile', 'process'], color: 'req', label: 'AOT at install' }],
      focus: ['profile'],
    },
    {
      short: 'Splash',
      title: 'The splash screen is not a fix',
      body: [
        'Since Android 12, every app gets a system splash screen. Use the SplashScreen API to keep it up while essential data loads, but never to hide slow startup or to show a logo for an extra 2 seconds.',
        'Shorter real work beats a prettier wait.',
      ],
      idea: 'Use the splash screen API to bridge essential loading, never to mask slow init.',
      code: {
        lang: 'kotlin',
        text: `installSplashScreen().setKeepOnScreenCondition { !viewModel.isReady.value }`,
      },
      flows: [{ path: ['process', 'ttid', 'ttfd'], color: 'res' }],
    },
  ],
  quiz: [
    {
      q: 'How does Android know your screen is "fully drawn"?',
      options: ['It detects images loading', 'Your app calls reportFullyDrawn() (or ReportDrawnWhen)', 'After 2 seconds', 'When onResume returns'],
      answer: 1,
      why: 'Only the app knows when real content is visible.',
    },
    {
      q: 'What does a Baseline Profile do?',
      options: ['Shrinks the APK', 'Lists hot code so ART compiles it ahead of time', 'Profiles memory', 'Adds a splash screen'],
      answer: 1,
      why: 'Pre-compiling startup paths avoids slow interpretation on first launch.',
    },
    {
      q: 'Which device should you benchmark startup on?',
      options: ['The fastest flagship', 'An emulator', 'A realistic mid-range phone, release build', 'Any debug build'],
      answer: 2,
      why: 'Debug builds and fast phones hide the problems your users actually hit.',
    },
  ],
};

const jank = {
  id: 'jank-perfetto',
  title: 'Finding Jank with Perfetto',
  summary: 'Follow a frame through the rendering pipeline and read a trace to see why it was late.',
  minutes: 10,
  level: 'Advanced',
  goals: [
    'The frame pipeline: UI thread, RenderThread, GPU, SurfaceFlinger',
    'Capturing and reading a Perfetto trace',
    'Adding your own trace sections',
    'Common causes of jank',
  ],
  legend: [
    { color: 'req', label: 'frame work' },
    { color: 'res', label: 'on screen' },
    { color: 'bad', label: 'late frame' },
  ],
  scene: {
    nodes: {
      vsync: { at: [-6.5, -2], color: 'slate', label: 'Vsync', sub: 'every 16.6 / 8.3 ms' },
      ui: { at: [-3, 1], w: 1.8, d: 1.8, color: 'green', label: 'UI thread', sub: 'input · measure · layout · record' },
      render: { at: [1, -2], w: 1.8, d: 1.8, color: 'cyan', label: 'RenderThread', sub: 'turns drawing into GPU commands' },
      gpu: { at: [5, 1], color: 'violet', label: 'GPU' },
      sf: { at: [5, -5], color: 'amber', label: 'SurfaceFlinger', sub: 'composes all windows' },
      trace: { at: [-3, 6], w: 2.2, d: 1.2, h: 0.3, color: 'rose', label: 'Perfetto trace', sub: 'what each thread did, per ms', hidden: true },
    },
    links: [['vsync', 'ui'], ['ui', 'render'], ['render', 'gpu'], ['gpu', 'sf'], ['ui', 'trace']],
  },
  steps: [
    {
      short: 'Pipeline',
      title: 'How a frame is made',
      body: [
        'On each vsync, the UI thread handles input and animations, measures and lays out views or composables, then records what to draw. The RenderThread turns that recording into GPU commands. The GPU renders, and SurfaceFlinger composes your window with the status bar and others onto the display.',
        'All of that has to finish before the next deadline.',
      ],
      idea: 'A frame passes through UI thread → RenderThread → GPU → SurfaceFlinger. Any stage can be the slow one.',
      flows: [{ path: ['vsync', 'ui', 'render', 'gpu', 'sf'], color: 'req', label: 'frame' }],
      focus: ['ui', 'render'],
    },
    {
      short: 'Late frame',
      title: 'What jank looks like',
      body: [
        'When a stage takes too long, the frame misses its vsync and the previous frame stays on screen twice. During a scroll, that is the stutter users notice.',
        'Profile GPU Rendering, or JankStats in code, tells you that frames are late. A trace tells you why.',
      ],
      idea: 'Counters show that you have jank; traces show where it comes from.',
      stats: [{ label: 'Frame 482', value: '31 ms', tone: 'bad' }],
      set: { ui: { color: 'rose', sub: 'took 27 ms' } },
      flows: [{ path: ['vsync', 'ui'], color: 'bad', label: 'missed deadline' }],
      focus: ['ui'],
    },
    {
      short: 'Trace',
      title: 'Capture a Perfetto trace',
      body: [
        'Record a trace with System Tracing in developer options, Android Studio\'s profiler or adb, then open it at ui.perfetto.dev. Each thread is a row and each slice is a piece of work, such as Choreographer#doFrame, RV OnBindView or Compose:recompose.',
        'Find the long doFrame slice and look at what is underneath it.',
      ],
      idea: 'In Perfetto, find the long frame, then drill into the slices below it on the UI thread.',
      code: {
        lang: 'bash',
        text: `# record 10 s of a release build while you scroll
adb shell perfetto -o /data/misc/perfetto-traces/trace.pftrace -t 10s \\
  sched freq gfx view am wm dalvik
adb pull /data/misc/perfetto-traces/trace.pftrace`,
      },
      show: ['trace'],
      flows: [{ path: ['ui', 'trace'], color: 'req', label: 'record' }],
      focus: ['trace'],
    },
    {
      short: 'Own sections',
      title: 'Label your own code',
      body: [
        'System slices show framework work, but your code is just one long anonymous block. Wrap important work in trace sections so it shows up by name.',
        'Sections cost almost nothing when tracing is off, so you can leave them in.',
      ],
      idea: 'Add trace("name") { } around your expensive code so traces explain themselves.',
      code: {
        lang: 'kotlin',
        text: `fun bind(item: Product) = trace("ProductRow.bind") {
    title.text = item.title
    price.text = formatter.format(item.price)   // was 4 ms: cache it!
}`,
      },
      flows: [{ path: ['ui', 'trace'], color: 'req', label: 'ProductRow.bind' }],
      focus: ['ui', 'trace'],
    },
    {
      short: 'Causes',
      title: 'The usual suspects',
      body: [
        'Most jank comes from: work on the main thread (I/O, JSON parsing, formatting), too many layout passes (nested weights or a deep hierarchy), unstable Compose parameters causing extra recompositions, image decoding at full size, and memory churn that triggers GC.',
        'Fix the biggest slice first, then measure again.',
      ],
      idea: 'Fix the longest slice, re-measure, repeat. Don\'t optimise what the trace doesn\'t show.',
      set: { ui: { color: 'green', sub: 'input · measure · layout · record' } },
      flows: [{ path: ['vsync', 'ui', 'render', 'gpu', 'sf'], color: 'res' }],
    },
  ],
  quiz: [
    {
      q: 'Which thread turns recorded drawing into GPU commands?',
      options: ['UI thread', 'RenderThread', 'Binder thread', 'JS thread'],
      answer: 1,
      why: 'Since Android 5 the RenderThread handles GPU work, separate from the UI thread.',
    },
    {
      q: 'JankStats shows 8% slow frames. Next step?',
      options: ['Rewrite in Compose', 'Capture a trace and find the long slices', 'Buy a faster phone', 'Disable animations'],
      answer: 1,
      why: 'Counters show the problem exists; a trace shows the cause.',
    },
    {
      q: 'Why add trace("…") sections to your code?',
      options: ['They speed it up', 'So your own work appears by name in traces', 'Play Store requires them', 'They log errors'],
      answer: 1,
      why: 'Without them, your code is an unlabelled block inside framework slices.',
    },
  ],
};

const memory = {
  id: 'memory-leaks',
  title: 'Memory, Leaks and the Low-Memory Killer',
  summary: 'Why a leaked Activity hurts, how to find it, and how Android decides which app to kill.',
  minutes: 10,
  level: 'Advanced',
  goals: [
    'How garbage collection decides what to keep',
    'Classic ways to leak an Activity',
    'Finding leaks with LeakCanary and heap dumps',
    'Process priority and onTrimMemory',
  ],
  legend: [
    { color: 'req', label: 'reference' },
    { color: 'bad', label: 'leak' },
    { color: 'event', label: 'system signal' },
  ],
  scene: {
    nodes: {
      root: { at: [-6.5, -2], color: 'slate', label: 'GC root', sub: 'static fields, threads' },
      singleton: { at: [-2.5, -4.5], color: 'amber', label: 'LocationManager', sub: 'app-wide singleton' },
      activity: { at: [1.5, -1.5], w: 1.8, d: 1.8, color: 'cyan', label: 'ProductActivity', sub: 'destroyed' },
      views: { kind: 'cyl', at: [5.5, -1.5], color: 'cyan', label: 'Views + bitmaps', sub: '~20 MB' },
      leakcanary: { at: [-2.5, 2.5], color: 'violet', label: 'LeakCanary', sub: 'watches destroyed objects', hidden: true },
      lmk: { at: [2, 5], w: 1.8, d: 1.8, color: 'rose', label: 'lmkd', sub: 'low-memory killer', hidden: true },
    },
    links: [['root', 'singleton'], ['singleton', 'activity'], ['activity', 'views'], ['leakcanary', 'activity'], ['lmk', 'activity']],
  },
  steps: [
    {
      short: 'GC',
      title: 'What the garbage collector keeps',
      body: [
        'ART\'s garbage collector keeps every object that can be reached from a GC root: static fields, running threads, local variables on the stack. Anything unreachable is freed.',
        'So a "leak" in Kotlin isn\'t forgotten memory. It\'s an object you\'re done with that something long-lived still points to.',
      ],
      idea: 'Reachable from a root = kept. A leak is an unwanted reference from something long-lived.',
      flows: [{ path: ['root', 'singleton'], color: 'req', label: 'reference' }],
      focus: ['root', 'singleton'],
    },
    {
      short: 'Leak',
      title: 'Leaking an Activity',
      body: [
        'The Activity registered itself as a listener with an app-wide singleton and never unregistered. After rotation the old Activity is destroyed, but the singleton still points to it, and to its whole view tree and bitmaps.',
        'Rotate five times and five copies are held. Eventually: OutOfMemoryError.',
      ],
      idea: 'Anything you register in onStart/onCreate must be unregistered in onStop/onDestroy.',
      code: {
        lang: 'kotlin',
        text: `override fun onStart() { super.onStart(); LocationManager.addListener(this) }
override fun onStop()  { LocationManager.removeListener(this); super.onStop() } // ← the fix

// Other classics: a static/companion field holding a Context or View,
// a GlobalScope coroutine capturing the Activity, an inner Handler class.`,
      },
      stats: [{ label: 'Retained', value: '5 × 20 MB', tone: 'bad' }],
      flows: [{ path: ['root', 'singleton', 'activity', 'views'], color: 'bad', label: 'still reachable' }],
      focus: ['activity', 'views'],
    },
    {
      short: 'LeakCanary',
      title: 'LeakCanary finds the chain',
      body: [
        'Add LeakCanary to debug builds. It watches Activities, Fragments, ViewModels and Views after they are destroyed. If one is still in memory a few seconds later, it dumps the heap and shows the exact reference chain that keeps it alive.',
        'For other questions, such as what uses all the memory, take a heap dump in Android Studio\'s Memory Profiler.',
      ],
      idea: 'LeakCanary turns "memory grows" into "this field in this class keeps it alive".',
      code: {
        lang: 'kotlin',
        text: `dependencies {
    debugImplementation("com.squareup.leakcanary:leakcanary-android:2.14")
}
// That's it: no code needed. Rotate, navigate, wait for the notification.`,
      },
      show: ['leakcanary'],
      flows: [{ path: ['leakcanary', 'activity'], color: 'event', label: 'retained?' }],
      focus: ['leakcanary'],
    },
    {
      short: 'LMK',
      title: 'The low-memory killer',
      body: [
        'When the whole device runs low on memory, lmkd kills processes in order of importance: cached apps in the background first, then services, then visible apps, and the foreground app last.',
        'Big apps get killed sooner and more often, and users come back to a cold start. Lower memory use means your app survives in the background longer.',
      ],
      idea: 'Android kills background apps under memory pressure. Smaller apps are killed less.',
      show: ['lmk'],
      flows: [{ path: ['lmk', 'activity'], color: 'bad', label: 'kill (cached)' }],
      focus: ['lmk'],
    },
    {
      short: 'Trim',
      title: 'Give memory back',
      body: [
        'onTrimMemory tells you when to shrink. On TRIM_MEMORY_UI_HIDDEN your UI is gone, so release image caches and view-related memory. Under pressure, release more.',
        'Decode images at display size, not full resolution: Coil and Glide do this for you. A 4000×3000 photo is 48 MB as a bitmap.',
      ],
      idea: 'Release caches in onTrimMemory and always decode bitmaps at the size you show them.',
      code: {
        lang: 'kotlin',
        text: `override fun onTrimMemory(level: Int) {
    super.onTrimMemory(level)
    if (level >= TRIM_MEMORY_UI_HIDDEN) imageLoader.memoryCache?.clear()
}`,
      },
      flows: [{ path: ['lmk', 'activity'], color: 'event', label: 'onTrimMemory' }],
      focus: ['activity'],
    },
  ],
  quiz: [
    {
      q: 'What is a memory leak in a garbage-collected app?',
      options: ['Memory never allocated', 'An object you no longer need that is still reachable from a GC root', 'A crash', 'Too many threads'],
      answer: 1,
      why: 'GC only frees unreachable objects; an unwanted reference keeps it alive.',
    },
    {
      q: 'Which process does the low-memory killer kill first?',
      options: ['The foreground app', 'A visible app', 'Cached background apps', 'system_server'],
      answer: 2,
      why: 'Least important processes go first; the foreground app is killed last.',
    },
    {
      q: 'Where should LeakCanary be added?',
      options: ['implementation (all builds)', 'debugImplementation', 'Only on CI', 'In the manifest'],
      answer: 1,
      why: 'It dumps the heap and pauses the app, which is fine in debug, not for users.',
    },
  ],
};

const anr = {
  id: 'anr-debugging',
  title: 'ANRs: Why They Happen and How to Fix Them',
  summary: 'The timeouts behind "App isn\'t responding", and how to find the cause in production.',
  minutes: 9,
  level: 'Advanced',
  goals: [
    'Which timeouts trigger an ANR',
    'The usual causes: I/O, locks, Binder',
    'Reading ANR traces from production',
    'Play Console thresholds',
  ],
  legend: [
    { color: 'event', label: 'input' },
    { color: 'bad', label: 'blocked' },
    { color: 'ipc', label: 'report' },
  ],
  scene: {
    nodes: {
      you: { kind: 'person', at: [-6.5, 0], color: 'amber', label: 'you' },
      main: { at: [-2.5, 0], w: 1.8, d: 1.8, color: 'green', label: 'Main thread' },
      lock: { at: [1.5, -3.5], color: 'rose', label: 'synchronized(cache)', sub: 'held by a worker', hidden: true },
      binder: { at: [1.5, 3.5], color: 'violet', label: 'Binder call', sub: 'another process', hidden: true },
      system: { at: [5.5, 0], color: 'slate', label: 'system_server', sub: 'watches timeouts' },
      play: { at: [5.5, -5], color: 'amber', label: 'Play Console', sub: 'Android vitals', hidden: true },
    },
    links: [['you', 'main'], ['main', 'lock'], ['main', 'binder'], ['main', 'system'], ['system', 'play']],
  },
  steps: [
    {
      short: 'Timeouts',
      title: 'What counts as "not responding"',
      body: [
        'system_server starts a timer whenever it gives your app something to do. If an input event isn\'t handled within 5 seconds, or a BroadcastReceiver\'s onReceive doesn\'t return within about 10 seconds, it declares an ANR and may show the "isn\'t responding" dialog.',
        'Services and foreground-service starts have their own deadlines.',
      ],
      idea: 'ANR = the main thread didn\'t answer the system in time (5 s for input).',
      stats: [
        { label: 'Input', value: '5 s' },
        { label: 'Broadcast', value: '~10 s' },
      ],
      flows: [{ path: ['you', 'main'], color: 'event', label: 'tap' }, { path: ['system', 'main'], color: 'event', delay: 0.4, label: 'timer' }],
      focus: ['main', 'system'],
    },
    {
      short: 'Locks',
      title: 'It isn\'t always slow code',
      body: [
        'Many ANRs show the main thread doing nothing, just waiting. A worker thread holds a lock (synchronized, a Mutex, a database transaction) and the main thread needs the same lock for a quick read.',
        'Another classic: SharedPreferences.apply() queues disk writes that the system waits on during onStop. Migrate to DataStore.',
      ],
      idea: 'Never take a lock on the main thread that a background thread might hold for long.',
      show: ['lock'],
      set: { main: { color: 'rose', sub: 'waiting for lock…' } },
      flows: [{ path: ['main', 'lock'], color: 'bad', label: 'blocked' }],
      focus: ['main', 'lock'],
    },
    {
      short: 'Binder',
      title: 'Hidden cross-process calls',
      body: [
        'Some innocent-looking calls are synchronous Binder calls into another process: querying a ContentProvider, some PackageManager or AccountManager methods, reading certain system settings. If that process is busy, your main thread waits.',
        'Traces show these as binder transactions on the main thread.',
      ],
      idea: 'Treat cross-process calls (ContentResolver, PackageManager…) like I/O: off the main thread.',
      show: ['binder'],
      flows: [{ path: ['main', 'binder'], color: 'bad', back: true, backColor: 'bad', label: 'query()' }],
      focus: ['binder'],
    },
    {
      short: 'Traces',
      title: 'Find out from production',
      body: [
        'ANRs mostly happen on users\' slow, busy phones, not yours. Since Android 11, ApplicationExitInfo tells you on the next launch that the last process died from an ANR, with the thread dump. Crash reporters and Play Console collect these too.',
        'Read the main thread\'s stack in the dump: it shows exactly what it was doing or waiting for.',
      ],
      idea: 'The main thread\'s stack in the ANR trace is the answer. Collect it from production.',
      code: {
        lang: 'kotlin',
        text: `val am = getSystemService(ActivityManager::class.java)
am.getHistoricalProcessExitReasons(packageName, 0, 5)
    .filter { it.reason == ApplicationExitInfo.REASON_ANR }
    .forEach { upload(it.traceInputStream?.bufferedReader()?.readText()) }`,
      },
      set: { main: { color: 'green', sub: undefined } },
      hide: ['lock', 'binder'],
      show: ['play'],
      flows: [{ path: ['system', 'play'], color: 'ipc', label: 'ANR report' }],
      focus: ['play'],
    },
    {
      short: 'Vitals',
      title: 'Play Console cares too',
      body: [
        'Google Play tracks your user-perceived ANR rate and crash rate. Above the "bad behavior" thresholds (about 0.47% of daily users for ANRs and 1.09% for crashes), your app can be shown less prominently and get warnings on its store listing.',
        'Treat ANRs like crashes: track them, triage the top clusters, fix them.',
      ],
      idea: 'ANR rate is a ranked quality metric on Play. Keep it well under 0.47%.',
      stats: [
        { label: 'ANR threshold', value: '0.47%' },
        { label: 'Crash threshold', value: '1.09%' },
      ],
      flows: [{ path: ['system', 'play'], color: 'ipc' }],
      focus: ['play'],
    },
  ],
  quiz: [
    {
      q: 'How long can an input event go unhandled before an ANR?',
      options: ['1 s', '5 s', '30 s', 'Forever'],
      answer: 1,
      why: 'The input dispatch timeout is 5 seconds.',
    },
    {
      q: 'An ANR trace shows the main thread "waiting to lock" a monitor. Likely cause?',
      options: ['Slow GPU', 'A background thread holds a lock the main thread needs', 'Too many views', 'Low battery'],
      answer: 1,
      why: 'Lock contention is a very common ANR cause, even with no slow code on main.',
    },
    {
      q: 'Which API reports a previous ANR on the next app launch (Android 11+)?',
      options: ['StrictMode', 'ApplicationExitInfo', 'JankStats', 'WorkManager'],
      answer: 1,
      why: 'getHistoricalProcessExitReasons returns exit reasons, including ANR traces.',
    },
  ],
};

const background = {
  id: 'background-work',
  title: 'Background Work and Battery',
  summary: 'What Android allows in the background today, and which tool to use for each job.',
  minutes: 10,
  level: 'Advanced',
  goals: [
    'Doze and App Standby buckets',
    'WorkManager for deferrable, guaranteed work',
    'Foreground services and their types',
    'Exact alarms and high-priority push',
  ],
  legend: [
    { color: 'req', label: 'work' },
    { color: 'event', label: 'wake-up' },
    { color: 'bad', label: 'restricted' },
  ],
  scene: {
    nodes: {
      app: { at: [-6, 0], w: 1.8, d: 1.8, color: 'green', label: 'Your app', sub: 'in the background' },
      os: { at: [-2, -3.5], w: 1.8, d: 1.8, color: 'slate', label: 'Doze & Standby', sub: 'batches background work' },
      wm: { at: [2, -3.5], color: 'violet', label: 'WorkManager', sub: 'deferrable, guaranteed', hidden: true },
      fgs: { at: [2, 2.5], color: 'amber', label: 'Foreground service', sub: 'visible notification', hidden: true },
      fcm: { at: [-2, 5], color: 'cyan', label: 'FCM push', sub: 'server wakes the app', hidden: true },
      server: { kind: 'cyl', at: [6, -0.5], color: 'slate', label: 'Server' },
    },
    links: [['app', 'os'], ['os', 'wm'], ['wm', 'server'], ['app', 'fgs'], ['fgs', 'server'], ['fcm', 'app']],
  },
  steps: [
    {
      short: 'Limits',
      title: 'The background is rationed',
      body: [
        'To save battery, Android limits background apps. In Doze (screen off, still), network and jobs are paused except in short maintenance windows. App Standby buckets (active, working set, frequent, rare, restricted) limit how often each app\'s jobs and alarms may run, based on how recently it was used.',
        'Background threads and services can be stopped at any time once the app leaves the screen.',
      ],
      idea: 'In the background, assume you get to run later, not now, and pick the right API.',
      flows: [{ path: ['app', 'os'], color: 'bad', label: 'deferred' }],
      focus: ['os'],
    },
    {
      short: 'WorkManager',
      title: 'WorkManager for work that must happen',
      body: [
        'Uploading a photo, syncing a cart, sending logs: work that must finish eventually, even if the app is closed or the phone restarts. WorkManager stores it, runs it when constraints are met (network, charging), retries with backoff, and respects Doze for you.',
      ],
      idea: 'Deferrable but guaranteed → WorkManager. It survives process death and reboots.',
      code: {
        lang: 'kotlin',
        text: `val upload = OneTimeWorkRequestBuilder<UploadWorker>()
    .setConstraints(Constraints(requiredNetworkType = NetworkType.UNMETERED))
    .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.SECONDS)
    .build()
WorkManager.getInstance(ctx).enqueueUniqueWork("upload-42", ExistingWorkPolicy.KEEP, upload)`,
      },
      show: ['wm'],
      flows: [{ path: ['app', 'os', 'wm', 'server'], color: 'req', label: 'upload' }],
      focus: ['wm'],
    },
    {
      short: 'Foreground',
      title: 'Foreground services for work the user sees',
      body: [
        'Ongoing work the user knows about (music playback, navigation, a workout, an active call) runs in a foreground service with a visible notification.',
        'Android 14 requires a declared foregroundServiceType (mediaPlayback, location, dataSync…) with matching permissions, and since Android 12 apps mostly can\'t start one from the background. Don\'t use one just to avoid WorkManager.',
      ],
      idea: 'Foreground service = user-visible, ongoing work, with a declared type.',
      code: {
        lang: 'xml',
        text: `<service android:name=".PlayerService"
    android:foregroundServiceType="mediaPlayback"
    android:exported="false" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK" />`,
      },
      show: ['fgs'],
      flows: [{ path: ['app', 'fgs', 'server'], color: 'req', label: 'streaming' }],
      focus: ['fgs'],
    },
    {
      short: 'Push',
      title: 'Let the server wake you',
      body: [
        'Polling a server every few minutes wastes battery and is throttled anyway. Instead, the server sends an FCM message when something changes. High-priority messages can wake the app briefly from Doze, but only use them for things the user sees right away, such as a chat notification, or Android lowers their priority.',
      ],
      idea: 'Push, don\'t poll. Reserve high priority for user-visible notifications.',
      show: ['fcm'],
      flows: [{ path: ['fcm', 'app'], color: 'event', label: 'new message' }],
      focus: ['fcm'],
    },
    {
      short: 'Alarms',
      title: 'Exact alarms are special',
      body: [
        'Exact alarms (fire at exactly 7:00) bypass batching, so they are restricted: from Android 14, SCHEDULE_EXACT_ALARM is denied by default for most new installs. Alarm-clock and calendar apps can use USE_EXACT_ALARM.',
        'Everyone else uses inexact alarms or WorkManager, which is fine for "sometime this morning".',
      ],
      idea: 'Choose by need: WorkManager (guaranteed), foreground service (visible), FCM (server-driven), exact alarm (clocks only).',
      flows: [{ path: ['app', 'os', 'wm'], color: 'req' }],
    },
  ],
  quiz: [
    {
      q: 'Uploading a video that must finish even if the user closes the app. Best tool?',
      options: ['A plain Thread', 'WorkManager', 'An exact alarm', 'A BroadcastReceiver'],
      answer: 1,
      why: 'WorkManager persists work and retries it across process death and reboots.',
    },
    {
      q: 'What must a foreground service declare on Android 14+?',
      options: ['Nothing new', 'A foregroundServiceType and its matching permission', 'An exact alarm', 'A content provider'],
      answer: 1,
      why: 'Types like mediaPlayback or location are now required.',
    },
    {
      q: 'How should a chat app learn about new messages in the background?',
      options: ['Poll every minute', 'An FCM push from the server', 'A foreground service forever', 'Exact alarms'],
      answer: 1,
      why: 'Push uses no battery while idle and can wake the app for a notification.',
    },
  ],
};

const rnPerf = {
  id: 'rn-performance',
  title: 'React Native Performance',
  summary: 'Profile the right build, find re-renders and slow JS, and keep lists and images fast.',
  minutes: 9,
  level: 'Advanced',
  goals: [
    'Why you must profile release builds',
    'Finding re-renders with the React Profiler',
    'Profiling JS with Hermes',
    'Startup, images and deferring work',
  ],
  legend: [
    { color: 'req', label: 'render' },
    { color: 'ipc', label: 'profile' },
    { color: 'bad', label: 'wasted work' },
  ],
  scene: {
    nodes: {
      devtools: { at: [-6.5, -2.5], color: 'violet', label: 'React Native DevTools', sub: 'Profiler · Hermes CPU' },
      js: { at: [-2, 0], w: 1.8, d: 1.8, color: 'cyan', label: 'JS thread' },
      list: { at: [2.5, -3.5], color: 'green', label: 'ProductList', sub: 're-renders 120 rows' },
      images: { at: [2.5, 3.5], color: 'amber', label: 'Images', sub: '4000 px originals' },
      ui: { at: [6.5, 0], color: 'green', label: 'UI thread' },
    },
    links: [['devtools', 'js'], ['js', 'list'], ['js', 'images'], ['list', 'ui'], ['images', 'ui']],
  },
  steps: [
    {
      short: 'Release',
      title: 'Profile release builds only',
      body: [
        'Debug builds run extra checks, unminified code, and JS loaded from Metro, so they are often several times slower. Optimising based on a debug build wastes time on problems users never see.',
        'Use a release (or profileable) build on a real Android device for any performance work.',
      ],
      idea: 'Never judge performance from a debug build.',
      stats: [{ label: 'Debug vs release', value: 'often 3–5× slower', tone: 'bad' }],
      flows: [{ path: ['js', 'list', 'ui'], color: 'req' }],
      focus: ['js'],
    },
    {
      short: 'Re-renders',
      title: 'Find wasted re-renders',
      body: [
        'The React Profiler in React Native DevTools records which components rendered, how often, and why. A common find: typing in a search box re-renders all 120 list rows because they get a new inline function or object prop on every keystroke.',
        'Fix with React.memo plus stable props (useCallback or useMemo), or move the state down so less of the tree depends on it.',
      ],
      idea: 'Profile first, then memoise the components the Profiler shows re-rendering for nothing.',
      code: {
        lang: 'jsx',
        text: `// ❌ new function each keystroke → every row re-renders
<Row onPress={() => open(item.id)} />

// ✅ stable callback + memoised row
const onOpen = useCallback((id) => open(id), []);
<MemoRow id={item.id} onOpen={onOpen} />`,
      },
      stats: [{ label: 'Rows rendered per keystroke', value: '120 → 0' }],
      flows: [
        { path: ['devtools', 'js'], color: 'ipc', label: 'record' },
        { path: ['js', 'list'], color: 'bad', delay: 0.6, label: '120× render' },
      ],
      focus: ['devtools', 'list'],
    },
    {
      short: 'Hermes CPU',
      title: 'Profile slow JavaScript',
      body: [
        'When the JS thread itself is busy, record a CPU profile with the Hermes sampling profiler in React Native DevTools. The flame chart shows which functions use the time: often a big JSON.parse, sorting or filtering on every render, or date formatting in a loop.',
        'Move heavy work out of render, cache it with useMemo, or do it once on the server.',
      ],
      idea: 'Flame charts show where JS time goes. Expensive work doesn\'t belong in render.',
      flows: [{ path: ['devtools', 'js'], color: 'ipc', label: 'CPU profile' }],
      focus: ['js'],
    },
    {
      short: 'Images',
      title: 'Images and lists',
      body: [
        'Loading 4000-pixel originals into 80-pixel thumbnails wastes memory and decode time and causes scroll jank. Request resized images from your CDN and use a caching image component such as expo-image.',
        'For long lists, use FlashList with stable keys and memoised rows (see "Long Lists with FlatList").',
      ],
      idea: 'Download images at display size and cache them. Pair with a recycling list.',
      set: { images: { sub: 'resized + cached' } },
      flows: [{ path: ['images', 'ui'], color: 'req', label: '80 px thumbs' }],
      focus: ['images'],
    },
    {
      short: 'Defer',
      title: 'Startup and deferring work',
      body: [
        'Keep the startup path small: lazy-load screens, enable inline requires so modules load when first used, and avoid huge imports at the top of the entry file.',
        'For work that can wait until an interaction finishes, wrap state updates in startTransition so urgent updates like typing stay responsive.',
      ],
      idea: 'Load less at startup; mark non-urgent updates as transitions.',
      code: {
        lang: 'jsx',
        text: `const [query, setQuery] = useState('');
const [results, setResults] = useState([]);

function onChange(text) {
  setQuery(text);                                 // urgent: the input
  startTransition(() => setResults(search(text))); // can wait
}`,
      },
      set: { list: { sub: 'memoised rows' } },
      flows: [{ path: ['js', 'list', 'ui'], color: 'req' }],
    },
  ],
  quiz: [
    {
      q: 'Why shouldn\'t you measure performance in a debug build?',
      options: ['It is faster than release', 'Debug builds run extra checks and are much slower, giving misleading results', 'Hermes is disabled in release', 'It can\'t be profiled'],
      answer: 1,
      why: 'Profile release or profileable builds on a real device.',
    },
    {
      q: 'Every list row re-renders on each keystroke. Likely cause?',
      options: ['FlashList bug', 'New inline functions or objects as props break memoisation', 'Hermes GC', 'Images'],
      answer: 1,
      why: 'Stable props (useCallback/useMemo) let React.memo skip rows.',
    },
    {
      q: 'What does startTransition do?',
      options: ['Runs code on the UI thread', 'Marks an update as non-urgent so urgent ones stay responsive', 'Animates screens', 'Prefetches data'],
      answer: 1,
      why: 'React can interrupt and delay transition updates to keep input snappy.',
    },
  ],
};

export default {
  id: 'performance',
  title: 'Performance & Reliability',
  color: 'amber',
  lessons: [startup, jank, memory, anr, background, rnPerf],
};
