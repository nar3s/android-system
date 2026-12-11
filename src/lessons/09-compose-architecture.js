// Chapter 9 — Compose & app architecture.

const recomposition = {
  id: 'compose-recomposition',
  title: 'Composition and Recomposition',
  summary: 'How Compose turns functions into UI, tracks which state each part reads, and re-runs only what changed.',
  minutes: 10,
  level: 'Intermediate',
  goals: [
    'What a composable actually emits, and where it is kept',
    'How the snapshot system tracks state reads',
    'Why a state change re-runs only the scopes that read it',
    'The three phases, and deferring reads to layout or draw',
  ],
  legend: [
    { color: 'req', label: 'composition' },
    { color: 'ipc', label: 'state read / write' },
    { color: 'event', label: 'invalidation' },
    { color: 'res', label: 'frame' },
  ],
  scene: {
    nodes: {
      state: { kind: 'cyl', at: [-1.5, -6], color: 'violet', label: 'MutableState', sub: 'count = 0' },
      snapshot: { at: [-6, -3], color: 'amber', label: 'Snapshot system', sub: 'records reads and writes' },
      recomposer: { at: [-6, 3], color: 'slate', label: 'Recomposer', sub: 'waits for the next frame', hidden: true },
      screen: { at: [-1.5, -0.5], w: 1.8, d: 1.8, color: 'green', label: 'CounterScreen()', sub: 'owns the state' },
      header: { at: [3.5, -4], color: 'green', label: 'Header()', sub: 'reads no state' },
      countText: { at: [3.5, 2], color: 'green', label: 'CountText()', sub: 'reads count' },
      slots: { kind: 'cyl', at: [-1.5, 5], color: 'cyan', label: 'Slot table', sub: 'the composition in memory' },
      frame: { kind: 'phone', at: [7.5, -1], color: 'slate', label: 'Screen', sub: 'layout · draw' },
    },
    links: [
      ['state', 'snapshot'], ['snapshot', 'recomposer'], ['screen', 'header'], ['screen', 'countText'],
      ['screen', 'slots'], ['countText', 'frame'], ['header', 'frame'],
    ],
  },
  steps: [
    {
      short: 'Emit',
      title: 'Composables emit a tree, they don\'t return one',
      body: [
        'A @Composable function returns Unit. While it runs, it emits nodes into the current composition, and the runtime stores them, together with remembered values and the position of every call, in a structure called the slot table.',
        'The compiler plugin rewrites every composable to take a hidden Composer parameter, which is how the runtime knows where in the tree each call belongs. That is also why you can only call composables from other composables.',
      ],
      idea: 'Composition is running your functions to build (or update) a tree the runtime keeps in the slot table.',
      code: {
        lang: 'kotlin',
        text: `@Composable
fun CounterScreen() {
    var count by remember { mutableIntStateOf(0) }   // state lives here
    Column {
        Header()                                     // reads no state
        CountText(count = { count })                 // pass a way to read it
        Button(onClick = { count++ }) { Text("Add") }
    }
}

@Composable
fun CountText(count: () -> Int) {
    Text("Count: \${count()}")                        // the read happens here
}`,
      },
      flows: [
        { path: ['screen', 'header'], color: 'req', label: 'emit' },
        { path: ['screen', 'countText'], color: 'req', delay: 0.3 },
        { path: ['screen', 'slots'], color: 'req', delay: 0.6, label: 'store' },
      ],
      focus: ['screen', 'header', 'countText', 'slots'],
    },
    {
      short: 'Track reads',
      title: 'The snapshot system records every read',
      body: [
        'mutableStateOf creates a snapshot state object. When a composable reads `.value` (directly or through `by`), the snapshot system notes which recompose scope was running at the time. Here the read happens inside CountText, so CountText\'s scope is recorded.',
        'Where the read happens matters. Had CounterScreen written `CountText(count)`, the read would be in CounterScreen\'s scope (Column is inline and has no scope of its own). That is usually fine; the lambda trick only pays off for state that changes very often.',
      ],
      idea: 'Compose doesn\'t diff the whole tree: it remembers exactly which scopes read which state.',
      flows: [
        { path: ['state', 'countText'], color: 'ipc', label: 'read' },
        { path: ['countText', 'snapshot'], color: 'ipc', delay: 0.6, label: 'scope noted' },
      ],
      focus: ['state', 'countText', 'snapshot'],
    },
    {
      short: 'Invalidate',
      title: 'A write invalidates only the readers',
      body: [
        'Tapping the button runs `count++`, a write to the state object. When the write is applied, the snapshot system tells the Recomposer, which marks only the scopes that read `count` as invalid. Header and CounterScreen are untouched.',
        'Nothing re-runs immediately. The Recomposer waits for the next frame, so ten writes in one frame cause one recomposition, not ten.',
      ],
      idea: 'State writes mark reader scopes invalid; recomposition happens once, on the next frame.',
      show: ['recomposer'],
      set: {
        state: { sub: 'count = 1' },
        countText: { color: 'amber', sub: 'invalid' },
      },
      flows: [
        { path: ['state', 'snapshot'], color: 'ipc', label: 'write' },
        { path: ['snapshot', 'recomposer'], color: 'event', delay: 0.6, label: 'invalidate' },
      ],
      focus: ['state', 'snapshot', 'recomposer', 'countText'],
    },
    {
      short: 'Recompose',
      title: 'Only CountText runs again',
      body: [
        'On the frame, the Recomposer re-runs CountText from the top. Its Text call gets a new string, so the runtime updates that node in the slot table. Header is not called at all.',
        'Contrast with React: a state change re-renders the owning component and, by default, all its children unless they are memoised (React.memo, or the React Compiler doing it for you). Compose starts from the reader and skips by default.',
        'Recomposition can run often, skip any scope, and happen in any order, so composables must be free of side effects. Never write to a database or log analytics in a composable body.',
      ],
      idea: 'Recomposition is scoped to readers, so composables must be fast, idempotent and side-effect free.',
      set: {
        countText: { color: 'green', sub: 'recomposed' },
        header: { color: 'slate', sub: 'not called' },
        screen: { color: 'slate', sub: 'not called' },
      },
      flows: [
        { path: ['recomposer', 'countText'], color: 'req', label: 'recompose' },
        { path: ['countText', 'slots'], color: 'req', delay: 0.8, label: 'update node' },
      ],
      focus: ['recomposer', 'countText', 'slots'],
    },
    {
      short: 'Phases',
      title: 'Composition, layout, drawing',
      body: [
        'Every frame has three phases. Composition decides what UI exists. Layout measures and places each node. Drawing renders it to a canvas. Each phase tracks its own state reads.',
        'So a state read only re-triggers the phase it happened in, and everything after it. A read during composition re-runs all three; a read during layout skips composition; a read during drawing only redraws.',
      ],
      idea: 'Compose tracks reads per phase: the later the read, the less work a change causes.',
      set: {
        header: { color: 'green', sub: 'reads no state' },
        screen: { color: 'green', sub: 'owns the state' },
      },
      flows: [
        { path: ['screen', 'countText', 'frame'], color: 'req', label: 'compose' },
        { path: ['countText', 'frame'], color: 'res', delay: 1.2, label: 'layout · draw' },
      ],
      focus: ['countText', 'frame'],
    },
    {
      short: 'Defer reads',
      title: 'Defer fast-changing reads',
      body: [
        'A collapsing header that reads the scroll offset during composition recomposes on every scroll frame. Pass a lambda modifier instead: Modifier.offset { } is called during layout, so the read happens there and composition is skipped entirely.',
        'The same goes for drawing: Modifier.drawBehind { } and graphicsLayer { } read in the draw phase. Use them for animated colours, alpha and translation.',
      ],
      idea: 'For state that changes every frame, read it in a lambda modifier so only layout or draw re-runs.',
      code: {
        lang: 'kotlin',
        text: `// ❌ read in composition: recomposes on every scroll frame
Box(Modifier.offset(y = (listState.firstVisibleItemScrollOffset / 2).dp))

// ✅ read in layout: composition is skipped
Box(Modifier.offset { IntOffset(0, listState.firstVisibleItemScrollOffset / 2) })

// ✅ read in draw: only redraws
Box(Modifier.graphicsLayer { alpha = fade.value })`,
      },
      set: { state: { label: 'Scroll state', sub: 'changes every frame' }, frame: { sub: 'layout only' } },
      flows: [
        { path: ['state', 'frame'], color: 'ipc', label: 'read in layout' },
      ],
      focus: ['state', 'frame'],
    },
  ],
  quiz: [
    {
      q: 'A composable reads `count.value`. What happens when count changes?',
      options: [
        'The whole screen recomposes',
        'The scope that read it is invalidated and re-runs on the next frame',
        'Nothing until you call invalidate()',
        'The composable re-runs immediately, synchronously',
      ],
      answer: 1,
      why: 'The snapshot system recorded the read, so only that scope is invalidated, and the Recomposer re-runs it on the next frame.',
    },
    {
      q: 'Why use Modifier.offset { … } instead of Modifier.offset(y = …) for a scroll-driven header?',
      options: [
        'It is the only one that supports pixels',
        'The lambda is read during layout, so composition is skipped on each scroll frame',
        'It runs on a background thread',
        'It avoids the slot table',
      ],
      answer: 1,
      why: 'Deferring the read to the layout phase means a change re-runs layout (and draw), not composition.',
    },
    {
      q: 'Why must composables be free of side effects?',
      options: [
        'Kotlin forbids it',
        'Recomposition can run often, skip scopes and happen in any order, so the effect could run any number of times',
        'Side effects are slower in Compose',
        'They block the RenderThread',
      ],
      answer: 1,
      why: 'You do not control when or how often a composable runs, so effects belong in effect APIs or the ViewModel.',
    },
  ],
};

