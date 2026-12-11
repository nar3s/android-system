// Chapter 6 — Build tools.

const gradle = {
  id: 'gradle-basics',
  title: 'Gradle: How Android Apps Are Built',
  summary: 'What really happens when you run ./gradlew, from config to APK.',
  minutes: 10,
  level: 'Intermediate',
  goals: [
    'The Gradle wrapper and daemon',
    'settings.gradle, modules and plugins',
    'Where dependencies come from',
    'The task graph, and why incremental builds are fast',
  ],
  legend: [
    { color: 'req', label: 'build work' },
    { color: 'ipc', label: 'download' },
    { color: 'res', label: 'output' },
  ],
  scene: {
    nodes: {
      cmd: { at: [-6.5, 0], color: 'slate', label: './gradlew', sub: 'you run a task' },
      daemon: { at: [-3, -3.5], color: 'violet', label: 'Gradle daemon', sub: 'stays warm between builds' },
      config: { at: [-3, 3.5], color: 'amber', label: 'build.gradle.kts', sub: 'one per module' },
      graph: { at: [1, 0], w: 1.9, d: 1.9, color: 'cyan', label: 'Task graph', sub: 'compile → dex → package' },
      repo: { kind: 'cyl', at: [1, -5.5], color: 'slate', label: 'Maven repos', sub: 'google() · mavenCentral()', hidden: true },
      cache: { kind: 'cyl', at: [1, 5.5], color: 'green', label: 'Build cache', sub: 'reuses old outputs', hidden: true },
      apk: { kind: 'cyl', at: [5, 0], w: 1.3, color: 'green', label: 'app-debug.apk', hidden: true },
    },
    links: [['cmd', 'daemon'], ['config', 'daemon'], ['daemon', 'graph'], ['config', 'graph'], ['repo', 'graph'], ['graph', 'cache'], ['graph', 'apk']],
  },
  steps: [
    {
      short: 'Run',
      title: 'You run a task',
      body: [
        '`./gradlew` is the Gradle wrapper, a small script committed with the project. It downloads the exact Gradle version the project pins, so every machine and CI server builds the same way.',
        'Gradle runs in a background JVM called the daemon. The first build starts it (slow); later builds reuse it while it is warm (much faster).',
      ],
      idea: 'Always use ./gradlew, never a global gradle: the wrapper pins the version.',
      code: {
        lang: 'bash',
        text: `./gradlew assembleDebug     # build a debug APK
./gradlew installDebug      # build + install on a device
./gradlew tasks             # list what you can run`,
      },
      flows: [{ path: ['cmd', 'daemon'], color: 'req', label: 'assembleDebug' }],
      focus: ['cmd', 'daemon'],
    },
    {
      short: 'Configure',
      title: 'Configuration: modules and plugins',
      body: [
        'First Gradle reads settings.gradle to find the modules: :app, your feature modules, and in React Native every native library from node_modules too.',
        'Each module\'s build.gradle.kts applies plugins. The Android Gradle Plugin (com.android.application) adds the android { } block and all the Android tasks.',
      ],
      idea: 'Plugins give Gradle its Android knowledge. Without AGP it doesn\'t know what an APK is.',
      code: {
        lang: 'kotlin',
        text: `// app/build.gradle.kts
plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}
android {
    namespace = "com.example.shop"
    compileSdk = 35
    defaultConfig { minSdk = 24; targetSdk = 35 }
}`,
      },
      flows: [{ path: ['config', 'daemon', 'graph'], color: 'req', label: 'configure' }],
      focus: ['config'],
    },
    {
      short: 'Dependencies',
      title: 'Dependencies come from Maven repositories',
      body: [
        'A line like implementation(libs.okhttp) makes Gradle download that library, and everything it depends on, from Maven repositories such as Google\'s and Maven Central. They are cached in ~/.gradle.',
        'Use `implementation` by default. `api` leaks the dependency to every module that uses yours and slows builds. A version catalog (libs.versions.toml) keeps versions in one file.',
      ],
      idea: 'Dependencies are resolved transitively and cached; pin versions in a version catalog.',
      code: {
        lang: 'toml',
        text: `# gradle/libs.versions.toml
[versions]
okhttp = "4.12.0"

[libraries]
okhttp = { module = "com.squareup.okhttp3:okhttp", version.ref = "okhttp" }`,
      },
      show: ['repo'],
      flows: [{ path: ['repo', 'graph'], color: 'ipc', label: 'okhttp + deps' }],
      focus: ['repo'],
    },
    {
      short: 'Task graph',
      title: 'Tasks form a graph',
      body: [
        'assembleDebug depends on many smaller tasks: compile Kotlin, convert bytecode to DEX, merge resources, package, sign with the debug key. Gradle builds a graph and runs only the tasks your target needs, in parallel where it can.',
      ],
      idea: 'You ask for one task; Gradle runs the chain of tasks it depends on.',
      code: {
        lang: 'bash',
        text: `:app:compileDebugKotlin
:app:dexBuilderDebug
:app:mergeDebugResources
:app:packageDebug        → app/build/outputs/apk/debug/app-debug.apk`,
      },
      show: ['apk'],
      flows: [{ path: ['graph', 'apk'], color: 'res', label: 'package' }],
      focus: ['graph', 'apk'],
    },
    {
      short: 'Incremental',
      title: 'Why the second build is fast',
      body: [
        'Each task records its inputs and outputs. If nothing changed, it is UP-TO-DATE and skipped. With the build cache on, Gradle can reuse outputs from earlier builds, even from another branch or a CI machine.',
        'A "clean" build throws all of that away, so don\'t run clean by habit.',
      ],
      idea: 'Gradle skips tasks whose inputs haven\'t changed. Avoid unnecessary clean builds.',
      code: {
        lang: 'properties',
        text: `# gradle.properties
org.gradle.caching=true
org.gradle.parallel=true
org.gradle.configuration-cache=true
org.gradle.jvmargs=-Xmx4g`,
      },
      stats: [
        { label: 'Clean build', value: '~3 min', tone: 'bad' },
        { label: 'Incremental', value: '~10 s' },
      ],
      show: ['cache'],
      flows: [{ path: ['graph', 'cache'], color: 'res', back: true, label: 'reuse' }],
      focus: ['cache'],
    },
  ],
  quiz: [
    {
      q: 'Why use ./gradlew instead of a globally installed gradle?',
      options: ['It is faster to type', 'It pins the exact Gradle version for everyone', 'It skips tests', 'It only works on Linux'],
      answer: 1,
      why: 'The wrapper downloads the version recorded in the project, so builds are reproducible.',
    },
    {
      q: 'What does the Android Gradle Plugin provide?',
      options: ['The Kotlin language', 'The android { } block and Android tasks like packageDebug', 'The JVM', 'Maven Central'],
      answer: 1,
      why: 'Gradle is generic; AGP teaches it how to build Android apps.',
    },
    {
      q: 'A task prints UP-TO-DATE. What does that mean?',
      options: ['It failed', 'Its inputs are unchanged, so it was skipped', 'It needs a clean build', 'It downloaded updates'],
      answer: 1,
      why: 'Gradle compares inputs and outputs and skips work it has already done.',
    },
  ],
};

