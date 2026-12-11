// Chapter 1 — Android basics.
//
// Each lesson is plain data. The stage reads `scene` (what exists) and
// `steps` (what happens). See README.md → "Writing a lesson" for every field.

const appLaunch = {
  id: 'app-launch',
  title: 'From Tap to Running App',
  summary: 'Follow one tap on an icon all the way to your first frame on screen.',
  minutes: 8,
  level: 'Beginner',
  goals: [
    'Who actually starts your app (hint: not the launcher)',
    'Why every app process is a copy of Zygote',
    'What ART does with your code',
    'Cold, warm and hot starts',
  ],
  legend: [
    { color: 'event', label: 'user input' },
    { color: 'ipc', label: 'Binder (IPC)' },
    { color: 'req', label: 'loading' },
    { color: 'res', label: 'pixels' },
  ],
  scene: {
    nodes: {
      you: { kind: 'person', at: [-6, 1], color: 'amber', label: 'you' },
      launcher: { at: [-3, 1], color: 'slate', label: 'Launcher', sub: 'the home-screen app' },
      system: { at: [0.5, -3.5], color: 'violet', label: 'system_server', sub: 'ActivityManager', hidden: true },
      zygote: { at: [4.5, -3.5], color: 'amber', label: 'Zygote', sub: 'pre-warmed process', hidden: true },
      app: { at: [4.5, 2.5], w: 2, d: 2, h: 0.8, color: 'green', label: 'Your app process', sub: 'ART runtime', hidden: true },
      apk: { kind: 'cyl', at: [4.5, 8], color: 'cyan', label: 'base.apk', sub: 'DEX code + resources', hidden: true },
      screen: { kind: 'phone', at: [0.5, 5], color: 'slate', label: 'Screen' },
    },
    links: [
      ['you', 'launcher'], ['launcher', 'system'], ['system', 'zygote'],
      ['zygote', 'app'], ['apk', 'app'], ['app', 'screen'],
    ],
  },
  steps: [
    {
      short: 'Tap',
      title: 'You tap an icon',
      body: [
        'The icons on your home screen belong to an ordinary app called the Launcher. When you tap one, the Launcher receives the touch like any other app would.',
        'Your app is not running yet. Right now it is just a file on disk.',
      ],
      idea: 'An installed app is only files on disk until the system decides to start a process for it.',
      flows: [{ path: ['you', 'launcher'], color: 'event', label: 'tap' }],
      focus: ['you', 'launcher'],
    },
    {
      short: 'Ask system',
      title: 'The launcher asks the system',
      body: [
        'The Launcher is not allowed to start other apps itself. It builds an Intent ("open the main screen of com.example.shop") and hands it to system_server.',
        'Apps and the system run in separate processes, so they talk through Binder, Android\'s inter-process messaging system.',
        'ActivityManager checks whether your app already has a live process. If it does, this is a warm start and we can skip ahead.',
      ],
      idea: 'Almost every interesting thing an app does — start screens, read contacts, show notifications — is a Binder call to system_server.',
      show: ['system'],
      flows: [{ path: ['launcher', 'system'], color: 'ipc', label: 'Intent' }],
      focus: ['launcher', 'system'],
    },
    {
      short: 'Fork',
      title: 'Zygote forks a new process',
      body: [
        'Zygote started when the phone booted. It already loaded the Android framework classes and common resources, then stopped and waited.',
        'To start your app, the system asks Zygote to fork() — copy itself. Memory pages are shared copy-on-write, so the new process starts warm in milliseconds.',
      ],
      idea: 'Every app process is a fork of Zygote, which is why starting one is fast and why apps share framework memory.',
      show: ['zygote', 'app'],
      flows: [{ path: ['system', 'zygote', 'app'], color: 'ipc', label: 'fork()' }],
      focus: ['zygote', 'app'],
    },
    {
      short: 'Load code',
      title: 'ART loads your code',
      body: [
        'Your Kotlin or Java was compiled to DEX bytecode inside the APK. ART (Android Runtime) loads it. Hot paths are already compiled to machine code using profiles from install time; the rest is interpreted or JIT-compiled.',
        'Then your Application.onCreate() runs. Everything you do here delays the first frame, so keep it light.',
      ],
      idea: 'Startup time is mostly your code. Lazy-initialise SDKs and ship a Baseline Profile to get hot paths compiled ahead of time.',
      code: {
        lang: 'kotlin',
        text: `class ShopApp : Application() {
    override fun onCreate() {
        super.onCreate()
        // Runs before ANY screen appears.
        // Keep it tiny: defer analytics, image caches, etc.
    }
}`,
      },
      show: ['apk'],
      flows: [{ path: ['apk', 'app'], color: 'req', label: 'DEX' }],
      focus: ['apk', 'app'],
    },
    {
      short: 'First frame',
      title: 'Your first frame is drawn',
      body: [
        'The framework creates your launch Activity and calls onCreate(). You set its content (Compose or XML views), Android measures, lays out and draws it, and the first frame reaches the screen.',
        'Logcat prints a "Displayed … +612ms" line: that is your time to initial display.',
      ],
      idea: 'Time to first frame is what users feel. Measure it on a real mid-range phone, not your fast dev device.',
      stats: [{ label: 'Typical cold start', value: '0.5 – 2 s' }],
      flows: [{ path: ['app', 'screen'], color: 'res', label: 'frame' }],
      focus: ['app', 'screen'],
    },
    {
      short: 'Recap',
      title: 'Cold, warm and hot starts',
      body: [
        'Cold start: no process exists, so all of the above happens. Warm start: the process exists but the Activity must be recreated. Hot start: the Activity is just brought back to the front.',
        'Cold start is the slowest and the one to optimise.',
      ],
      idea: 'Tap → Launcher → system_server → Zygote fork → ART loads DEX → Activity draws.',
      stats: [
        { label: 'Cold', value: 'slowest' },
        { label: 'Warm', value: 'faster' },
        { label: 'Hot', value: 'instant' },
      ],
      flows: [
        { path: ['you', 'launcher', 'system', 'zygote', 'app', 'screen'], color: 'req' },
      ],
    },
  ],
  quiz: [
    {
      q: 'Which component actually creates the new process for your app?',
      options: ['The Launcher', 'Zygote, asked by system_server', 'ART', 'The Linux kernel directly, asked by your APK'],
      answer: 1,
      why: 'system_server asks Zygote to fork itself. The Launcher only sends an Intent.',
    },
    {
      q: 'Why is forking Zygote faster than starting a fresh process?',
      options: [
        'Zygote has already loaded the framework classes, and memory is shared copy-on-write',
        'Zygote compiles your app to machine code',
        'Forking skips the Linux kernel',
        'It isn\'t faster; it\'s just more secure',
      ],
      answer: 0,
      why: 'The expensive framework setup happened once at boot, and the child shares those memory pages.',
    },
    {
      q: 'Where should heavy SDK initialisation NOT go if you care about startup?',
      options: ['A background coroutine after the first frame', 'Application.onCreate()', 'A lazy property used on first access', 'A WorkManager job'],
      answer: 1,
      why: 'Application.onCreate() runs before any screen is shown, so everything there delays the first frame.',
    },
  ],
};

