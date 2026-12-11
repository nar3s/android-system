// Chapter 5 — Security.

const sandbox = {
  id: 'app-sandbox',
  title: 'The App Sandbox and Permissions',
  summary: 'How Android keeps apps apart, and how an app asks for more.',
  minutes: 9,
  level: 'Beginner',
  goals: [
    'Why one app can\'t read another app\'s files',
    'Install-time vs runtime permissions',
    'Handling "Deny" gracefully',
    'Asking for less: photo picker, scoped storage',
  ],
  legend: [
    { color: 'req', label: 'access' },
    { color: 'ipc', label: 'Binder call' },
    { color: 'event', label: 'user decision' },
    { color: 'bad', label: 'denied' },
  ],
  scene: {
    nodes: {
      shop: { at: [-6, -1], color: 'green', label: 'Shop app', sub: 'Linux user u0_a142' },
      other: { at: [-6, 4.5], color: 'rose', label: 'Other app', sub: 'Linux user u0_a198' },
      files: { kind: 'cyl', at: [-2, -4.5], color: 'green', label: '/data/data/com.shop', sub: 'private files' },
      system: { at: [1, 1], w: 1.8, d: 1.8, color: 'violet', label: 'system_server', sub: 'checks permissions' },
      camera: { at: [5, -2.5], color: 'amber', label: 'Camera', sub: 'CAMERA' },
      contacts: { kind: 'cyl', at: [5, 4], color: 'cyan', label: 'Contacts', sub: 'READ_CONTACTS' },
      you: { kind: 'person', at: [-1.5, 6], color: 'amber', label: 'you', hidden: true },
    },
    links: [['shop', 'files'], ['shop', 'system'], ['other', 'system'], ['system', 'camera'], ['system', 'contacts'], ['system', 'you']],
  },
  steps: [
    {
      short: 'Sandbox',
      title: 'Every app is its own Linux user',
      body: [
        'When an app is installed, Android gives it a unique Linux user ID. Its private folder (/data/data/<package>) belongs to that user only.',
        'Another app trying to read your files is stopped by the Linux kernel itself, not by your code. This is the app sandbox.',
      ],
      idea: 'Isolation is enforced by the kernel: apps can\'t touch each other\'s private files or memory.',
      flows: [
        { path: ['shop', 'files'], color: 'req', label: 'read ✓' },
        { path: ['other', 'files'], color: 'bad', label: 'denied', delay: 0.6 },
      ],
      focus: ['shop', 'other', 'files'],
    },
    {
      short: 'Ask system',
      title: 'Everything else goes through the system',
      body: [
        'To use the camera, contacts or location, the app asks system_server over Binder. The system checks whether the app holds the right permission before doing anything.',
        '"Normal" permissions such as INTERNET are low-risk and granted automatically at install, as long as they are declared in the manifest.',
      ],
      idea: 'Permissions are checked by the system on every request, not by the app.',
      code: {
        lang: 'xml',
        text: `<!-- AndroidManifest.xml -->
<uses-permission android:name="android.permission.INTERNET" />
<uses-permission android:name="android.permission.CAMERA" />`,
      },
      flows: [{ path: ['shop', 'system', 'camera'], color: 'ipc', label: 'open camera' }],
      focus: ['system'],
    },
    {
      short: 'Runtime',
      title: 'Dangerous permissions need the user',
      body: [
        'Camera, microphone, location and contacts are "dangerous" permissions. Declaring them isn\'t enough: the app must ask at runtime and the user decides.',
        'Ask at the moment the feature is used ("Scan a barcode" → camera prompt), not at launch. Users say yes far more often when the reason is obvious.',
      ],
      idea: 'Ask in context, right when the user taps the feature that needs it.',
      code: {
        lang: 'kotlin',
        text: `val askCamera = registerForActivityResult(
    ActivityResultContracts.RequestPermission()
) { granted -> if (granted) startScanner() else showWhyNeeded() }

askCamera.launch(Manifest.permission.CAMERA)`,
      },
      show: ['you'],
      flows: [{ path: ['system', 'you'], color: 'event', back: true, backColor: 'event', label: 'Allow camera?' }],
      focus: ['you', 'system'],
    },
    {
      short: 'Denied',
      title: 'When the user says no',
      body: [
        'If the user denies a permission, the call fails. Your app must keep working: hide the feature or explain what it needs. If they deny twice, Android stops showing the prompt, and only Settings can change it.',
        'Users can also revoke permissions any time, and Android auto-resets permissions of apps not used for months. Check every time, not once.',
      ],
      idea: 'Treat every permission as optional and revocable. Check before each use.',
      flows: [{ path: ['shop', 'system', 'contacts'], color: 'bad', label: 'denied' }],
      focus: ['contacts'],
    },
    {
      short: 'Ask less',
      title: 'The best permission is none',
      body: [
        'Many features no longer need a permission. The photo picker lets the user choose images without granting storage access. Scoped storage lets you save into your own folders freely. Location can be approximate or one-time only.',
        'In React Native, PermissionsAndroid wraps the same runtime prompt.',
      ],
      idea: 'Request the smallest permission that works, or use a system picker and need none.',
      code: {
        lang: 'js',
        text: `const result = await PermissionsAndroid.request(
  PermissionsAndroid.PERMISSIONS.CAMERA,
  { title: 'Scan barcodes', message: 'Camera is used only to scan.', buttonPositive: 'OK' },
);
if (result === PermissionsAndroid.RESULTS.GRANTED) openScanner();`,
      },
      flows: [{ path: ['shop', 'system', 'camera'], color: 'req', label: 'only what\'s needed' }],
    },
  ],
  quiz: [
    {
      q: 'What stops one app from reading another app\'s private files?',
      options: ['The Play Store', 'Each app runs as its own Linux user, enforced by the kernel', 'Encryption in the app\'s code', 'Nothing, if both apps are installed'],
      answer: 1,
      why: 'The sandbox is built on Linux user IDs and file permissions.',
    },
    {
      q: 'Which needs a runtime prompt?',
      options: ['INTERNET', 'VIBRATE', 'CAMERA', 'ACCESS_NETWORK_STATE'],
      answer: 2,
      why: 'Camera is a dangerous permission; the others are normal and granted at install.',
    },
    {
      q: 'The best moment to ask for location is…',
      options: ['On the first launch', 'When the user taps a feature that needs it', 'In the Play Store listing', 'After a crash'],
      answer: 1,
      why: 'In-context requests make the reason obvious and are accepted far more often.',
    },
  ],
};

