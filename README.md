# Under the Hood — Android & React Native

An interactive course you click through in the browser. Every concept is an
animated isometric diagram you step through, with an explanation, a key idea,
a code sample and a short quiz at the end of each lesson.

**49 lessons in 11 chapters**

| Chapter | Lessons |
| --- | --- |
| 1. Android Basics | From Tap to Running App · The Activity Lifecycle · Intents: Messages Between Screens · The Main Thread and Jank |
| 2. React Native Internals | The Threads of a React Native App · The Bridge vs the New Architecture · From JSX to Android Views |
| 3. Building UIs | Flexbox Layout · State and Re-renders · Long Lists with FlatList |
| 4. Real Apps | Navigation Stacks and Tabs · Fetching and Storing Data · Building and Shipping an APK |
| 5. Security | The App Sandbox and Permissions · Securing Network Traffic · Secrets, Bundles and Deep Links |
| 6. Build Tools | Gradle: How Android Apps Are Built · Build Types, Flavors and Variants · Metro and Babel: the JS Toolchain · Shrinking, Obfuscation and Signing · Automating Builds: CI and EAS |
| 7. Performance & Reliability | Measuring and Speeding Up Startup · Finding Jank with Perfetto · Memory, Leaks and the Low-Memory Killer · ANRs: Why They Happen and How to Fix Them · Background Work and Battery · React Native Performance |
| 8. Kotlin Coroutines & Flow | Suspend Functions and Dispatchers · Structured Concurrency and Cancellation · Cold Flows and Operators · Hot Flows: StateFlow and SharedFlow · Collecting Flows Safely in the UI |
| 9. Compose & App Architecture | Composition and Recomposition · State, Hoisting and Side Effects · Stability and Skipping · App Architecture: Layers and UDF · Dependency Injection with Hilt · Modularisation |
| 10. Data, Offline & Testing | Room in Depth · Offline-First and Sync · Paging 3: Endless Lists · A Testing Strategy That Works · Testing Coroutines, Flows and UI |
| 11. Mobile System Design | How to Approach a Mobile System Design · Realtime: Polling, SSE, WebSockets and Push · Design: An Infinite News Feed · Design: An Offline-Capable Chat App · Design: An Image-Loading Pipeline · Design: A Reliable File Uploader |

Plain JavaScript, no framework. The only dependency is [Vite](https://vite.dev) for the dev server and build.

## Run it

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # static site in dist/
npm run preview   # serve the built site
```

`dist/` is plain static files: deploy it to Vercel, Netlify, GitHub Pages, or any web server.

Keyboard: `←` `→` step · `R` replay · `Space` pause.

## How it's built

```
index.html              page shell + inline script that applies dark mode before first paint
src/
  main.js               top bar, hash router (#app-launch-3, #cheatsheet), keyboard shortcuts, theme
  style.css             all styling; colours are CSS variables, so dark mode just swaps values
  engine/               the reusable diagram engine (knows nothing about Android)
    iso.js              isometric projection: grid (x, y, z) → screen pixels
    shapes.js           draws boxes, cylinders, phones, people as three shaded faces
    stage.js            builds the SVG scene, applies each step, animates nodes and packets
    svg.js              createElementNS helper
  lessons/              the course content, as plain data
    index.js            chapter list
    01-android-basics.js … 04-real-apps.js
  ui/
    lesson-view.js      lesson screen: stage + step card + step bar
    quiz.js             end-of-lesson quiz
    sidebar.js          course outline and progress
    cheatsheet.js       generated from every lesson's key ideas
    store.js            progress in localStorage
    highlight.js        tiny syntax highlighter
    dom.js              escaping and icons
```

### The isometric trick

There is no 3D library. A point on the floor grid `(x, y)` with height `z` is drawn at

```
screenX = (x - y) * TILE_W / 2
screenY = (x + y) * TILE_H / 2 - z * LIFT
```

A box is three polygons (top, left and right faces) built from its corners
using that formula. The CSS classes `.t`, `.l` and `.r` give each face a
lighter or darker shade, which makes it look solid.

### Animation

`stage.js` runs one `requestAnimationFrame` loop:

- **Nodes** glide toward their target position each frame (`cur += (target - cur) * k`), so moving a node in a step animates it.
- **Packets** (the coloured dots) travel along a list of node ids. Their position is worked out from a clock, so Replay just resets the clock and Pause stops it.
- Showing, hiding and focusing nodes are CSS classes with transitions.
- `prefers-reduced-motion` turns off the gliding and parks packets mid-way.

## Writing a lesson

A lesson is an object in one of the chapter files:

```js
{
  id: 'my-lesson',                 // used in the URL
  title: 'My Lesson',
  summary: 'One sentence.',
  minutes: 6, level: 'Beginner',
  goals: ['What you will learn', '…'],
  legend: [{ color: 'req', label: 'request' }],      // packet colours shown under the stage

  scene: {
    nodes: {
      // at: [column, row] in screen terms (or pos: [x, y] on the grid)
      app:  { at: [-3, 0], color: 'green', label: 'App', sub: 'caption' },
      db:   { kind: 'cyl', at: [3, 0], color: 'cyan', label: 'Database', hidden: true },
    },
    links: [['app', 'db']],          // dashed lines on the floor
  },

  steps: [
    {
      short: 'Ask',                  // label in the step bar
      title: 'The app asks for data',
      body: ['Paragraph one. `inline code` works.', 'Paragraph two.'],
      idea: 'The one-sentence takeaway.',             // optional
      code: { lang: 'kotlin', text: '…' },           // optional: kotlin, js, jsx, ts, xml, yaml, toml, properties, bash
      stats: [{ label: 'Latency', value: '120 ms', tone: 'bad' }],   // optional chips

      show: ['db'], hide: [],        // cumulative: stays shown in later steps
      set: { app: { color: 'rose', sub: 'busy', at: [-4, 1] } },     // cumulative changes
      focus: ['app', 'db'],          // this step only: highlight these, dim the rest
      flows: [                       // this step only: animated packets
        { path: ['app', 'db'], color: 'req', label: 'query', back: true, delay: 0 },
      ],
    },
  ],

  quiz: [{ q: 'Question?', options: ['A', 'B'], answer: 1, why: 'Because…' }],
}
```

**Node options:** `kind`: `box` (default), `cyl`, `plate`, `phone` or `person`. Also `w`, `d`, `h` (size in grid units), `z` (raise it off the floor), and `labelSide: 'right'` (put the label beside the shape).

**Colours:** `green`, `cyan`, `violet`, `amber`, `rose`, `slate`.

**Packet colours:** `req`, `res`, `ipc`, `event`, `bad`. With `back: true` the packet returns along the same path, coloured with `backColor` (default `res`).

The camera frames itself around every position a node takes in any step, so you never set a zoom.