// Variants lesson: a 2×2 matrix on the grid. Flavors along x, build types along y.
const variant = (x, y, color, label) => ({ pos: [x, y], w: 1.5, d: 1.5, h: 0.5, color, label, hidden: true });

const variants = {
  id: 'build-variants',
  title: 'Build Types, Flavors and Variants',
  summary: 'One codebase, many apps: debug vs release, staging vs production.',
  minutes: 8,
  level: 'Intermediate',
  goals: [
    'What build types are for',
    'Product flavors for environments or editions',
    'How Gradle combines them into variants',
    'Per-variant config and side-by-side installs',
  ],
  legend: [{ color: 'req', label: 'combines into' }],
  scene: {
    nodes: {
      debug: { kind: 'plate', pos: [-3, 1.5], w: 1.6, d: 1.6, h: 0.25, color: 'cyan', label: 'debug', sub: 'build type' },
      release: { kind: 'plate', pos: [-3, 7.5], w: 1.6, d: 1.6, h: 0.25, color: 'rose', label: 'release', sub: 'build type' },
      staging: { kind: 'plate', pos: [1.5, -3], w: 1.6, d: 1.6, h: 0.25, color: 'amber', label: 'staging', sub: 'flavor', hidden: true },
      prod: { kind: 'plate', pos: [7.5, -3], w: 1.6, d: 1.6, h: 0.25, color: 'green', label: 'prod', sub: 'flavor', hidden: true },
      sd: variant(1.5, 1.5, 'amber', 'stagingDebug'),
      pd: variant(7.5, 1.5, 'green', 'prodDebug'),
      sr: variant(1.5, 7.5, 'amber', 'stagingRelease'),
      pr: variant(7.5, 7.5, 'green', 'prodRelease'),
    },
    links: [['debug', 'sd'], ['sd', 'pd'], ['release', 'sr'], ['sr', 'pr'], ['staging', 'sd'], ['sd', 'sr'], ['prod', 'pd'], ['pd', 'pr']],
  },
  steps: [
    {
      short: 'Build types',
      title: 'Build types: how it is built',
      body: [
        'Every Android project has two build types. debug is debuggable, unminified and signed with an automatic debug key. release is minified with R8, optimised and signed with your real key.',
        'In React Native, debug loads JS from Metro; release embeds the bundle in the APK.',
      ],
      idea: 'Build types describe how the app is built (debuggable, minified, signing).',
      code: {
        lang: 'kotlin',
        text: `buildTypes {
    debug { applicationIdSuffix = ".debug" }
    release {
        isMinifyEnabled = true
        signingConfig = signingConfigs.getByName("release")
    }
}`,
      },
      focus: ['debug', 'release'],
    },
    {
      short: 'Flavors',
      title: 'Product flavors: which app it is',
      body: [
        'Flavors describe different versions of the product: staging vs production backends, free vs paid, or white-label brands. Each can change the app id, name, icon, API URL and even code.',
      ],
      idea: 'Flavors describe what the app is (environment, edition, brand).',
      code: {
        lang: 'kotlin',
        text: `flavorDimensions += "env"
productFlavors {
    create("staging") {
        dimension = "env"
        applicationIdSuffix = ".staging"
        buildConfigField("String", "API_URL", "\\"https://staging.api.example\\"")
    }
    create("prod") {
        dimension = "env"
        buildConfigField("String", "API_URL", "\\"https://api.example\\"")
    }
}`,
      },
      show: ['staging', 'prod'],
      focus: ['staging', 'prod'],
    },
    {
      short: 'Variants',
      title: 'Variants = flavor × build type',
      body: [
        'Gradle combines every flavor with every build type: 2 flavors × 2 types = 4 variants. Each gets its own tasks, such as assembleStagingDebug and bundleProdRelease.',
        'More dimensions multiply quickly (3 × 2 × 2 = 12 variants), and so does build time. Keep the matrix small.',
      ],
      idea: 'Variant count = product of all dimensions. Each one is a separate build.',
      show: ['sd', 'pd', 'sr', 'pr'],
      flows: [
        { path: ['staging', 'sd', 'sr'], color: 'req' },
        { path: ['prod', 'pd', 'pr'], color: 'req', delay: 0.3 },
        { path: ['debug', 'sd', 'pd'], color: 'req', delay: 0.6 },
        { path: ['release', 'sr', 'pr'], color: 'req', delay: 0.9 },
      ],
      focus: ['sd', 'pd', 'sr', 'pr'],
    },
    {
      short: 'Config',
      title: 'Per-variant configuration',
      body: [
        'buildConfigField puts values into a generated BuildConfig class. Files in src/staging/ or src/prod/ override main sources and resources for that flavor, so each can have its own icon or google-services.json.',
        'React Native apps often pair flavors with react-native-config: one .env file per flavor. Remember those values are public once built.',
      ],
      idea: 'BuildConfig fields and flavor source sets change config without if-statements everywhere.',
      code: {
        lang: 'kotlin',
        text: `// generated per variant, used from code:
val client = ApiClient(baseUrl = BuildConfig.API_URL)`,
      },
      focus: ['sd'],
    },
    {
      short: 'Install',
      title: 'Install side by side, ship one',
      body: [
        'Because staging has applicationIdSuffix ".staging", it installs next to production on the same phone, so testers can compare them.',
        'Only one variant goes to the Play Store: prodRelease, as an app bundle.',
      ],
      idea: 'Different application ids let variants coexist. Ship prodRelease.',
      code: {
        lang: 'bash',
        text: `./gradlew installStagingDebug   # com.example.shop.staging.debug
./gradlew bundleProdRelease     # → the .aab you upload`,
      },
      focus: ['pr'],
    },
  ],
  quiz: [
    {
      q: 'With flavors free/paid and build types debug/release, how many variants are there?',
      options: ['2', '3', '4', '6'],
      answer: 2,
      why: '2 flavors × 2 build types = 4 variants.',
    },
    {
      q: 'Which is a build-type concern rather than a flavor concern?',
      options: ['Staging vs production API URL', 'Free vs paid features', 'Whether code is minified and debuggable', 'Brand colours'],
      answer: 2,
      why: 'Build types describe how it is built; flavors describe which product it is.',
    },
    {
      q: 'How can staging and production apps be installed on one phone at the same time?',
      options: ['They can\'t', 'Different applicationId (e.g. a ".staging" suffix)', 'Different version names', 'Separate user accounts'],
      answer: 1,
      why: 'Android identifies apps by application id; different ids are different apps.',
    },
  ],
};