const stateEffects = {
  id: 'compose-state-effects',
  title: 'State, Hoisting and Side Effects',
  summary: 'Where Compose state should live, how it survives rotation, and how to talk safely to the outside world.',
  minutes: 11,
  level: 'Intermediate',
  goals: [
    'remember vs rememberSaveable',
    'State hoisting and stateless composables',
    'LaunchedEffect, DisposableEffect and SideEffect',
    'rememberUpdatedState, derivedStateOf and the classic mistakes',
  ],
  legend: [
    { color: 'req', label: 'state down' },
    { color: 'event', label: 'event up' },
    { color: 'ipc', label: 'save / restore' },
    { color: 'bad', label: 'mistake' },
  ],
  scene: {
    nodes: {
      vm: { at: [-6.5, -4], color: 'violet', label: 'SearchViewModel', sub: 'screen-level state', hidden: true },
      saved: { kind: 'cyl', at: [-6.5, 2], color: 'amber', label: 'Saved state', sub: 'Bundle, survives death', hidden: true },
      screen: { at: [-2, -1], w: 1.8, d: 1.8, color: 'green', label: 'SearchScreen()', sub: 'remember { query }' },
      field: { at: [3.5, -5], color: 'cyan', label: 'SearchField()', sub: 'value + onValueChange' },
      results: { at: [3.5, 0.5], color: 'cyan', label: 'ResultList()', sub: 'shows results' },
      effect: { at: [-2, 5], color: 'rose', label: 'LaunchedEffect', sub: 'coroutine, keyed', hidden: true },
      world: { at: [3.5, 6], color: 'slate', label: 'Outside world', sub: 'listeners, analytics', hidden: true },
    },
    links: [
      ['vm', 'screen'], ['saved', 'screen'], ['screen', 'field'], ['screen', 'results'],
      ['screen', 'effect'], ['effect', 'world'],
    ],
  },
  steps: [
    {
      short: 'remember',
      title: 'remember keeps a value across recompositions',
      body: [
        'A composable is a function, so local variables reset each time it runs. remember { } stores the value in the slot table at that call site and hands it back on every recomposition.',
        'It lasts only as long as the composable stays in the composition. Rotate the phone and the Activity is recreated, the composition with it, and the value is gone.',
      ],
      idea: 'remember survives recomposition, not configuration changes or process death.',
      code: {
        lang: 'kotlin',
        text: `@Composable
fun SearchScreen() {
    var query by remember { mutableStateOf("") }      // lost on rotation
    val formatter = remember { DecimalFormat("#,##0") } // cache, not state
    SearchField(value = query, onValueChange = { query = it })
}`,
      },
      flows: [{ path: ['screen', 'field'], color: 'req', label: 'query' }],
      focus: ['screen', 'field'],
    },
    {
      short: 'Saveable',
      title: 'rememberSaveable survives rotation and process death',
      body: [
        'rememberSaveable writes the value into the saved instance state Bundle. It comes back after a configuration change, and after the system kills your process in the background and the user returns.',
        'A Bundle is small and must hold Parcelable or primitive data, so save the query or a selected id, never a list of results. Use a custom Saver for your own types.',
      ],
      idea: 'Use rememberSaveable for small UI state the user would be annoyed to lose, like typed text or a selected tab.',
      code: {
        lang: 'kotlin',
        text: `var query by rememberSaveable { mutableStateOf("") }
var selectedTab by rememberSaveable { mutableIntStateOf(0) }`,
      },
      show: ['saved'],
      set: { screen: { sub: 'rememberSaveable' } },
      flows: [{ path: ['screen', 'saved'], color: 'ipc', label: 'save', back: true, backColor: 'ipc' }],
      focus: ['screen', 'saved'],
    },
    {
      short: 'Hoist',
      title: 'Hoist state: state down, events up',
      body: [
        'SearchField owns no state. It receives `value` and reports `onValueChange`, so it is easy to preview, test and reuse. The caller decides where the state lives. This is state hoisting, and it gives you unidirectional data flow.',
        'Hoist to the lowest common owner of everything that reads or writes it. If business logic needs the state (searching, validation), hoist it further, into the ViewModel.',
        'It is the same idea as a controlled input in React: `value` plus `onChangeText`.',
      ],
      idea: 'Stateless composables take state as parameters and expose events as lambdas; owners decide where state lives.',
      code: {
        lang: 'kotlin',
        text: `@Composable
fun SearchField(value: String, onValueChange: (String) -> Unit, modifier: Modifier = Modifier) {
    TextField(value = value, onValueChange = onValueChange, modifier = modifier)
}

@Composable
fun SearchRoute(viewModel: SearchViewModel = hiltViewModel()) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    SearchField(value = state.query, onValueChange = viewModel::onQueryChange)
}`,
      },
      show: ['vm'],
      set: { screen: { sub: 'stateless wiring' } },
      flows: [
        { path: ['vm', 'screen', 'field'], color: 'req', label: 'state' },
        { path: ['field', 'screen', 'vm'], color: 'event', delay: 1.2, label: 'onValueChange' },
      ],
      focus: ['vm', 'screen', 'field'],
    },
    {
      short: 'LaunchedEffect',
      title: 'LaunchedEffect: a coroutine tied to the composition',
      body: [
        'LaunchedEffect(key) starts a coroutine when it enters the composition, cancels it when it leaves, and cancels and restarts it whenever a key changes. It is roughly useEffect with a dependency array, except the work is a suspending coroutine.',
        'If the effect should keep running but use the latest callback, don\'t add the callback as a key. Wrap it with rememberUpdatedState, so a recomposition with a new lambda doesn\'t restart a timer.',
      ],
      idea: 'Keys decide when an effect restarts; rememberUpdatedState lets a long-running effect see the latest value without restarting.',
      code: {
        lang: 'kotlin',
        text: `@Composable
fun PromoBanner(onTimeout: () -> Unit) {
    val currentOnTimeout by rememberUpdatedState(onTimeout)
    LaunchedEffect(Unit) {          // runs once per entry into composition
        delay(5_000)
        currentOnTimeout()          // always the latest lambda
    }
}`,
      },
      show: ['effect', 'world'],
      flows: [
        { path: ['screen', 'effect'], color: 'req', label: 'enter' },
        { path: ['effect', 'world'], color: 'event', delay: 0.6, label: 'suspend work' },
      ],
      focus: ['effect', 'world'],
    },
    {
      short: 'Dispose',
      title: 'DisposableEffect and SideEffect',
      body: [
        'DisposableEffect is for things that must be undone: register a listener or lifecycle observer, and remove it in onDispose. onDispose runs when the composable leaves or when the key changes.',
        'SideEffect runs after every successful recomposition. Use it to publish Compose state to non-Compose code, such as setting a property on an analytics object. Never use it to start work.',
      ],
      idea: 'Anything you register in an effect must be unregistered in onDispose, exactly like onStart/onStop.',
      code: {
        lang: 'kotlin',
        text: `val lifecycleOwner = LocalLifecycleOwner.current
DisposableEffect(lifecycleOwner) {
    val observer = LifecycleEventObserver { _, event -> if (event == ON_STOP) save() }
    lifecycleOwner.lifecycle.addObserver(observer)
    onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
}

SideEffect { analytics.currentScreen = "search" }`,
      },
      set: { effect: { label: 'DisposableEffect', sub: 'register / onDispose' } },
      flows: [
        { path: ['effect', 'world'], color: 'event', label: 'register', back: true, backColor: 'ipc' },
      ],
      focus: ['effect', 'world'],
    },
    {
      short: 'Mistakes',
      title: 'derivedStateOf and the classic mistakes',
      body: [
        'derivedStateOf helps when an input changes much more often than the result you need: the scroll position changes every pixel, but "show the back-to-top button" only flips once. Readers of the derived state recompose only when the Boolean flips.',
        'Classic mistakes: launching a coroutine or calling an API directly in a composable body; writing to state during composition (a backwards write that loops); a LaunchedEffect keyed on Unit that captures a stale value; and wrapping cheap expressions in derivedStateOf, which only adds overhead.',
      ],
      idea: 'derivedStateOf is for "input changes often, output rarely"; all other work belongs in effects or the ViewModel.',
      code: {
        lang: 'kotlin',
        text: `val showToTop by remember {
    derivedStateOf { listState.firstVisibleItemIndex > 0 }
}

// ❌ runs on every recomposition
viewModel.search(query)
// ✅ runs when query changes (or better: in the ViewModel)
LaunchedEffect(query) { viewModel.search(query) }`,
      },
      set: { results: { sub: 'derivedStateOf { … }' }, effect: { label: 'LaunchedEffect', sub: 'coroutine, keyed' } },
      flows: [
        { path: ['screen', 'world'], color: 'bad', label: 'work in body' },
        { path: ['screen', 'results'], color: 'req', delay: 0.8, label: 'derived' },
      ],
      focus: ['screen', 'results', 'world'],
    },
  ],
  quiz: [
    {
      q: 'A text field\'s value is lost when the user rotates the phone. What is the smallest fix?',
      options: ['Use a global variable', 'Switch remember to rememberSaveable', 'Wrap it in derivedStateOf', 'Use SideEffect'],
      answer: 1,
      why: 'rememberSaveable stores the value in the saved instance state, which survives configuration changes and process death.',
    },
    {
      q: 'A LaunchedEffect(Unit) runs a 5-second timer and then calls onTimeout. The parent passes a new lambda later. What should you do?',
      options: [
        'Add onTimeout as a key',
        'Read it through rememberUpdatedState so the timer keeps running but calls the latest lambda',
        'Use SideEffect instead',
        'Nothing: it always uses the latest lambda',
      ],
      answer: 1,
      why: 'Keying on the lambda would restart the timer; rememberUpdatedState gives the running effect the latest value.',
    },
    {
      q: 'When is derivedStateOf worth it?',
      options: [
        'For any computed value',
        'When the input state changes much more often than the derived result',
        'To make state survive rotation',
        'To run suspend functions',
      ],
      answer: 1,
      why: 'It cuts recompositions only when many input changes map to the same output, like scroll position → "show button".',
    },
  ],
};