const lifecycle = {
  id: 'activity-lifecycle',
  title: 'The Activity Lifecycle',
  summary: 'See which callbacks fire when a screen appears, hides, rotates or is killed.',
  minutes: 10,
  level: 'Beginner',
  goals: [
    'The six main lifecycle callbacks and their order',
    'What happens on a phone call, Home press and return',
    'Why rotation recreates your Activity',
    'Process death and how to survive it',
  ],
  legend: [
    { color: 'req', label: 'lifecycle callback' },
    { color: 'bad', label: 'system kills process' },
  ],
  scene: {
    nodes: {
      created: { at: [-6, 0], color: 'slate', label: 'Created', sub: 'onCreate' },
      started: { at: [-3, -3.5], color: 'cyan', label: 'Started', sub: 'visible' },
      resumed: { at: [1.5, -3.5], color: 'green', label: 'Resumed', sub: 'visible + interactive' },
      paused: { at: [4.5, 0], color: 'amber', label: 'Paused', sub: 'partly hidden' },
      stopped: { at: [1.5, 3.5], color: 'violet', label: 'Stopped', sub: 'in background' },
      destroyed: { at: [-3, 3.5], color: 'rose', label: 'Destroyed', sub: 'onDestroy' },
      vm: { kind: 'cyl', at: [-0.75, 0], w: 1.3, h: 0.7, color: 'green', label: 'ViewModel', sub: 'survives rotation', hidden: true },
    },
    links: [
      ['created', 'started'], ['started', 'resumed'], ['resumed', 'paused'],
      ['paused', 'stopped'], ['stopped', 'destroyed'], ['destroyed', 'created'], ['stopped', 'started'],
    ],
  },
  steps: [
    {
      short: 'Launch',
      title: 'Opening a screen',
      body: [
        'An Activity is one screen. When it opens, Android calls onCreate(), then onStart() (now visible), then onResume() (now in front and receiving touches).',
        'onCreate() is where you set up the UI. It runs once per Activity instance.',
      ],
      idea: 'Created → Started → Resumed. Only a Resumed activity gets user input.',
      code: {
        lang: 'kotlin',
        text: `class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { ShopScreen() }   // build the UI once
    }
}`,
      },
      flows: [{ path: ['created', 'started', 'resumed'], label: 'onStart → onResume' }],
      focus: ['resumed'],
    },
    {
      short: 'Interrupted',
      title: 'Something covers part of the screen',
      body: [
        'A permission dialog, a multi-window split or a transparent activity on top: your screen is still visible but no longer in focus. Android calls onPause().',
        'onPause() must be quick, because the next screen can\'t resume until it returns.',
      ],
      idea: 'onPause = "you lost focus". Pause a camera preview or video here, but don\'t save large data.',
      flows: [{ path: ['resumed', 'paused'], label: 'onPause' }],
      focus: ['paused'],
    },
    {
      short: 'Home',
      title: 'The user presses Home',
      body: [
        'Your screen is no longer visible at all, so onStop() is called. The Activity object still exists in memory.',
        'This is the place to release heavy resources and save user work, because the system may kill your process any time after this.',
      ],
      idea: 'onStop = "invisible". Save data here; you might not get another chance.',
      flows: [{ path: ['paused', 'stopped'], label: 'onStop' }],
      focus: ['stopped'],
    },
    {
      short: 'Return',
      title: 'Coming back',
      body: [
        'When the user switches back, Android calls onRestart(), onStart() and onResume(). onCreate() is not called again, because the Activity was never destroyed.',
      ],
      idea: 'Stopped → Started → Resumed. Your UI and fields are still there.',
      flows: [{ path: ['stopped', 'started', 'resumed'], label: 'onRestart' }],
      focus: ['started', 'resumed'],
    },
    {
      short: 'Rotate',
      title: 'Rotation recreates everything',
      body: [
        'Rotating the phone is a configuration change. By default Android destroys the Activity and creates a new one, so new layouts and resources can load.',
        'Any data held in the Activity is lost. Keep screen state in a ViewModel, which survives configuration changes, and small UI state (scroll position, text input) in saved instance state.',
      ],
      idea: 'Activities are disposable. Put state in a ViewModel, not in the Activity.',
      code: {
        lang: 'kotlin',
        text: `class CartViewModel : ViewModel() {
    val items = MutableStateFlow(listOf<Item>())  // survives rotation
}

// in the Activity
private val vm: CartViewModel by viewModels()`,
      },
      show: ['vm'],
      flows: [
        { path: ['resumed', 'paused', 'stopped', 'destroyed', 'created'], label: 'config change' },
      ],
      focus: ['destroyed', 'created', 'vm'],
    },
    {
      short: 'Killed',
      title: 'Process death',
      body: [
        'While your app is in the background, Android may kill its whole process to free memory. onDestroy() is not called.',
        'When the user returns, Android starts a new process, recreates the Activity and hands you the saved instance state. Even a ViewModel is gone unless you use SavedStateHandle.',
        'Test this with "Don\'t keep activities" in developer options, or `adb shell am kill`.',
      ],
      idea: 'Assume the process can vanish after onStop. Restore from saved state and persistent storage.',
      flows: [{ path: ['stopped', 'destroyed'], color: 'bad', label: 'killed' }],
      focus: ['stopped', 'destroyed'],
    },
  ],
  quiz: [
    {
      q: 'Which callback means your activity is fully invisible?',
      options: ['onPause()', 'onStop()', 'onDestroy()', 'onResume()'],
      answer: 1,
      why: 'onPause means it lost focus but may still be visible. onStop means it is not visible at all.',
    },
    {
      q: 'You keep a list in an Activity field and rotate the phone. What happens?',
      options: ['Nothing, the list is kept', 'The list is lost because the Activity is recreated', 'The app crashes', 'Android saves it automatically'],
      answer: 1,
      why: 'A configuration change creates a new Activity instance. Use a ViewModel to keep the data.',
    },
    {
      q: 'Is onDestroy() guaranteed to run before your process is killed?',
      options: ['Yes, always', 'Only on Android 14+', 'No, the system can kill a background process without calling it', 'Only for the launch activity'],
      answer: 2,
      why: 'Save important state in onStop or earlier; onDestroy may never run.',
    },
  ],
};