const metro = {
  id: 'metro-babel',
  title: 'Metro and Babel: the JS Toolchain',
  summary: 'How your JavaScript is resolved, transformed and bundled, and served live while you code.',
  minutes: 9,
  level: 'Intermediate',
  goals: [
    'Metro\'s three stages: resolve, transform, serialize',
    'What Babel does and where plugins fit',
    'Source maps',
    'Fast Refresh and the cache',
  ],
  legend: [
    { color: 'req', label: 'modules' },
    { color: 'res', label: 'bundle' },
    { color: 'event', label: 'live update' },
  ],
  scene: {
    nodes: {
      entry: { at: [-6.5, 0], color: 'cyan', label: 'index.js', sub: 'entry point' },
      resolver: { at: [-3, -3.5], color: 'violet', label: 'Resolver', sub: 'finds every import' },
      babel: { at: [1, -3.5], color: 'amber', label: 'Babel', sub: 'JSX / TS → plain JS' },
      serializer: { at: [4.5, 0], color: 'green', label: 'Serializer', sub: 'bundle + source map' },
      server: { at: [1, 3.5], w: 1.8, d: 1.8, color: 'slate', label: 'Dev server :8081', sub: 'serves the bundle', hidden: true },
      phone: { kind: 'phone', at: [-3.5, 4.5], color: 'slate', label: 'Phone (debug)', hidden: true },
    },
    links: [['entry', 'resolver'], ['resolver', 'babel'], ['babel', 'serializer'], ['serializer', 'server'], ['server', 'phone']],
  },
  steps: [
    {
      short: 'Resolve',
      title: 'Resolve: build the dependency graph',
      body: [
        'Metro starts at index.js and follows every import, through your files and node_modules, to build a graph of all modules.',
        'It also picks platform-specific files: Button.android.js wins over Button.js on Android.',
      ],
      idea: 'The resolver turns import paths into files and builds the module graph.',
      code: {
        lang: 'js',
        text: `// metro.config.js
const { getDefaultConfig } = require('@react-native/metro-config');
const config = getDefaultConfig(__dirname);
config.resolver.sourceExts.push('svg');
module.exports = config;`,
      },
      flows: [{ path: ['entry', 'resolver'], color: 'req', label: 'imports' }],
      focus: ['resolver'],
    },
    {
      short: 'Transform',
      title: 'Transform: Babel rewrites each file',
      body: [
        'Phones don\'t understand JSX or TypeScript. Babel converts each file to plain JavaScript using @react-native/babel-preset. Files are transformed in parallel workers and cached.',
        'Plugins hook in here. Some must be listed last, like the Reanimated / worklets plugin, which rewrites worklet functions so they can run on the UI thread.',
      ],
      idea: 'Babel transforms syntax file by file. Plugin order can matter.',
      code: {
        lang: 'js',
        text: `// babel.config.js
module.exports = {
  presets: ['module:@react-native/babel-preset'],
  plugins: ['react-native-worklets/plugin'], // must be last
};`,
      },
      flows: [{ path: ['resolver', 'babel'], color: 'req', label: 'each file' }],
      focus: ['babel'],
    },
    {
      short: 'Serialize',
      title: 'Serialize: one bundle and a source map',
      body: [
        'Every module is wrapped with a numeric id and joined into one bundle file. A source map records where each line came from, so stack traces point at your real file and line, not line 48,213 of the bundle.',
        'Keep release source maps: upload them to your crash reporter so JS crashes are readable.',
      ],
      idea: 'Bundle for the phone, source map for the humans reading crash reports.',
      flows: [{ path: ['babel', 'serializer'], color: 'res', label: 'bundle' }],
      focus: ['serializer'],
    },
    {
      short: 'Fast Refresh',
      title: 'Dev server and Fast Refresh',
      body: [
        'In debug builds the app downloads the bundle from Metro\'s dev server at port 8081. When you save a file, Metro re-transforms just that module and pushes it to the phone. Fast Refresh swaps in the new component while keeping its state.',
        'On a USB device, `adb reverse tcp:8081 tcp:8081` lets the phone reach your computer\'s Metro.',
      ],
      idea: 'Save → one module rebuilt → pushed to the phone → UI updates with state kept.',
      stats: [{ label: 'Edit to screen', value: '< 1 s' }],
      show: ['server', 'phone'],
      flows: [
        { path: ['serializer', 'server', 'phone'], color: 'res', label: 'bundle' },
        { path: ['server', 'phone'], color: 'event', delay: 2.2, label: 'hot update' },
      ],
      focus: ['server', 'phone'],
    },
    {
      short: 'Cache',
      title: 'The cache, and release bundles',
      body: [
        'Metro caches transformed files. After changing babel.config.js, env variables or package versions, a stale cache can cause strange errors, so restart with the cache cleared.',
        'For release builds there is no dev server: a Gradle task runs Metro once, compiles the result to Hermes bytecode and puts it inside the APK.',
      ],
      idea: 'Weird errors after config changes? Clear Metro\'s cache first.',
      code: {
        lang: 'bash',
        text: `npx react-native start --reset-cache   # bare React Native
npx expo start -c                      # Expo`,
      },
      flows: [{ path: ['entry', 'resolver', 'babel', 'serializer'], color: 'req' }],
    },
  ],
  quiz: [
    {
      q: 'Which Metro stage turns JSX into plain JavaScript?',
      options: ['Resolver', 'Transformer (Babel)', 'Serializer', 'Dev server'],
      answer: 1,
      why: 'Babel transforms each file during Metro\'s transform stage.',
    },
    {
      q: 'What is a source map for?',
      options: ['Making the bundle smaller', 'Mapping bundle lines back to your original files', 'Navigation between screens', 'Loading images'],
      answer: 1,
      why: 'It turns bundle positions in stack traces back into your file and line.',
    },
    {
      q: 'You changed babel.config.js and now get odd errors. First thing to try?',
      options: ['Reinstall Android Studio', 'Restart Metro with the cache cleared', 'Delete the app', 'Downgrade React'],
      answer: 1,
      why: 'Cached transforms were made with the old config.',
    },
  ],
};