const stability = {
  id: 'compose-stability',
  title: 'Stability and Skipping',
  summary: 'When Compose can skip a composable, why some parameters prevent it, and how to find and fix wasted work.',
  minutes: 10,
  level: 'Advanced',
  goals: [
    'How skipping works when a parent recomposes',
    'Stable vs unstable parameter types',
    'What strong skipping mode changed',
    'Measuring with Layout Inspector and compiler reports',
  ],
  legend: [
    { color: 'req', label: 'recompose' },
    { color: 'res', label: 'skipped' },
    { color: 'ipc', label: 'analysis' },
    { color: 'bad', label: 'wasted work' },
  ],
  scene: {
    nodes: {
      parent: { at: [-5, 0], w: 1.8, d: 1.8, color: 'green', label: 'ProductScreen()', sub: 'recomposes' },
      card: { at: [0, -5], color: 'cyan', label: 'ProductCard()', sub: 'product: Product' },
      tags: { at: [0, 0.5], color: 'cyan', label: 'TagList()', sub: 'tags: List<String>' },
      footer: { at: [0, 6], color: 'cyan', label: 'BuyButton()', sub: 'onClick: () -> Unit' },
      compiler: { at: [5, -5], color: 'violet', label: 'Compose compiler', sub: 'infers stability', hidden: true },
      inspector: { at: [5, 3], color: 'amber', label: 'Layout Inspector', sub: 'recompose / skip counts', hidden: true },
    },
    links: [
      ['parent', 'card'], ['parent', 'tags'], ['parent', 'footer'],
      ['compiler', 'card'], ['compiler', 'tags'], ['inspector', 'tags'],
    ],
  },
  steps: [
    {
      short: 'Skip',
      title: 'Skipping: don\'t re-run what didn\'t change',
      body: [
        'When ProductScreen recomposes, it calls its children again. The compiler generated code that compares each child\'s new arguments with the previous ones. If all are equal, the child is skipped: its body doesn\'t run and its old output stays.',
        'Skipping is what makes recomposition cheap. Anything that stops a child from skipping turns one small change into a lot of work.',
      ],
      idea: 'A composable whose inputs haven\'t changed is skipped, provided Compose can trust the comparison.',
      code: {
        lang: 'kotlin',
        text: `@Composable
fun ProductScreen(state: ProductUiState, onBuy: () -> Unit) {
    ProductCard(state.product)      // skipped if product is equal
    TagList(state.tags)
    BuyButton(onClick = onBuy)
}`,
      },
      flows: [
        { path: ['parent', 'card'], color: 'res', label: 'skip' },
        { path: ['parent', 'tags'], color: 'res', delay: 0.2, label: 'skip' },
        { path: ['parent', 'footer'], color: 'res', delay: 0.4, label: 'skip' },
      ],
      focus: ['parent', 'card', 'tags', 'footer'],
    },
    {
      short: 'Stability',
      title: 'Stable and unstable types',
      body: [
        'The compiler marks each type stable or unstable. Stable means: equals() is meaningful and Compose will be told about any change. Primitives, String, function types, enums and data classes with only `val` stable properties are stable.',
        'Unstable: classes with `var` properties, the List, Set and Map interfaces (the instance could be a mutable list), and classes from modules not compiled with the Compose compiler, such as a plain `:core:model` module. Compose can\'t prove they didn\'t change.',
      ],
      idea: 'Stability is the compiler\'s proof that comparing old and new values is safe.',
      code: {
        lang: 'kotlin',
        text: `data class Product(val id: String, val name: String)     // stable
data class Basket(var count: Int)                         // unstable: var
class TagsHolder(val tags: List<String>)                  // unstable: List`,
      },
      show: ['compiler'],
      set: { card: { sub: 'Product: stable' }, tags: { color: 'rose', sub: 'List<String>: unstable' } },
      flows: [
        { path: ['compiler', 'card'], color: 'ipc', label: 'stable' },
        { path: ['compiler', 'tags'], color: 'bad', delay: 0.4, label: 'unstable' },
      ],
      focus: ['compiler', 'card', 'tags'],
    },
    {
      short: 'Strong skipping',
      title: 'Strong skipping mode',
      body: [
        'Before strong skipping, a composable with any unstable parameter was never skipped. Strong skipping is on by default since the Compose compiler shipped with Kotlin 2.0.20: unstable parameters are compared by instance (===), stable ones with equals().',
        'It also remembers lambdas automatically, even ones that capture unstable values, so `onClick = { viewModel.buy(id) }` no longer defeats skipping.',
        'The catch: a list rebuilt on every recomposition (`tags.filter { … }` in the body) is a new instance each time, so TagList still re-runs.',
      ],
      idea: 'With strong skipping, unstable parameters skip only when the same instance is passed again.',
      code: {
        lang: 'kotlin',
        text: `// ❌ new list instance every recomposition: TagList never skips
TagList(state.tags.filter { it.isNotBlank() })

// ✅ compute once, in the ViewModel or with remember(key)
val visibleTags = remember(state.tags) { state.tags.filter { it.isNotBlank() } }
TagList(visibleTags)`,
      },
      set: { tags: { color: 'amber', sub: 'skips if same instance' }, footer: { sub: 'lambda auto-remembered' } },
      flows: [
        { path: ['parent', 'tags'], color: 'bad', label: 'new list → runs' },
        { path: ['parent', 'footer'], color: 'res', delay: 0.4, label: 'skip' },
      ],
      focus: ['parent', 'tags', 'footer'],
    },
    {
      short: 'Fix',
      title: 'Making types stable',
      body: [
        'For your own classes, keep UI models immutable (`val` everywhere) and use ImmutableList from kotlinx.collections.immutable, which the compiler treats as stable. @Immutable and @Stable annotations are a promise to the compiler, not a check: if you mutate an @Immutable class, the UI silently stops updating.',
        'For classes you can\'t change, such as types from another module or library, list them in a stability configuration file.',
      ],
      idea: 'Prefer genuinely immutable UI models; annotations and config files are promises the compiler won\'t verify.',
      code: {
        lang: 'kotlin',
        text: `@Immutable
data class ProductUiState(
    val product: Product,
    val tags: ImmutableList<String>,   // kotlinx.collections.immutable
)

// build.gradle.kts
composeCompiler {
    stabilityConfigurationFiles.add(
        rootProject.layout.projectDirectory.file("stability_config.conf"),
    )
}`,
      },
      set: { tags: { color: 'cyan', sub: 'ImmutableList: stable' } },
      flows: [
        { path: ['compiler', 'tags'], color: 'ipc', label: 'stable' },
        { path: ['parent', 'tags'], color: 'res', delay: 0.6, label: 'skip' },
      ],
      focus: ['compiler', 'tags'],
    },
    {
      short: 'Measure',
      title: 'Measure before you annotate',
      body: [
        'Layout Inspector in Android Studio shows recomposition and skip counts for every composable while the app runs. Scroll or type, and look for counts that climb when nothing on screen changed.',
        'Compiler reports list every composable as skippable or not and every class as stable or unstable. Only chase stability where the inspector shows real wasted work: a few extra recompositions of a cheap composable cost almost nothing.',
      ],
      idea: 'Use Layout Inspector to find hot recompositions, compiler reports to see why, then fix only those.',
      code: {
        lang: 'kotlin',
        text: `// build.gradle.kts: writes *-classes.txt and *-composables.txt
composeCompiler {
    reportsDestination = layout.buildDirectory.dir("compose_compiler")
    metricsDestination = layout.buildDirectory.dir("compose_compiler")
}
// restartable skippable fun TagList(stable tags: ImmutableList<String>)`,
      },
      show: ['inspector'],
      flows: [
        { path: ['tags', 'inspector'], color: 'ipc', label: 'recomposed 0×' },
        { path: ['card', 'inspector'], color: 'ipc', delay: 0.4 },
      ],
      focus: ['inspector', 'tags', 'card'],
    },
  ],
  quiz: [
    {
      q: 'Why is a parameter of type List<String> unstable?',
      options: [
        'Strings are unstable',
        'List is an interface and the instance could be a MutableList changed behind Compose\'s back',
        'Lists are too big to compare',
        'Kotlin lists are Java arrays',
      ],
      answer: 1,
      why: 'Compose can\'t prove a List won\'t be mutated; ImmutableList (or a config entry) gives it that guarantee.',
    },
    {
      q: 'With strong skipping on, when is a composable with an unstable parameter skipped?',
      options: ['Never', 'When the same instance is passed as last time', 'When equals() returns true', 'Always'],
      answer: 1,
      why: 'Unstable parameters are compared by identity (===); stable ones use equals().',
    },
    {
      q: 'What happens if you annotate a class @Immutable and then mutate it?',
      options: [
        'A compile error',
        'A runtime crash',
        'Compose may skip composables that should update, so the UI goes stale',
        'Compose copies it automatically',
      ],
      answer: 2,
      why: 'The annotation is a promise the compiler trusts without checking, so breaking it causes missed updates.',
    },
  ],
};