const network = {
  id: 'network-security',
  title: 'Securing Network Traffic',
  summary: 'What a stranger on the same Wi-Fi can see, and how HTTPS and pinning stop them.',
  minutes: 10,
  level: 'Intermediate',
  goals: [
    'Why plain HTTP is readable by anyone nearby',
    'What HTTPS and certificates actually check',
    'Man-in-the-middle attacks and "trust all" bugs',
    'Certificate pinning and token handling',
  ],
  legend: [
    { color: 'req', label: 'encrypted' },
    { color: 'ipc', label: 'certificate' },
    { color: 'bad', label: 'readable / stolen' },
    { color: 'res', label: 'response' },
  ],
  scene: {
    nodes: {
      app: { at: [-6, 0], w: 1.8, d: 1.8, color: 'green', label: 'Your app' },
      wifi: { at: [-1.5, -2.5], color: 'amber', label: 'Café Wi-Fi', sub: 'shared network' },
      attacker: { kind: 'person', at: [-1.5, 3.5], color: 'rose', label: 'attacker', hidden: true },
      server: { at: [4, 0], w: 1.8, d: 1.8, color: 'slate', label: 'api.shop.example', sub: 'your server' },
      cert: { at: [4, -5], w: 1.2, d: 1.2, h: 0.35, color: 'violet', label: 'Certificate', sub: 'signed by a trusted CA', hidden: true },
    },
    links: [['app', 'wifi'], ['wifi', 'server'], ['wifi', 'attacker'], ['cert', 'server'], ['app', 'attacker'], ['attacker', 'server']],
  },
  steps: [
    {
      short: 'HTTP',
      title: 'Plain HTTP is a postcard',
      body: [
        'Over http://, requests travel as plain text. Anyone on the same network, or any router along the way, can read them, including passwords and tokens, and can change the response too.',
      ],
      idea: 'HTTP has no secrecy and no integrity. Never send anything over it.',
      stats: [{ label: 'Visible to others', value: 'everything', tone: 'bad' }],
      show: ['attacker'],
      flows: [
        { path: ['app', 'wifi', 'server'], color: 'bad', label: 'password=hunter2' },
        { path: ['wifi', 'attacker'], color: 'bad', delay: 0.95, label: 'copy' },
      ],
      focus: ['wifi', 'attacker'],
    },
    {
      short: 'HTTPS',
      title: 'HTTPS: encrypted and verified',
      body: [
        'With https://, TLS encrypts the traffic. Before any data is sent, the server shows a certificate proving it really is api.shop.example, signed by a certificate authority (CA) the phone trusts.',
        'Since Android 9, apps block cleartext HTTP by default. Keep it that way, and allow exceptions per domain only if you truly must.',
      ],
      idea: 'TLS gives secrecy (encryption) and identity (the certificate). Both matter.',
      code: {
        lang: 'xml',
        text: `<!-- res/xml/network_security_config.xml -->
<network-security-config>
  <base-config cleartextTrafficPermitted="false" />
</network-security-config>`,
      },
      show: ['cert'],
      set: { attacker: { sub: 'sees only noise' } },
      flows: [
        { path: ['cert', 'server', 'app'], color: 'ipc', label: 'certificate' },
        { path: ['app', 'wifi', 'server'], color: 'req', delay: 1.9, label: 'encrypted' },
      ],
      focus: ['cert', 'server'],
    },
    {
      short: 'MITM',
      title: 'Man-in-the-middle',
      body: [
        'An attacker can pretend to be your server with their own certificate. Normally verification fails. But it works if the app trusts any certificate, a "fix" copied from Stack Overflow to silence an error, or if the device trusts a CA the attacker controls.',
        'Since Android 7, apps ignore user-installed CAs by default. Never ship a TrustManager or hostname verifier that accepts everything.',
      ],
      idea: 'Never disable certificate checks, not even "just for testing" (it ships).',
      code: {
        lang: 'kotlin',
        text: `// ❌ NEVER: accepts every certificate, including the attacker's
object TrustAll : X509TrustManager {
    override fun checkServerTrusted(c: Array<X509Certificate>, a: String) {}
    // …
}`,
      },
      set: { attacker: { sub: 'fake certificate' } },
      flows: [{ path: ['app', 'attacker', 'server'], color: 'bad', label: 'intercepted' }],
      focus: ['attacker'],
    },
    {
      short: 'Pinning',
      title: 'Certificate pinning',
      body: [
        'For extra protection, the app can "pin" the server\'s public key: it accepts only certificates with that key, even if some other CA vouches for an impostor.',
        'Pinning has a cost: if you rotate keys without updating the app, every request fails. Always pin a backup key and set an expiry.',
      ],
      idea: 'Pinning trusts your key, not every CA. Pin a backup key or risk locking users out.',
      code: {
        lang: 'xml',
        text: `<domain-config>
  <domain includeSubdomains="true">api.shop.example</domain>
  <pin-set expiration="2027-12-31">
    <pin digest="SHA-256">base64 SHA-256 of your current key</pin>
    <pin digest="SHA-256">base64 SHA-256 of your backup key</pin>
  </pin-set>
</domain-config>`,
      },
      set: { attacker: { sub: 'blocked' } },
      flows: [
        { path: ['app', 'attacker'], color: 'bad', label: 'wrong key ✗', once: false },
        { path: ['app', 'wifi', 'server'], color: 'req', delay: 0.6, label: 'pinned ✓' },
      ],
      focus: ['app', 'server'],
    },
    {
      short: 'Tokens',
      title: 'Tokens, not passwords',
      body: [
        'After login, the server returns a short-lived access token (minutes) and a longer-lived refresh token. The app sends the access token on each request and never stores the password.',
        'Keep tokens in the Keystore (see "Fetching and Storing Data"), never log them, and revoke them on the server when the user logs out.',
      ],
      idea: 'Short-lived access tokens, refresh tokens in secure storage, revoke on logout.',
      code: {
        lang: 'js',
        text: `const res = await fetch('https://api.shop.example/orders', {
  headers: { Authorization: \`Bearer \${accessToken}\` },
});
if (res.status === 401) await refreshTokens(); // then retry once`,
      },
      hide: ['attacker'],
      flows: [{ path: ['app', 'wifi', 'server'], color: 'req', back: true, label: 'Bearer …' }],
      focus: ['app', 'server'],
    },
  ],
  quiz: [
    {
      q: 'What does the TLS certificate prove?',
      options: ['That the app is genuine', 'That the server really is the domain you asked for', 'That the data is compressed', 'That the user is logged in'],
      answer: 1,
      why: 'The certificate, signed by a trusted CA, binds the server\'s key to its domain name.',
    },
    {
      q: 'A teammate adds a TrustManager that accepts all certificates "to fix an SSL error". What\'s the risk?',
      options: ['Slower requests', 'Anyone on the network can impersonate your server', 'None in release builds', 'The app gets bigger'],
      answer: 1,
      why: 'Disabling verification removes TLS\'s identity check entirely.',
    },
    {
      q: 'Why should you always pin a backup key?',
      options: ['Android requires two', 'If the main key rotates, the app would reject your own server', 'It makes requests faster', 'For iOS compatibility'],
      answer: 1,
      why: 'Without a backup, a key change breaks every installed copy until users update.',
    },
  ],
};