const r8 = {
  id: 'r8-signing',
  title: 'Shrinking, Obfuscation and Signing',
  summary: 'What R8 does to release builds, why keep rules exist, and how signing works.',
  minutes: 10,
  level: 'Advanced',
  goals: [
    'Shrinking and optimising with R8',
    'Obfuscation, reflection and keep rules',
    'Mapping files for readable crashes',
    'Upload keys and Play App Signing',
  ],
  legend: [
    { color: 'req', label: 'code' },
    { color: 'ipc', label: 'rules / keys' },
    { color: 'res', label: 'output' },
  ],
  scene: {
    nodes: {
      code: { at: [-6.5, 0], color: 'cyan', label: 'Your code + libraries', sub: 'all classes' },
      r8: { at: [-2.5, -3.5], w: 1.8, d: 1.8, color: 'violet', label: 'R8', sub: 'shrink · optimise · rename' },
      rules: { at: [-6.5, -5.5], w: 1.3, d: 1.3, h: 0.4, color: 'amber', label: 'proguard-rules.pro', sub: 'keep rules', hidden: true },
      mapping: { kind: 'cyl', at: [1.5, -7], w: 1.2, h: 0.7, color: 'slate', label: 'mapping.txt', sub: 'a.b → CartViewModel', hidden: true },
      dex: { at: [1.5, 0], color: 'green', label: 'classes.dex', sub: 'smaller, renamed' },
      keystore: { kind: 'cyl', at: [-2.5, 4], w: 1.2, h: 0.7, color: 'rose', label: 'upload.keystore', sub: 'your private key', hidden: true },
      signed: { at: [5, 2.5], color: 'green', label: 'signed .aab', hidden: true },
      play: { at: [5.5, -3], color: 'rose', label: 'Play App Signing', sub: 'Google holds the final key', hidden: true },
    },
    links: [['code', 'r8'], ['rules', 'r8'], ['r8', 'dex'], ['r8', 'mapping'], ['dex', 'signed'], ['keystore', 'signed'], ['signed', 'play']],
  },
  steps: [
    {
      short: 'Shrink',
      title: 'R8 removes what you don\'t use',
      body: [
        'Release builds run R8. Starting from your entry points (activities, services, anything in the manifest), it keeps every class and method that is reachable and deletes the rest. Big libraries usually contribute only a fraction of their code.',
        'It also optimises (inlining small methods, removing dead branches) and, with shrinkResources, drops unused images and layouts.',
      ],
      idea: 'R8 tree-shakes: unreachable code and resources are removed from release builds.',
      code: {
        lang: 'kotlin',
        text: `release {
    isMinifyEnabled = true      // R8 shrink + optimise + obfuscate
    isShrinkResources = true    // drop unused resources
    proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
}`,
      },
      stats: [
        { label: 'Methods', value: '42k → 15k' },
        { label: 'Download', value: '−35%' },
      ],
      flows: [{ path: ['code', 'r8', 'dex'], color: 'req', label: 'shrink' }],
      focus: ['r8'],
    },
    {
      short: 'Keep rules',
      title: 'Obfuscation and keep rules',
      body: [
        'R8 renames classes and members to short names like a.b.c, which makes the app smaller and harder to read.',
        'But code found by name at runtime breaks: JSON models parsed by reflection, classes named in strings, and native modules that React Native looks up by name. Keep rules tell R8 not to remove or rename those. Most libraries ship their own rules.',
      ],
      idea: 'Release-only crashes like ClassNotFoundException usually mean a missing keep rule.',
      code: {
        lang: 'bash',
        text: `# proguard-rules.pro
-keep class com.example.shop.api.model.** { *; }   # parsed by reflection
-keepattributes Signature, *Annotation*`,
      },
      show: ['rules'],
      flows: [{ path: ['rules', 'r8'], color: 'ipc', label: 'keep' }],
      focus: ['rules', 'r8'],
    },
    {
      short: 'Mapping',
      title: 'Mapping files: reading crashes again',
      body: [
        'A crash in an obfuscated app says `at a.b.c(Unknown Source)`. R8 writes mapping.txt, a dictionary from the new names back to the originals. Upload it to Play Console or your crash reporter for every release, and the stack traces become readable again.',
        'JS crashes need the same: upload the Hermes source maps for each release.',
      ],
      idea: 'Keep and upload mapping.txt (and JS source maps) for every release you ship.',
      show: ['mapping'],
      flows: [{ path: ['r8', 'mapping'], color: 'res', label: 'mapping.txt' }],
      focus: ['mapping'],
    },
    {
      short: 'Signing',
      title: 'Signing proves it\'s from you',
      body: [
        'Every APK and AAB is signed with a private key. Android installs an update only if it is signed with the same key as the installed app, so nobody else can push an "update" to your users.',
        'Keep the keystore and its passwords out of git. Read them from environment variables or a local, untracked properties file.',
      ],
      idea: 'Same key = trusted update. The keystore is a secret: never commit it.',
      code: {
        lang: 'kotlin',
        text: `signingConfigs {
    create("release") {
        storeFile = file(System.getenv("KEYSTORE_PATH"))
        storePassword = System.getenv("KEYSTORE_PASSWORD")
        keyAlias = "upload"
        keyPassword = System.getenv("KEY_PASSWORD")
    }
}`,
      },
      show: ['keystore', 'signed'],
      flows: [
        { path: ['dex', 'signed'], color: 'req', label: 'package' },
        { path: ['keystore', 'signed'], color: 'ipc', delay: 0.5, label: 'sign' },
      ],
      focus: ['keystore', 'signed'],
    },
    {
      short: 'Play Signing',
      title: 'Upload key vs app signing key',
      body: [
        'With Play App Signing (required for new apps), you sign with an upload key. Google checks it, then re-signs the per-device APKs with the app signing key, which it stores securely.',
        'If your upload key leaks or is lost, Google can reset it. If you managed the only signing key yourself and lost it, you could never update the app again.',
      ],
      idea: 'You hold the upload key; Google holds the app signing key. A lost upload key can be reset.',
      show: ['play'],
      flows: [{ path: ['signed', 'play'], color: 'res', label: 'upload' }],
      focus: ['play'],
    },
  ],
  quiz: [
    {
      q: 'Your release build crashes with ClassNotFoundException; debug works. Likely cause?',
      options: ['A bad device', 'R8 removed or renamed a class used by reflection: add a keep rule', 'Metro cache', 'Low memory'],
      answer: 1,
      why: 'Only release builds run R8, and reflection hides the usage from it.',
    },
    {
      q: 'What is mapping.txt used for?',
      options: ['Navigation routes', 'De-obfuscating crash stack traces', 'Signing the app', 'Listing permissions'],
      answer: 1,
      why: 'It maps renamed classes and methods back to their original names.',
    },
    {
      q: 'Why must every update be signed with the same key?',
      options: ['For faster installs', 'Android only accepts updates from the original signer', 'Google Play charges per key', 'It isn\'t required'],
      answer: 1,
      why: 'Signature continuity stops anyone else from replacing your app.',
    },
  ],
};