const architecture = {
  id: 'app-architecture',
  title: 'App Architecture: Layers and UDF',
  summary: 'The UI, domain and data layers, how state flows down and events flow up, and where MVVM and MVI fit.',
  minutes: 11,
  level: 'Intermediate',
  goals: [
    'The UI, domain and data layers and which way dependencies point',
    'Immutable UiState exposed as StateFlow',
    'Repositories and a single source of truth',
    'MVVM vs MVI, and the React Native equivalents',
  ],
  legend: [
    { color: 'event', label: 'event up' },
    { color: 'req', label: 'call / write' },
    { color: 'res', label: 'state down' },
    { color: 'ipc', label: 'network' },
  ],
  scene: {
    nodes: {
      screen: { kind: 'phone', at: [-6, -1.5], color: 'slate', label: 'CartScreen', sub: 'renders UiState' },
      vm: { at: [-2, -1.5], w: 1.8, d: 1.8, color: 'green', label: 'CartViewModel', sub: 'StateFlow<CartUiState>' },
      usecase: { at: [2.5, -6], color: 'amber', label: 'CheckoutUseCase', sub: 'optional domain layer', hidden: true },
      repo: { at: [2.5, 1.5], color: 'cyan', label: 'CartRepository', sub: 'owns cart data' },
      db: { kind: 'cyl', at: [6.5, -2.5], color: 'cyan', label: 'Room', sub: 'local data source' },
      api: { at: [6.5, 5.5], color: 'violet', label: 'Cart API', sub: 'remote data source' },
    },
    links: [['screen', 'vm'], ['vm', 'usecase'], ['vm', 'repo'], ['usecase', 'repo'], ['repo', 'db'], ['repo', 'api']],
  },
  steps: [
    {
      short: 'Layers',
      title: 'Three layers, one direction',
      body: [
        'The UI layer is your composables plus state holders (ViewModels). The data layer is repositories and the data sources behind them. An optional domain layer of use cases sits between them.',
        'Dependencies only point downwards: the UI knows the repository, the repository knows nothing about the UI. That is what lets you test each layer alone and swap a data source without touching screens.',
      ],
      idea: 'UI depends on data, never the other way round; each layer can be tested on its own.',
      flows: [{ path: ['screen', 'vm', 'repo', 'db'], color: 'req', label: 'depends on' }],
    },
    {
      short: 'UiState',
      title: 'Immutable UiState as a StateFlow',
      body: [
        'The ViewModel exposes one immutable UiState per screen, as a StateFlow. The screen collects it and renders whatever it says: loading, content or error. It never pokes the ViewModel\'s internals.',
        'stateIn with WhileSubscribed(5_000) stops upstream work when nothing has collected for 5 seconds, but survives a rotation. collectAsStateWithLifecycle stops collecting while the app is in the background.',
      ],
      idea: 'One immutable UiState per screen, exposed as StateFlow, is the contract between ViewModel and UI.',
      code: {
        lang: 'kotlin',
        text: `data class CartUiState(
    val items: List<CartItem> = emptyList(),
    val totalCents: Long = 0,
    val isLoading: Boolean = true,
)

@HiltViewModel
class CartViewModel @Inject constructor(private val cart: CartRepository) : ViewModel() {
    val uiState: StateFlow<CartUiState> = cart.items
        .map { items -> CartUiState(items, items.sumOf { it.priceCents }, isLoading = false) }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), CartUiState())

    fun onRemove(id: String) { viewModelScope.launch { cart.remove(id) } }
}`,
      },
      flows: [{ path: ['vm', 'screen'], color: 'res', label: 'CartUiState' }],
      focus: ['vm', 'screen'],
    },
    {
      short: 'Events up',
      title: 'The unidirectional loop',
      body: [
        'The user taps Remove. The screen calls `viewModel.onRemove(id)`; the ViewModel asks the repository; the repository writes to the database. Nobody updates the UI directly.',
        'Room\'s Flow emits the new list, the ViewModel maps it to a new UiState, and the screen recomposes. Every change takes the same path, so there is exactly one way the screen can change.',
      ],
      idea: 'Events go up, state comes down: the UI only ever changes because new state arrived.',
      code: {
        lang: 'kotlin',
        text: `@Composable
fun CartRoute(viewModel: CartViewModel = hiltViewModel()) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    CartScreen(state = state, onRemove = viewModel::onRemove)
}`,
      },
      flows: [
        { path: ['screen', 'vm', 'repo', 'db'], color: 'event', label: 'onRemove' },
        { path: ['db', 'repo', 'vm', 'screen'], color: 'res', delay: 1.6, label: 'new state' },
      ],
    },
    {
      short: 'Source of truth',
      title: 'The repository and a single source of truth',
      body: [
        'Each piece of data has one owner. For an offline-first app that is the database: the repository fetches from the API, writes into Room, and everyone reads from Room. The UI never reads network responses directly.',
        'This removes a whole class of bugs where two screens show different versions of the same cart, and the app keeps working offline. Repositories expose Flow for data that changes and suspend functions for one-shot operations.',
      ],
      idea: 'Pick one source of truth per piece of data; with offline-first, the network only ever writes into it.',
      code: {
        lang: 'kotlin',
        text: `class CartRepository @Inject constructor(
    private val dao: CartDao,
    private val api: CartApi,
) {
    val items: Flow<List<CartItem>> = dao.observeItems()      // the truth

    suspend fun refresh() = dao.replaceAll(api.fetchCart())   // network → db
    suspend fun remove(id: String) { dao.delete(id); api.remove(id) }
}`,
      },
      set: { repo: { sub: 'single source of truth' } },
      flows: [
        { path: ['api', 'repo', 'db'], color: 'ipc', label: 'refresh' },
        { path: ['db', 'repo'], color: 'res', delay: 1.2, label: 'Flow' },
      ],
      focus: ['repo', 'db', 'api'],
    },
    {
      short: 'Domain',
      title: 'The optional domain layer',
      body: [
        'When logic combines several repositories or is reused by several ViewModels (apply a voucher, check stock, place the order), move it into a use case: a small class named verb-noun-UseCase with a single invoke function.',
        'Don\'t add a use case that only forwards one repository call. The domain layer is optional, and pass-through use cases just add files.',
      ],
      idea: 'Use cases hold reusable business logic; skip them when they would only forward a call.',
      code: {
        lang: 'kotlin',
        text: `class CheckoutUseCase @Inject constructor(
    private val cart: CartRepository,
    private val payments: PaymentRepository,
) {
    suspend operator fun invoke(): OrderResult {
        val items = cart.items.first()
        return payments.charge(items.sumOf { it.priceCents })
    }
}`,
      },
      show: ['usecase'],
      flows: [{ path: ['vm', 'usecase', 'repo'], color: 'req', label: 'checkout()' }],
      focus: ['vm', 'usecase', 'repo'],
    },
    {
      short: 'MVVM vs MVI',
      title: 'MVVM, MVI, and React Native',
      body: [
        'MVVM as shown: the ViewModel exposes state and one function per event. MVI funnels every event through one `onAction(action)` and a reducer that turns (state, action) into the next state. Both are unidirectional; MVI is more uniform and easier to log, MVVM has less ceremony.',
        'In React Native the shape is the same: a store (Redux Toolkit, Zustand) or a hook holds state, components dispatch actions, and a query cache such as TanStack Query plays the repository role.',
      ],
      idea: 'MVVM and MVI are two spellings of the same rule: state down, events up, one owner.',
      code: {
        lang: 'kotlin',
        text: `sealed interface CartAction {
    data class Remove(val id: String) : CartAction
    data object Checkout : CartAction
}

fun onAction(action: CartAction) = when (action) {
    is CartAction.Remove -> viewModelScope.launch { cart.remove(action.id) }
    CartAction.Checkout -> viewModelScope.launch { checkout() }
}`,
      },
      set: { vm: { sub: 'onAction(CartAction)' } },
      flows: [
        { path: ['screen', 'vm'], color: 'event', label: 'Action' },
        { path: ['vm', 'screen'], color: 'res', delay: 0.9, label: 'UiState' },
      ],
      focus: ['screen', 'vm'],
    },
  ],
  quiz: [
    {
      q: 'Which direction should dependencies between layers point?',
      options: ['Data layer depends on the UI', 'UI depends on data (and domain); data knows nothing about the UI', 'Both ways', 'Through a global event bus'],
      answer: 1,
      why: 'Keeping the data layer ignorant of the UI is what makes it reusable and testable on its own.',
    },
    {
      q: 'In an offline-first app, where does the UI read the cart from?',
      options: ['The latest network response', 'The database, via the repository\'s Flow', 'A static field', 'SharedPreferences'],
      answer: 1,
      why: 'The database is the single source of truth; the network only writes into it.',
    },
    {
      q: 'Why stateIn(…, WhileSubscribed(5_000), …) rather than Eagerly?',
      options: [
        'It is faster to compile',
        'Upstream work stops when nobody collects for 5 s, but a rotation doesn\'t restart it',
        'It caches forever',
        'It runs on a background thread',
      ],
      answer: 1,
      why: 'The 5-second grace period outlives a configuration change while still stopping work when the screen is really gone.',
    },
  ],
};