const intents = {
  id: 'intents',
  title: 'Intents: Messages Between Screens',
  summary: 'How one screen opens another, inside your app or in a different app.',
  minutes: 8,
  level: 'Beginner',
  goals: [
    'Explicit vs implicit intents',
    'Passing data with extras (and the size limit)',
    'Getting a result back',
    'Deep links and broadcasts',
  ],
  legend: [
    { color: 'req', label: 'intent' },
    { color: 'res', label: 'result' },
    { color: 'event', label: 'broadcast' },
  ],
  scene: {
    nodes: {
      main: { at: [-6, 0], color: 'green', label: 'MainActivity', sub: 'your app' },
      intent: { at: [-2.5, -2.5], w: 1.2, d: 1.2, h: 0.4, color: 'amber', label: 'Intent', sub: 'action · data · extras' },
      system: { at: [1, 0], color: 'violet', label: 'Android system', sub: 'matches intent filters' },
      detail: { at: [5, -3.5], color: 'green', label: 'DetailActivity', sub: 'your app' },
      maps: { at: [5, 3.5], color: 'cyan', label: 'Maps', sub: 'another app', hidden: true },
      receiver: { at: [-2.5, 4], color: 'slate', label: 'BroadcastReceiver', sub: 'listens for events', hidden: true },
    },
    links: [['main', 'intent'], ['intent', 'system'], ['system', 'detail'], ['system', 'maps'], ['system', 'receiver']],
  },
  steps: [
    {
      short: 'Explicit',
      title: 'Explicit intent: "open that exact screen"',
      body: [
        'An Intent is a message describing something you want done. An explicit intent names the exact class to open, so it is used inside your own app.',
        'You never create an Activity with `new`. You ask the system, which creates it and manages its lifecycle.',
      ],
      idea: 'Screens never construct each other. They send an Intent and the system does the rest.',
      code: {
        lang: 'kotlin',
        text: `val intent = Intent(this, DetailActivity::class.java)
intent.putExtra("productId", 42)
startActivity(intent)`,
      },
      flows: [{ path: ['main', 'intent', 'system', 'detail'], label: 'startActivity' }],
      focus: ['main', 'detail'],
    },
    {
      short: 'Extras',
      title: 'Carrying data',
      body: [
        'Extras are key-value pairs packed into a Bundle and sent across processes through Binder.',
        'Binder transactions have a limit of about 1 MB, shared with everything else in flight. Send IDs, not images or long lists, or you get a TransactionTooLargeException.',
      ],
      idea: 'Pass an ID in the intent and load the actual data in the new screen.',
      code: {
        lang: 'kotlin',
        text: `// DetailActivity
val id = intent.getIntExtra("productId", -1)`,
      },
      flows: [{ path: ['main', 'intent'], label: 'productId = 42' }],
      focus: ['intent'],
    },
    {
      short: 'Implicit',
      title: 'Implicit intent: "anyone who can do this"',
      body: [
        'An implicit intent describes an action and data instead of a class: "view this location". The system checks every installed app\'s intent filters for a match.',
        'One match opens directly. Several matches show a chooser. No match throws ActivityNotFoundException, so be ready to catch it.',
      ],
      idea: 'Implicit intents let apps cooperate without knowing about each other.',
      code: {
        lang: 'kotlin',
        text: `val uri = Uri.parse("geo:0,0?q=coffee")
startActivity(Intent(Intent.ACTION_VIEW, uri))`,
      },
      show: ['maps'],
      flows: [{ path: ['main', 'intent', 'system', 'maps'], label: 'ACTION_VIEW' }],
      focus: ['maps', 'system'],
    },
    {
      short: 'Result',
      title: 'Getting a result back',
      body: [
        'Sometimes the other screen should return something, like a picked photo. The Activity Result API registers a callback that receives the answer, even if your activity was recreated in between.',
      ],
      idea: 'Use registerForActivityResult; the old startActivityForResult is deprecated.',
      code: {
        lang: 'kotlin',
        text: `val pickPhoto = registerForActivityResult(
    ActivityResultContracts.PickVisualMedia()
) { uri -> uri?.let(::showPhoto) }

pickPhoto.launch(PickVisualMediaRequest())`,
      },
      flows: [{ path: ['detail', 'system', 'main'], color: 'res', label: 'result' }],
      focus: ['main', 'detail'],
    },
    {
      short: 'Broadcasts',
      title: 'Broadcasts and deep links',
      body: [
        'Intents also carry system-wide events, such as "power connected" or "locale changed", to BroadcastReceivers. Modern Android limits which ones can wake your app, so prefer WorkManager for background jobs.',
        'Deep links are intents too: an intent filter on an https URL lets a link open a screen in your app. Verified App Links open without a chooser.',
      ],
      idea: 'Intents are Android\'s universal message format: screens, other apps, system events and links.',
      show: ['receiver'],
      flows: [{ path: ['system', 'receiver'], color: 'event', label: 'POWER_CONNECTED' }],
      focus: ['receiver'],
    },
  ],
  quiz: [
    {
      q: 'You want to open your own SettingsActivity. Which intent?',
      options: ['Implicit, with ACTION_SETTINGS', 'Explicit, naming SettingsActivity::class.java', 'A broadcast', 'A deep link'],
      answer: 1,
      why: 'Inside your own app you know the exact class, so use an explicit intent.',
    },
    {
      q: 'What can go wrong passing a big bitmap as an extra?',
      options: ['Nothing', 'It is converted to JPEG', 'TransactionTooLargeException: Binder has a ~1 MB limit', 'The image loses colours'],
      answer: 2,
      why: 'Extras travel through Binder. Pass a URI or ID instead.',
    },
    {
      q: 'What happens with an implicit intent that no app can handle?',
      options: ['It is silently ignored', 'ActivityNotFoundException', 'The Play Store opens', 'Android picks a random app'],
      answer: 1,
      why: 'Catch ActivityNotFoundException, or check first with resolveActivity / a package query.',
    },
  ],
};