const secrets = {
  id: 'app-secrets',
  title: 'Secrets, Bundles and Deep Links',
  summary: 'Your app ships to attackers too. Design as if they can read every line.',
  minutes: 10,
  level: 'Intermediate',
  goals: [
    'Why nothing inside the APK or JS bundle is secret',
    'Keeping secret keys on a backend',
    'Treating deep links as untrusted input',
    'Using WebViews safely',
  ],
  legend: [
    { color: 'req', label: 'normal request' },
    { color: 'bad', label: 'attack' },
    { color: 'ipc', label: 'message' },
  ],
  scene: {
    nodes: {
      bundle: { kind: 'cyl', at: [-6, -1], color: 'slate', label: 'APK + JS bundle', sub: 'on every phone' },
      decomp: { at: [-2, -5], color: 'rose', label: 'Decompiler', sub: 'jadx · hermes-dec' },
      app: { at: [-1.5, 1.5], w: 1.8, d: 1.8, color: 'cyan', label: 'Your app' },
      backend: { at: [3.5, -1.5], w: 1.8, d: 1.8, color: 'green', label: 'Your backend', sub: 'keeps the secret key' },
      payment: { at: [6.5, -5.5], color: 'violet', label: 'Payment API', sub: 'charges real money' },
      link: { at: [-6, 5], w: 1.3, d: 1.3, h: 0.4, color: 'amber', label: 'Malicious link', sub: 'shop://pay?to=evil', hidden: true },
      web: { at: [3.5, 5], color: 'slate', label: 'WebView', sub: 'loads web pages', hidden: true },
    },
    links: [['bundle', 'decomp'], ['decomp', 'payment'], ['app', 'backend'], ['backend', 'payment'], ['link', 'app'], ['web', 'app']],
  },
  steps: [
    {
      short: 'Public',
      title: 'Your app is public code',
      body: [
        'Anyone can download your APK and unpack it. DEX code decompiles back to readable Java with tools like jadx. Hermes bytecode can be disassembled too, and every string literal is right there.',
        'Assume an attacker can read all your code and change it.',
      ],
      idea: 'Anything inside the app (code, strings, keys, .env values) is public.',
      flows: [{ path: ['bundle', 'decomp'], color: 'bad', label: 'unpack' }],
      focus: ['bundle', 'decomp'],
    },
    {
      short: 'Leaked key',
      title: 'A secret key in the app is a leaked key',
      body: [
        'Putting a payment or AI provider secret in a .env file doesn\'t hide it. Tools like react-native-config embed those values in the build, so the decompiler finds them in minutes, and someone else starts spending your money.',
        'Obfuscation only slows this down. It is not protection.',
      ],
      idea: 'Never ship a secret key in a mobile app. Obfuscation is not encryption.',
      code: {
        lang: 'js',
        text: `// ❌ ends up in the bundle, in plain sight
const stripe = new Stripe(Config.STRIPE_SECRET_KEY);`,
      },
      stats: [{ label: 'Time to extract', value: 'minutes', tone: 'bad' }],
      flows: [{ path: ['bundle', 'decomp', 'payment'], color: 'bad', label: 'stolen key' }],
      focus: ['decomp', 'payment'],
    },
    {
      short: 'Backend',
      title: 'Put secrets behind your backend',
      body: [
        'The app calls your backend with the user\'s token. The backend checks who the user is and what they may do, then calls the payment API with the secret key it keeps.',
        'Some keys are designed to be public (a Maps key restricted to your package name and signing certificate, a Stripe publishable key). Those are fine in the app.',
      ],
      idea: 'Secret keys live on servers. The app only holds the user\'s own short-lived token.',
      code: {
        lang: 'js',
        text: `// ✅ the app asks YOUR server; the secret never leaves it
await fetch('https://api.shop.example/checkout', {
  method: 'POST',
  headers: { Authorization: \`Bearer \${token}\` },
  body: JSON.stringify({ cartId }),
});`,
      },
      flows: [{ path: ['app', 'backend', 'payment'], color: 'req', label: 'checkout' }],
      focus: ['app', 'backend'],
    },
    {
      short: 'Deep links',
      title: 'Deep links are untrusted input',
      body: [
        'Any website, message or other app can open shop://pay?to=evil&amount=500. If your screen trusts those params and acts immediately, an attacker can trigger actions with one tap.',
        'Validate every param, never perform sensitive actions straight from a link (show a confirmation screen), and use verified https App Links so other apps can\'t claim your URLs.',
      ],
      idea: 'A deep link is a form anyone can fill in. Validate it and confirm before acting.',
      code: {
        lang: 'js',
        text: `function PayScreen({ route }) {
  const amount = Number(route.params?.amount);
  if (!Number.isFinite(amount) || amount <= 0) return <InvalidLink />;
  return <ConfirmPayment amount={amount} to={route.params.to} />; // user must confirm
}`,
      },
      show: ['link'],
      flows: [{ path: ['link', 'app'], color: 'bad', label: 'pay?to=evil' }],
      focus: ['link', 'app'],
    },
    {
      short: 'WebViews',
      title: 'WebViews: a browser inside your app',
      body: [
        'A WebView that loads arbitrary URLs and listens to postMessage gives any web page a channel into your app. An injected script could ask your app to do things on the user\'s behalf.',
        'Load only your own https origins, check where each message comes from, keep file access off, and open everything else in the real browser.',
      ],
      idea: 'Allow-list origins, validate every message, and send other links to the browser.',
      code: {
        lang: 'jsx',
        text: `<WebView
  source={{ uri: 'https://help.shop.example' }}
  originWhitelist={['https://help.shop.example']}
  allowFileAccess={false}
  onMessage={(e) => {
    if (!e.nativeEvent.url.startsWith('https://help.shop.example/')) return;
    handle(JSON.parse(e.nativeEvent.data));
  }}
/>`,
      },
      show: ['web'],
      flows: [{ path: ['web', 'app'], color: 'ipc', label: 'postMessage' }],
      focus: ['web'],
    },
    {
      short: 'Layers',
      title: 'Defence in depth',
      body: [
        'No single trick makes an app safe, so stack layers: R8 shrinks and obfuscates release builds, the Play Integrity API lets your server check that a request comes from your genuine app (verify it on the server, not in the app), and npm audit and Dependabot catch vulnerable libraries.',
        'Don\'t log tokens or personal data. Logs end up in crash reports.',
      ],
      idea: 'Assume each layer can fail. The server makes the final security decisions.',
      code: {
        lang: 'bash',
        text: `# android/app/build.gradle  →  release { minifyEnabled true }
npm audit --omit=dev       # known-vulnerable dependencies`,
      },
      flows: [{ path: ['app', 'backend'], color: 'req', label: 'integrity token' }],
      focus: ['backend'],
    },
  ],
  quiz: [
    {
      q: 'Is an API secret in a .env file safe in a React Native app?',
      options: ['Yes, .env files are encrypted', 'Yes, if the app is obfuscated', 'No, it is embedded in the bundle and can be extracted', 'Only with Hermes'],
      answer: 2,
      why: 'Build-time config ends up in the app. Keep secret keys on a server.',
    },
    {
      q: 'A deep link opens a "send money" screen with the amount pre-filled. What must the app do?',
      options: ['Send immediately for convenience', 'Validate the params and ask the user to confirm', 'Ignore deep links', 'Encrypt the URL'],
      answer: 1,
      why: 'Anyone can craft a link, so never act on one without validation and confirmation.',
    },
    {
      q: 'Where should a Play Integrity verdict be checked?',
      options: ['In the app', 'On your server', 'In the WebView', 'It checks itself'],
      answer: 1,
      why: 'An attacker controls the app, so the server must make the decision.',
    },
  ],
};

export default {
  id: 'security',
  title: 'Security',
  color: 'rose',
  lessons: [sandbox, network, secrets],
};