const hilt = {
  id: 'hilt-di',
  title: 'Dependency Injection with Hilt',
  summary: 'Why DI matters, how Hilt builds the object graph at compile time, and how to swap in fakes for tests.',
  minutes: 10,
  level: 'Intermediate',
  goals: [
    'Why constructors should receive dependencies, not create them',
    'Hilt entry points: application, activities, ViewModels',
    '@Inject, @Provides and @Binds; components and scopes',
    'Replacing real bindings with fakes in tests',
  ],
  legend: [
    { color: 'req', label: 'provides' },
    { color: 'res', label: 'injected' },
    { color: 'bad', label: 'replaced in test' },
  ],
  scene: {
    nodes: {
      app: { at: [-6, -4], color: 'violet', label: 'ShopApp', sub: '@HiltAndroidApp', hidden: true },
      graph: { at: [-1.5, -4], w: 1.8, d: 1.8, color: 'amber', label: 'SingletonComponent', sub: 'the app-wide graph', hidden: true },
      module: { at: [3.5, -6], color: 'slate', label: 'DataModule', sub: '@Binds · @Provides', hidden: true },
      activity: { at: [-6, 2], color: 'green', label: 'MainActivity', sub: '@AndroidEntryPoint', hidden: true },
      vm: { at: [-1.5, 2], color: 'green', label: 'CartViewModel', sub: 'needs a repository' },
      repo: { at: [3.5, -0.5], color: 'cyan', label: 'CartRepository', sub: 'needs CartDao, CartApi' },
      fake: { at: [3.5, 5], color: 'rose', label: 'FakeCartRepository', sub: 'in-memory', hidden: true },
    },
    links: [
      ['app', 'graph'], ['module', 'graph'], ['graph', 'activity'], ['activity', 'vm'],
      ['graph', 'repo'], ['repo', 'vm'], ['fake', 'vm'],
    ],
  },
  steps: [
    {
      short: 'Why DI',
      title: 'Receive dependencies, don\'t create them',
      body: [
        'If CartViewModel creates its own repository, which creates its own Retrofit and Room, you can\'t test the ViewModel without a network and a database, and every screen builds its own copies.',
        'Dependency injection just means the constructor receives what it needs. Someone else decides which implementation and how long it lives. Hilt is that someone: it generates the wiring code at compile time (it is built on Dagger), so a missing binding is a build error, not a crash.',
      ],
      idea: 'Classes declare what they need in the constructor; Hilt builds and checks the graph at compile time.',
      code: {
        lang: 'kotlin',
        text: `// ❌ hard-wired: untestable, one copy per screen
class CartViewModel : ViewModel() {
    private val repo = CartRepository(Room.databaseBuilder(/* … */).build().cartDao(), Retrofit.Builder()/* … */)
}

// ✅ injected
class CartViewModel @Inject constructor(private val repo: CartRepository) : ViewModel()`,
      },
      flows: [{ path: ['repo', 'vm'], color: 'res', label: 'injected' }],
      focus: ['vm', 'repo'],
    },
    {
      short: 'Entry points',
      title: 'Entry points: app, activity, ViewModel',
      body: [
        '@HiltAndroidApp on the Application makes Hilt generate the SingletonComponent, the root of the graph. @AndroidEntryPoint on an Activity or Fragment lets Hilt inject into a class the system creates. @HiltViewModel lets the ViewModel factory build ViewModels with injected constructors.',
        'In Compose, hiltViewModel() returns the ViewModel scoped to the current navigation destination, or the Activity if there is none.',
      ],
      idea: 'Android creates Activities and ViewModels, so Hilt needs entry points to inject into them.',
      code: {
        lang: 'kotlin',
        text: `@HiltAndroidApp class ShopApp : Application()

@AndroidEntryPoint
class MainActivity : ComponentActivity() { /* setContent { CartRoute() } */ }

@HiltViewModel
class CartViewModel @Inject constructor(private val repo: CartRepository) : ViewModel()

@Composable fun CartRoute(vm: CartViewModel = hiltViewModel()) { /* … */ }`,
      },
      show: ['app', 'graph', 'activity'],
      set: { vm: { sub: '@HiltViewModel' } },
      flows: [{ path: ['app', 'graph', 'activity', 'vm'], color: 'req', label: 'generated graph' }],
      focus: ['app', 'graph', 'activity', 'vm'],
    },
    {
      short: 'Bindings',
      title: '@Inject, @Binds and @Provides',
      body: [
        'For classes you own, put @Inject on the constructor and Hilt knows how to build them. For an interface, an abstract @Binds function says which implementation to use. For things you don\'t own or that need a builder (Retrofit, Room, OkHttp), a @Provides function builds them.',
        'Modules are installed into a component with @InstallIn, which decides who can see the binding.',
      ],
      idea: '@Inject for your classes, @Binds for interface → implementation, @Provides for third-party objects.',
      code: {
        lang: 'kotlin',
        text: `@Module
@InstallIn(SingletonComponent::class)
abstract class DataModule {
    @Binds abstract fun cartRepository(impl: OfflineFirstCartRepository): CartRepository

    companion object {
        @Provides @Singleton
        fun database(@ApplicationContext context: Context): ShopDatabase =
            Room.databaseBuilder(context, ShopDatabase::class.java, "shop.db").build()

        @Provides fun cartDao(db: ShopDatabase): CartDao = db.cartDao()
    }
}`,
      },
      show: ['module'],
      set: { repo: { sub: '@Inject constructor' } },
      flows: [
        { path: ['module', 'graph'], color: 'req', label: 'bindings' },
        { path: ['graph', 'repo', 'vm'], color: 'res', delay: 0.8, label: 'CartRepository' },
      ],
      focus: ['module', 'graph', 'repo'],
    },
    {
      short: 'Scopes',
      title: 'Components and scopes',
      body: [
        'Hilt has a hierarchy of components, each with a lifetime: SingletonComponent (the app), ActivityRetainedComponent (survives rotation), ViewModelComponent, ActivityComponent, FragmentComponent and more. Children can use their parents\' bindings.',
        'Bindings are unscoped by default: a new instance every time. Annotate with the matching scope (@Singleton, @ViewModelScoped, @ActivityScoped) only when sharing one instance matters, such as a database or an in-memory cache. Never let a @Singleton hold an Activity: that is a leak.',
      ],
      idea: 'Unscoped by default; scope a binding only when one shared instance is required, and match its lifetime.',
      code: {
        lang: 'kotlin',
        text: `@Singleton                                  // one per app process
class CartCache @Inject constructor()

@ViewModelScoped                            // one per ViewModel
class CheckoutValidator @Inject constructor(private val cache: CartCache)`,
      },
      set: { graph: { sub: '@Singleton: one instance' } },
      flows: [
        { path: ['graph', 'repo'], color: 'res', label: 'same instance' },
        { path: ['graph', 'activity', 'vm'], color: 'res', delay: 0.6, label: 'ViewModelComponent' },
      ],
      focus: ['graph', 'repo', 'vm'],
    },
    {
      short: 'Tests',
      title: 'Swapping in fakes',
      body: [
        'For unit tests you don\'t need Hilt at all: pass a FakeCartRepository to the constructor. That is the main payoff of constructor injection.',
        'For instrumented tests, @HiltAndroidTest builds a test graph, and @TestInstallIn replaces a production module everywhere (or @UninstallModules plus @BindValue for one test class).',
        'React Native has no standard DI container. The same idea shows up as React Context providers, passing services as props, and jest.mock to replace a module in tests.',
      ],
      idea: 'Constructor injection makes unit tests trivial; Hilt\'s test modules swap bindings for UI tests.',
      code: {
        lang: 'kotlin',
        text: `@Module
@TestInstallIn(components = [SingletonComponent::class], replaces = [DataModule::class])
abstract class FakeDataModule {
    @Binds abstract fun cartRepository(fake: FakeCartRepository): CartRepository
}

// plain unit test: no Hilt needed
val vm = CartViewModel(FakeCartRepository(items = listOf(sampleItem)))`,
      },
      show: ['fake'],
      set: { repo: { color: 'slate', sub: 'not used in tests' } },
      flows: [{ path: ['fake', 'vm'], color: 'bad', label: 'replaced' }],
      focus: ['fake', 'vm'],
    },
  ],
  quiz: [
    {
      q: 'When does Hilt report a missing binding?',
      options: ['At runtime, when the screen opens', 'At compile time', 'Only in release builds', 'Never: it creates a default'],
      answer: 1,
      why: 'Hilt (Dagger) generates and validates the graph during the build, so missing bindings fail the build.',
    },
    {
      q: 'How do you tell Hilt which implementation to use for an interface you own?',
      options: ['@Provides with a builder', 'An abstract @Binds function in a module', '@Singleton on the interface', '@AndroidEntryPoint'],
      answer: 1,
      why: '@Binds maps an interface to an @Inject-constructed implementation without writing construction code.',
    },
    {
      q: 'A binding has no scope annotation. What do consumers get?',
      options: ['One instance for the whole app', 'A new instance every time it is injected', 'One per Activity', 'A compile error'],
      answer: 1,
      why: 'Unscoped bindings are created fresh for each injection; add a scope only when sharing is required.',
    },
  ],
};