const mainThread = {
  id: 'main-thread',
  title: 'The Main Thread and Jank',
  summary: 'One thread draws your whole UI. Learn what blocks it and how to keep it free.',
  minutes: 9,
  level: 'Beginner',
  goals: [
    'What the main (UI) thread does',
    'The 16 ms frame budget',
    'Why network on the main thread causes jank and ANRs',
    'Moving work to coroutines and back',
  ],
  legend: [
    { color: 'event', label: 'input' },
    { color: 'req', label: 'work' },
    { color: 'res', label: 'frame / result' },
    { color: 'bad', label: 'blocking call' },
  ],
  scene: {
    nodes: {
      you: { kind: 'person', at: [-7, 0], color: 'amber', label: 'you' },
      queue: { at: [-3.5, -1], w: 2.4, d: 1.1, h: 0.35, color: 'amber', label: 'MessageQueue', sub: 'one job at a time' },
      main: { at: [0.5, 1.5], color: 'green', label: 'Main thread', sub: 'Looper' },
      vsync: { at: [0.5, -3.5], color: 'slate', label: 'Choreographer', sub: 'vsync tick' },
      screen: { kind: 'phone', at: [5, 1.5], color: 'slate', label: 'Screen' },
      worker: { at: [0.5, 6.5], color: 'violet', label: 'Worker thread', sub: 'Dispatchers.IO', hidden: true },
      net: { kind: 'cyl', at: [-4, 5.5], color: 'cyan', label: 'Network / disk', sub: 'slow, unpredictable', hidden: true },
    },
    links: [['you', 'queue'], ['queue', 'main'], ['vsync', 'main'], ['main', 'screen'], ['main', 'worker'], ['worker', 'net'], ['main', 'net']],
  },
  steps: [
    {
      short: 'One thread',
      title: 'One thread runs the UI',
      body: [
        'Every app has a main thread, also called the UI thread. Its Looper takes jobs from a MessageQueue one at a time: touch events, lifecycle callbacks, drawing.',
        'While one job runs, nothing else on that thread can, including handling your next touch.',
      ],
      idea: 'The main thread is a single queue. Anything slow on it delays everything behind it.',
      flows: [{ path: ['you', 'queue', 'main', 'screen'], color: 'event', label: 'touch' }],
      focus: ['queue', 'main'],
    },
    {
      short: 'Budget',
      title: 'The frame budget',
      body: [
        'The display refreshes on a fixed beat (vsync). On each tick, Choreographer asks the main thread to produce the next frame: input, animation, measure, layout, draw.',
        'At 60 Hz you have 16.6 ms for all of that. At 120 Hz, only 8.3 ms. Miss the deadline and the frame is dropped: that stutter is "jank".',
      ],
      idea: 'Every main-thread job must fit comfortably inside one frame.',
      stats: [
        { label: '60 Hz', value: '16.6 ms' },
        { label: '120 Hz', value: '8.3 ms' },
      ],
      flows: [{ path: ['vsync', 'main', 'screen'], color: 'res', label: 'frame' }],
      focus: ['vsync', 'main'],
    },
    {
      short: 'Blocked',
      title: 'Blocking the main thread',
      body: [
        'Suppose you read a large file or call an API directly on the main thread. It sits waiting, the queue fills up, frames are skipped and touches are ignored.',
        'If input isn\'t handled for about 5 seconds, Android shows "App isn\'t responding" (an ANR). Network calls on the main thread are so bad they throw NetworkOnMainThreadException.',
      ],
      idea: 'Never do I/O on the main thread: no network, no disk, no database.',
      stats: [
        { label: 'Frame time', value: '1,200 ms', tone: 'bad' },
        { label: 'ANR after', value: '~5 s', tone: 'bad' },
      ],
      show: ['net'],
      set: { main: { color: 'rose', sub: 'blocked, waiting…' } },
      flows: [{ path: ['main', 'net'], color: 'bad', back: true, backColor: 'bad', label: 'blocking read' }],
      focus: ['main', 'net'],
    },
    {
      short: 'Offload',
      title: 'Move the work off the main thread',
      body: [
        'With Kotlin coroutines you switch the slow part onto a background dispatcher. The main thread hands it off and immediately goes back to drawing frames.',
        'Dispatchers.IO is for blocking I/O; Dispatchers.Default is for CPU-heavy work like parsing or sorting.',
      ],
      idea: 'Hand slow work to a worker thread and keep the main thread free for frames.',
      code: {
        lang: 'kotlin',
        text: `viewModelScope.launch {              // starts on Main
    val products = withContext(Dispatchers.IO) {
        api.loadProducts()               // runs on a worker
    }
    _state.value = products              // back on Main
}`,
      },
      show: ['worker'],
      set: { main: { color: 'green', sub: 'free to draw' } },
      flows: [
        { path: ['main', 'worker', 'net'], color: 'req', label: 'load' },
        { path: ['vsync', 'main', 'screen'], color: 'res', delay: 0.3 },
      ],
      focus: ['worker', 'main'],
    },
    {
      short: 'Back to UI',
      title: 'Results come back to the main thread',
      body: [
        'Only the main thread may touch views. Updating the UI from a worker throws CalledFromWrongThreadException. When withContext returns, the coroutine is back on Main, so updating state is safe.',
        'Turn on StrictMode in debug builds to catch accidental disk or network access on the main thread.',
      ],
      idea: 'Work on a worker, update the UI on Main. Coroutines make the round trip read top to bottom.',
      flows: [{ path: ['net', 'worker', 'main', 'screen'], color: 'res', label: 'products' }],
      focus: ['worker', 'main', 'screen'],
    },
  ],
  quiz: [
    {
      q: 'Your app targets a 120 Hz screen. How long do you have per frame?',
      options: ['16.6 ms', '8.3 ms', '33 ms', '1 ms'],
      answer: 1,
      why: '1000 ms ÷ 120 ≈ 8.3 ms for input, layout and drawing combined.',
    },
    {
      q: 'Which dispatcher suits a blocking database query?',
      options: ['Dispatchers.Main', 'Dispatchers.IO', 'Dispatchers.Unconfined', 'None, run it inline'],
      answer: 1,
      why: 'Dispatchers.IO has a large pool of threads meant for blocking I/O.',
    },
    {
      q: 'What causes an ANR?',
      options: ['Using too much memory', 'The main thread not handling input for about 5 seconds', 'A crash in a background thread', 'Low battery'],
      answer: 1,
      why: 'ANR = Application Not Responding: the main thread was too busy to handle input.',
    },
  ],
};

export default {
  id: 'android',
  title: 'Android Basics',
  color: 'green',
  lessons: [appLaunch, lifecycle, intents, mainThread],
};