const ci = {
  id: 'ci-builds',
  title: 'Automating Builds: CI and EAS',
  summary: 'Let a clean machine check, build and sign every change.',
  minutes: 9,
  level: 'Intermediate',
  goals: [
    'Why builds belong on CI',
    'Checks before builds',
    'Using secrets for signing',
    'Version codes, artifacts, and EAS Build',
  ],
  legend: [
    { color: 'event', label: 'trigger' },
    { color: 'req', label: 'job' },
    { color: 'ipc', label: 'secret' },
    { color: 'res', label: 'artifact' },
  ],
  scene: {
    nodes: {
      dev: { kind: 'person', at: [-6.5, 0], color: 'amber', label: 'you' },
      github: { at: [-3, -3.5], color: 'slate', label: 'GitHub', sub: 'push / pull request' },
      runner: { at: [1, -3.5], w: 1.8, d: 1.8, color: 'violet', label: 'CI runner', sub: 'fresh Linux machine' },
      checks: { at: [1, 2.5], color: 'amber', label: 'Lint · Test · Types', sub: 'fail fast' },
      secrets: { kind: 'cyl', at: [-3, 3.5], w: 1.2, h: 0.7, color: 'rose', label: 'Secrets', sub: 'keystore, passwords', hidden: true },
      build: { at: [5, -0.5], color: 'green', label: 'gradlew bundleRelease' },
      artifact: { kind: 'cyl', at: [5, 5], w: 1.2, h: 0.7, color: 'cyan', label: 'app-release.aab', hidden: true },
      eas: { at: [5, -6], color: 'cyan', label: 'EAS Build', sub: 'Expo cloud builds', hidden: true },
    },
    links: [['dev', 'github'], ['github', 'runner'], ['runner', 'checks'], ['runner', 'build'], ['secrets', 'runner'], ['build', 'artifact'], ['github', 'eas'], ['eas', 'artifact']],
  },
  steps: [
    {
      short: 'Why CI',
      title: 'Build on a clean machine, every time',
      body: [
        'Continuous Integration (CI) runs your build on a fresh machine for every push and pull request. No forgotten local file or cached state can hide a problem, so "works on my machine" stops being an answer.',
      ],
      idea: 'If CI can build it from a clean checkout, anyone can.',
      flows: [{ path: ['dev', 'github', 'runner'], color: 'event', label: 'git push' }],
      focus: ['github', 'runner'],
    },
    {
      short: 'Checks',
      title: 'Cheap checks first',
      body: [
        'Run the fast checks before the slow build: lint, type-check, unit tests. A failing test after 40 seconds beats a failing build after 10 minutes.',
        'Cache node_modules and Gradle between runs to save minutes.',
      ],
      idea: 'Fail fast: lint and tests before the expensive native build.',
      code: {
        lang: 'yaml',
        text: `# .github/workflows/android.yml
on: [push, pull_request]
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: npm }
      - run: npm ci
      - run: npm run lint && npx tsc --noEmit && npm test`,
      },
      flows: [{ path: ['runner', 'checks'], color: 'req', label: 'npm test' }],
      focus: ['checks'],
    },
    {
      short: 'Secrets',
      title: 'Signing with CI secrets',
      body: [
        'A release build needs your keystore, but it must never be in the repo. Store it base64-encoded as an encrypted CI secret, with its passwords as further secrets, and decode it only during the job.',
        'Secrets are masked in logs and not passed to builds from forks.',
      ],
      idea: 'Keystores live in CI secrets, decoded only inside the job.',
      code: {
        lang: 'yaml',
        text: `      - uses: actions/setup-java@v4
        with: { distribution: temurin, java-version: 17, cache: gradle }
      - run: echo "$KEYSTORE_B64" | base64 -d > upload.keystore
        env: { KEYSTORE_B64: \${{ secrets.KEYSTORE_B64 }} }
      - run: cd android && ./gradlew bundleRelease
        env:
          KEYSTORE_PATH: \${{ github.workspace }}/upload.keystore
          KEYSTORE_PASSWORD: \${{ secrets.KEYSTORE_PASSWORD }}
          KEY_PASSWORD: \${{ secrets.KEY_PASSWORD }}`,
      },
      show: ['secrets'],
      flows: [
        { path: ['secrets', 'runner'], color: 'ipc', label: 'keystore' },
        { path: ['runner', 'build'], color: 'req', delay: 0.6, label: 'build' },
      ],
      focus: ['secrets', 'build'],
    },
    {
      short: 'Artifacts',
      title: 'Version codes and artifacts',
      body: [
        'Google Play rejects an upload whose versionCode isn\'t higher than the last one. Let CI set it, for example from the run number, so nobody has to remember.',
        'Save the .aab, mapping.txt and source maps as build artifacts, so every release can be traced back to a commit.',
      ],
      idea: 'CI owns version numbers and keeps the build outputs for every release.',
      code: {
        lang: 'kotlin',
        text: `defaultConfig {
    versionCode = System.getenv("GITHUB_RUN_NUMBER")?.toInt() ?: 1
    versionName = "1.4.0"
}`,
      },
      show: ['artifact'],
      flows: [{ path: ['build', 'artifact'], color: 'res', label: 'upload-artifact' }],
      focus: ['artifact'],
    },
    {
      short: 'EAS',
      title: 'Or let EAS do it',
      body: [
        'Expo\'s EAS Build runs the same steps in Expo\'s cloud. It can generate and store your keystore, increment version codes, and build from a profile in eas.json. `eas submit` then uploads the result to the Play Store.',
        'It works for bare React Native projects too, not just Expo ones.',
      ],
      idea: 'EAS = managed CI for React Native: credentials, versions, builds and store submission.',
      code: {
        lang: 'bash',
        text: `npx eas-cli build --platform android --profile production
npx eas-cli submit --platform android --latest`,
      },
      show: ['eas'],
      flows: [{ path: ['github', 'eas', 'artifact'], color: 'res', label: 'cloud build' }],
      focus: ['eas'],
    },
  ],
  quiz: [
    {
      q: 'Why run lint and tests before the release build in CI?',
      options: ['They need the APK', 'They are fast, so failures show up in seconds, not minutes', 'Gradle requires it', 'To save disk space'],
      answer: 1,
      why: 'Fail fast: cheap checks catch most problems before the slow native build.',
    },
    {
      q: 'Where should the release keystore live for CI builds?',
      options: ['Committed in the repo', 'In an encrypted CI secret', 'In the README', 'On a public download link'],
      answer: 1,
      why: 'Secrets are encrypted, masked in logs and only decoded inside the job.',
    },
    {
      q: 'Google Play rejects your upload: "versionCode already used". Fix?',
      options: ['Change versionName only', 'Increase versionCode, ideally automatically in CI', 'Rename the app', 'Re-sign with a new key'],
      answer: 1,
      why: 'Every upload needs a higher integer versionCode.',
    },
  ],
};

export default {
  id: 'build-tools',
  title: 'Build Tools',
  color: 'slate',
  lessons: [gradle, variants, metro, r8, ci],
};