const modules = {
  id: 'modularisation',
  title: 'Modularisation',
  summary: 'Split an app into feature, core and data modules so it builds faster and its boundaries are enforced.',
  minutes: 10,
  level: 'Advanced',
  goals: [
    'Feature, core and app modules, and which way they depend',
    'Why features must never depend on each other',
    'api vs implementation, and what it does to build times',
    'Convention plugins and navigation between features',
  ],
  legend: [
    { color: 'req', label: 'depends on' },
    { color: 'event', label: 'navigation' },
    { color: 'ipc', label: 'build config' },
    { color: 'bad', label: 'forbidden' },
  ],
  scene: {
    nodes: {
      app: { at: [-6.5, -1], w: 1.8, d: 1.8, color: 'green', label: ':app', sub: 'everything in one module' },
      cart: { at: [-2, -4.5], color: 'cyan', label: ':feature:cart', sub: 'cart screen + VM', hidden: true },
      checkout: { at: [-2, 1], color: 'cyan', label: ':feature:checkout', sub: 'checkout screen + VM', hidden: true },
      checkoutApi: { at: [-2, 6.5], color: 'violet', label: ':feature:checkout:api', sub: 'route + contract', hidden: true },
      data: { at: [3, -3], color: 'amber', label: ':core:data', sub: 'repositories', hidden: true },
      ui: { at: [3, 2.5], color: 'amber', label: ':core:designsystem', sub: 'theme, components', hidden: true },
      model: { at: [7, -0.5], color: 'slate', label: ':core:model', sub: 'plain Kotlin types', hidden: true },
      logic: { at: [7, 5.5], color: 'rose', label: 'build-logic', sub: 'convention plugins', hidden: true },
    },
    links: [
      ['app', 'cart'], ['app', 'checkout'], ['cart', 'data'], ['checkout', 'data'], ['checkout', 'ui'],
      ['cart', 'ui'], ['data', 'model'], ['checkout', 'checkoutApi'], ['logic', 'ui'],
    ],
  },
  steps: [
    {
      short: 'One module',
      title: 'The single-module ceiling',
      body: [
        'Every app starts as one :app module. As it grows, every change recompiles the whole thing, Gradle can\'t build parts in parallel, and nothing stops the checkout screen from reaching into the cart\'s internals.',
        'Modules fix both problems: the build only redoes what changed, and the compiler enforces boundaries that code review can\'t.',
      ],
      idea: 'Modules buy you faster incremental builds and boundaries the compiler enforces.',
      focus: ['app'],
    },
    {
      short: 'Graph',
      title: 'Feature, core and app modules',
      body: [
        'Feature modules hold one user-facing area: its screens and ViewModels. Core modules hold shared code: data (repositories), database, network, model and the design system. :app depends on all features and wires them together.',
        'Dependencies point one way: app → feature → core. Core modules never depend on features.',
      ],
      idea: 'app → features → core, never upwards. The graph should look like layers, not a web.',
      code: {
        lang: 'kotlin',
        text: `// settings.gradle.kts
include(":app")
include(":feature:cart", ":feature:checkout", ":feature:checkout:api")
include(":core:data", ":core:model", ":core:designsystem")`,
      },
      show: ['cart', 'checkout', 'data', 'ui', 'model'],
      set: { app: { sub: 'wires features together' } },
      flows: [
        { path: ['app', 'cart', 'data', 'model'], color: 'req', label: 'depends on' },
        { path: ['app', 'checkout', 'ui'], color: 'req', delay: 0.6 },
      ],
    },
    {
      short: 'No sideways',
      title: 'Features never depend on each other',
      body: [
        'If :feature:cart depends on :feature:checkout, a change to checkout recompiles cart, and soon every feature depends on every other, which is a single module again with extra steps.',
        'When cart must reach checkout, it depends on a tiny :feature:checkout:api module holding only the route and any contract types. The implementation stays private, and building cart doesn\'t wait for checkout.',
      ],
      idea: 'No feature-to-feature edges. Share through core, or through a small api module.',
      code: {
        lang: 'kotlin',
        text: `// feature/cart/build.gradle.kts
dependencies {
    // ❌ implementation(project(":feature:checkout"))
    implementation(project(":feature:checkout:api"))   // ✅ route only
}`,
      },
      show: ['checkoutApi'],
      flows: [
        { path: ['cart', 'checkout'], color: 'bad', label: '✗ sideways' },
        { path: ['cart', 'checkoutApi'], color: 'req', delay: 0.8, label: 'api only' },
        { path: ['checkout', 'checkoutApi'], color: 'req', delay: 1.2 },
      ],
      focus: ['cart', 'checkout', 'checkoutApi'],
    },
    {
      short: 'api vs impl',
      title: 'implementation vs api',
      body: [
        'In Gradle, `implementation` keeps a dependency private: modules that depend on :core:data don\'t see :core:model unless they ask for it. `api` leaks it to every consumer, so a change ripples further.',
        'Gradle and Kotlin also skip recompiling consumers when a module\'s public ABI didn\'t change. Small modules with small public surfaces mean most edits rebuild one module, and the build cache reuses the rest.',
      ],
      idea: 'Default to implementation and keep public surfaces small; that is where the build-time wins come from.',
      code: {
        lang: 'kotlin',
        text: `// core/data/build.gradle.kts
dependencies {
    api(project(":core:model"))          // types appear in our public API
    implementation(project(":core:database"))
    implementation(libs.retrofit)        // hidden from consumers
}`,
      },
      set: { data: { sub: 'api(:core:model)' } },
      flows: [
        { path: ['data', 'model'], color: 'req', label: 'api' },
        { path: ['cart', 'data'], color: 'req', delay: 0.6, label: 'implementation' },
      ],
      focus: ['data', 'model', 'cart'],
    },
    {
      short: 'Conventions',
      title: 'Convention plugins keep modules consistent',
      body: [
        'Thirty modules with copy-pasted build files drift apart. Put shared setup (Android library config, Compose, Hilt, test dependencies) in convention plugins inside an included build called build-logic, and keep versions in the libs.versions.toml catalog.',
        'Each module\'s build file then shrinks to a plugin id and its own dependencies.',
      ],
      idea: 'Write build config once, in convention plugins; module build files should be a few lines.',
      code: {
        lang: 'kotlin',
        text: `// build-logic/convention/src/main/kotlin/AndroidFeatureConventionPlugin.kt
class AndroidFeatureConventionPlugin : Plugin<Project> {
    override fun apply(target: Project) {
        with(target) {
            pluginManager.apply("shop.android.library")
            pluginManager.apply("org.jetbrains.kotlin.plugin.compose")
            pluginManager.apply("shop.hilt")
            dependencies {
                add("implementation", project(":core:designsystem"))
                add("implementation", project(":core:data"))
            }
        }
    }
}

// feature/cart/build.gradle.kts
plugins { id("shop.android.feature") }`,
      },
      show: ['logic'],
      flows: [
        { path: ['logic', 'ui'], color: 'ipc', label: 'shared config' },
        { path: ['logic', 'checkout'], color: 'ipc', delay: 0.4 },
        { path: ['logic', 'data'], color: 'ipc', delay: 0.8 },
      ],
      focus: ['logic', 'ui', 'checkout', 'data'],
    },
    {
      short: 'Navigation',
      title: 'Navigating between features',
      body: [
        'Each feature exposes a type-safe route and a NavGraphBuilder extension that takes callbacks. :app owns the NavHost and connects "checkout tapped" in cart to navigating to checkout, so neither feature knows the other exists.',
        'React Native monorepos follow the same rule with workspace packages: features import shared packages, and only the app package registers screens with the navigator.',
      ],
      idea: 'Features expose routes and callbacks; only :app knows how they connect.',
      code: {
        lang: 'kotlin',
        text: `// :feature:checkout:api
@Serializable data object CheckoutRoute

// :feature:checkout
fun NavGraphBuilder.checkoutScreen(onDone: () -> Unit) {
    composable<CheckoutRoute> { CheckoutScreen(onDone = onDone) }
}

// :app
NavHost(navController, startDestination = CartRoute) {
    cartScreen(onCheckout = { navController.navigate(CheckoutRoute) })
    checkoutScreen(onDone = { navController.popBackStack() })
}`,
      },
      flows: [
        { path: ['cart', 'app'], color: 'event', label: 'onCheckout' },
        { path: ['app', 'checkout'], color: 'event', delay: 0.9, label: 'navigate' },
      ],
      focus: ['app', 'cart', 'checkout'],
    },
  ],
  quiz: [
    {
      q: 'Two feature modules need to share a repository. Where should it live?',
      options: ['In one feature, with the other depending on it', 'In a core module both depend on', 'Copied into both', 'In :app'],
      answer: 1,
      why: 'Shared code goes down into core; feature-to-feature dependencies are what modularisation is meant to prevent.',
    },
    {
      q: 'Why prefer `implementation` over `api` for a module dependency?',
      options: [
        'It makes the APK smaller',
        'It keeps the dependency off consumers\' compile classpath, so changes ripple less and builds are faster',
        'It is required for Hilt',
        'api is deprecated',
      ],
      answer: 1,
      why: 'Private dependencies mean fewer modules recompile when something changes.',
    },
    {
      q: 'How does :feature:cart open the checkout screen without depending on :feature:checkout?',
      options: [
        'Reflection',
        'It calls a callback, and :app (which knows both) navigates to the checkout route',
        'A global singleton',
        'It can\'t; it must depend on it',
      ],
      answer: 1,
      why: 'Features expose callbacks and routes; the app module owns the NavHost and wires them together.',
    },
  ],
};

export default {
  id: 'compose-architecture',
  title: 'Compose & App Architecture',
  color: 'green',
  lessons: [recomposition, stateEffects, stability, architecture, hilt, modules],
};
