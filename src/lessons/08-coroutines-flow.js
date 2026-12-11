// Chapter 8 — Kotlin coroutines and Flow.

const suspendDispatchers = {
  id: 'suspend-dispatchers',
  title: 'Suspend Functions and Dispatchers',
  summary: 'What `suspend` really compiles to, and how dispatchers decide which thread runs your code.',
  minutes: 10,
  level: 'Intermediate',
  goals: [
    'What the compiler turns a suspend function into',
    'Suspending vs blocking a thread',
    'Dispatchers.Main, IO and Default, and when to use each',
    'withContext and the main-safety rule',
  ],
  legend: [
    { color: 'req', label: 'work handed off' },
    { color: 'res', label: 'result / resume' },
    { color: 'event', label: 'continuation' },
    { color: 'bad', label: 'blocked thread' },
  ],
  scene: {
    nodes: {
      cont: { at: [-6.5, -3], color: 'amber', label: 'Continuation', sub: 'label + saved locals', hidden: true },
      main: { at: [-2.5, 0], w: 1.8, d: 1.8, color: 'green', label: 'Main thread', sub: 'Dispatchers.Main' },
      io: { at: [2, -3.5], color: 'cyan', label: 'Dispatchers.IO', sub: 'up to 64 threads' },
      def: { at: [2, 3.5], color: 'violet', label: 'Dispatchers.Default', sub: 'one thread per core' },
      net: { kind: 'cyl', at: [6, -3.5], color: 'slate', label: 'Network / disk', sub: 'blocking calls' },
      js: { at: [-6, 4], color: 'rose', label: 'RN JS thread', sub: 'one event loop', hidden: true },
    },
    links: [['cont', 'main'], ['main', 'io'], ['io', 'net'], ['main', 'def'], ['js', 'main']],
  },
  steps: [
    {
      short: 'Compiles to',
      title: 'A suspend function is a state machine',
      body: [
        'The compiler rewrites every suspend function in continuation-passing style. It gains a hidden `Continuation` parameter (the callback to resume with) and its return type becomes `Any?`: either the real result, or the marker `COROUTINE_SUSPENDED`.',
        'The body is split at each suspension point into a `when (label)` state machine. Local variables that must survive a suspension are stored in the continuation object, so when the call resumes it jumps straight to the right label. No thread is parked while it waits.',
      ],
      idea: 'suspend = an extra Continuation parameter plus a state machine; a coroutine is callbacks the compiler writes for you.',
      code: {
        lang: 'kotlin',
        text: `// What you write
suspend fun loadUser(id: String): User {
    val token = auth.token()           // suspension point 1
    return api.user(id, token)         // suspension point 2
}

// Simplified sketch of what the compiler generates
fun loadUser(id: String, cont: Continuation<Any?>): Any? {
    val sm = cont as? LoadUserSM ?: LoadUserSM(cont)  // label + locals live here
    when (sm.label) {
        0 -> {
            sm.label = 1
            val r = auth.token(sm)                    // pass ourselves as the callback
            if (r === COROUTINE_SUSPENDED) return r   // unwind: the thread is free
            sm.result = r
        }
        1 -> { /* resumed later: sm.result holds the token */ }
    }
    // label 2 repeats the same pattern for api.user(...)
}`,
      },
      show: ['cont'],
      flows: [{ path: ['main', 'cont'], color: 'event', label: 'save state', back: true, backColor: 'res' }],
      focus: ['cont', 'main'],
    },
    {
      short: 'Suspend vs block',
      title: 'Suspending is not blocking',
      body: [
        '`Thread.sleep(2_000)` holds the thread hostage: on Main, no frames are drawn and you are on your way to an ANR. `delay(2_000)` returns `COROUTINE_SUSPENDED`, the main thread goes back to its message queue, and a timer resumes the coroutine later.',
        'The keyword alone makes nothing asynchronous. A suspend function that calls a blocking API (`File.readText()`, a JDBC driver, `OkHttp`\'s `execute()`) still blocks whichever thread it runs on.',
      ],
      idea: '`suspend` means "may pause without holding a thread", not "runs in the background".',
      code: {
        lang: 'kotlin',
        text: `// Blocks: Main can't draw a single frame for 2 s
fun refreshBlocking() { Thread.sleep(2_000); render() }

// Suspends: Main keeps drawing; render() resumes on Main later
suspend fun refresh() { delay(2_000); render() }

// Trap: suspend in name only, still blocks the caller's thread
suspend fun readConfig(): String = File("config.json").readText()`,
      },
      set: { main: { color: 'rose', sub: 'Thread.sleep: frozen' } },
      flows: [{ path: ['main', 'net'], color: 'bad', label: 'blocking read' }],
      focus: ['main'],
    },
    {
      short: 'Dispatchers',
      title: 'Dispatchers pick the thread',
      body: [
        'A dispatcher decides which thread a coroutine resumes on. `Dispatchers.Main` is the UI thread (`viewModelScope` and `lifecycleScope` use `Main.immediate`, which skips a re-post when you are already on it). `Default` has one thread per CPU core (at least 2) for CPU work. `IO` allows up to 64 threads (or the core count, if higher) for calls that block.',
        'IO and Default share one underlying pool, so switching between them often doesn\'t even change thread. The limit is about how many may block at once.',
      ],
      idea: 'Main for UI, Default for CPU work, IO for blocking calls. The dispatcher is about threads, not about speed.',
      code: {
        lang: 'kotlin',
        text: `viewModelScope.launch {                               // Main.immediate
    val json = withContext(Dispatchers.IO) { file.readText() }        // blocking I/O
    val feed = withContext(Dispatchers.Default) { parser.parse(json) } // CPU
    _uiState.value = FeedUiState(feed)                 // back on Main
}`,
      },
      stats: [
        { label: 'Main', value: '1 thread' },
        { label: 'Default', value: 'cores (min 2)' },
        { label: 'IO', value: 'up to 64' },
      ],
      set: { main: { color: 'green', sub: 'Dispatchers.Main' } },
      flows: [
        { path: ['main', 'io', 'net'], color: 'req', label: 'readText', back: true },
        { path: ['main', 'def'], color: 'req', label: 'parse', back: true, delay: 1.2 },
      ],
      focus: ['io', 'def'],
    },
    {
      short: 'Main-safe',
      title: 'withContext and main-safety',
      body: [
        '`withContext` switches dispatcher for a block, suspends the caller, and returns the result on the original dispatcher. It is the normal way to hop threads, and unlike `launch` it doesn\'t create a new concurrent job.',
        'The convention: every suspend function is main-safe. The class that does the blocking work switches dispatcher itself, so callers never have to know. Inject the dispatcher so tests can replace it. Retrofit `suspend` methods and Room `suspend` DAOs are already main-safe: wrapping them in `withContext(IO)` adds nothing.',
      ],
      idea: 'The function that blocks owns the withContext. Callers should be able to call any suspend fun from Main.',
      code: {
        lang: 'kotlin',
        text: `class FeedRepository(
    private val api: LegacyFeedApi,                          // blocking client
    private val io: CoroutineDispatcher = Dispatchers.IO,    // injectable for tests
) {
    suspend fun feed(): List<Post> = withContext(io) {
        api.fetchFeedBlocking().map(::toPost)
    }
}
// Anywhere, including Main:  val posts = repository.feed()`,
      },
      flows: [{ path: ['main', 'io', 'net'], color: 'req', label: 'withContext(io)', back: true }],
      focus: ['main', 'io'],
    },
    {
      short: 'Pitfalls',
      title: 'Common dispatcher mistakes',
      body: [
        'Blocking on `Default` starves CPU work: there are only a few threads, so one slow network call there delays every parse and sort in the app. `runBlocking` on the main thread freezes it until the coroutine finishes, and can deadlock if that coroutine needs Main.',
        'When a resource can\'t take much parallelism (a SQLite connection, a rate-limited API), cap it with `limitedParallelism` instead of creating your own thread pool.',
      ],
      idea: 'Never block Default, never runBlocking on Main; use limitedParallelism to cap concurrency.',
      code: {
        lang: 'kotlin',
        text: `// A view of the IO pool that runs at most 4 tasks at once
private val dbDispatcher = Dispatchers.IO.limitedParallelism(4)

// Don't: blocks Main until done, and deadlocks if the work needs Main
fun onClick() = runBlocking { repository.feed() }`,
      },
      set: { def: { color: 'rose', sub: 'blocked by a network call' } },
      flows: [{ path: ['def', 'main'], color: 'bad', label: 'parse waits' }],
      focus: ['def'],
    },
    {
      short: 'React Native',
      title: 'Compared with async/await in React Native',
      body: [
        'JavaScript\'s `async`/`await` is the same idea: the function becomes a resumable state machine (engines build async functions on the same machinery as generators), and `await` gives the JS thread back to the event loop.',
        'The difference is that JS has one thread and no dispatchers. `fetch` runs natively off the JS thread, but `JSON.parse` and your own loops still run on it. Heavy CPU work has to move to a native (Turbo) module or a worklet runtime, not to "another dispatcher".',
      ],
      idea: 'await and suspend both free the thread while waiting; only Kotlin lets you choose which thread the work runs on.',
      code: {
        lang: 'js',
        text: `async function loadFeed() {
  const res = await fetch(url);     // network runs natively; JS thread is free
  const feed = await res.json();    // parsing still happens on the JS thread
  setFeed(feed);                    // same JS thread, no thread switch
}`,
      },
      set: { def: { color: 'violet', sub: 'one thread per core' } },
      show: ['js'],
      flows: [{ path: ['js', 'main', 'io', 'net'], color: 'req', label: 'fetch (native)', back: true }],
      focus: ['js'],
    },
  ],
  quiz: [
    {
      q: 'What does the compiler add to a suspend function?',
      options: ['A new thread', 'A hidden Continuation parameter and a state machine', 'A Handler that posts to Main', 'A lock around the body'],
      answer: 1,
      why: 'Continuation-passing style: the function can return COROUTINE_SUSPENDED and be resumed later at the right label.',
    },
    {
      q: 'A suspend function calls File.readText() directly. What happens if you call it from Main?',
      options: ['It runs on IO automatically', 'It blocks the main thread', 'It throws NetworkOnMainThreadException', 'It is skipped'],
      answer: 1,
      why: 'suspend doesn\'t move work anywhere. A blocking call blocks the current thread unless something uses withContext.',
    },
    {
      q: 'Where should withContext(Dispatchers.IO) live?',
      options: ['In every caller, just in case', 'In the class that makes the blocking call', 'Only in Activities', 'Around Retrofit suspend calls'],
      answer: 1,
      why: 'Main-safety: the function that blocks switches dispatcher, so every suspend fun is safe to call from Main.',
    },
  ],
};

const structured = {
  id: 'structured-concurrency',
  title: 'Structured Concurrency and Cancellation',
  summary: 'How scopes form a Job tree, why cancellation flows down and failures flow up.',
  minutes: 11,
  level: 'Advanced',
  goals: [
    'Scopes and the Job tree behind viewModelScope',
    'Cooperative cancellation and its pitfalls',
    'How exceptions propagate, and supervisorScope',
    'Why GlobalScope is a smell',
  ],
  legend: [
    { color: 'req', label: 'parent → child' },
    { color: 'bad', label: 'cancellation / failure' },
    { color: 'event', label: 'uncaught exception' },
  ],
  scene: {
    nodes: {
      scope: { at: [0, -5], w: 1.8, d: 1.8, color: 'violet', label: 'viewModelScope', sub: 'SupervisorJob + Main' },
      load: { at: [-3.5, -1], color: 'green', label: 'launch { load }', sub: 'Job' },
      refresh: { at: [3.5, -1], color: 'green', label: 'launch { refresh }', sub: 'Job' },
      profile: { at: [-6, 3], color: 'cyan', label: 'async { profile }', sub: 'Deferred' },
      feed: { at: [-1.5, 3], color: 'cyan', label: 'async { feed }', sub: 'Deferred' },
      handler: { at: [4, 4], color: 'amber', label: 'ExceptionHandler', sub: 'last resort, roots only', hidden: true },
      global: { at: [6.5, -5], color: 'rose', label: 'GlobalScope', sub: 'no parent, no owner', hidden: true },
    },
    links: [['scope', 'load'], ['scope', 'refresh'], ['load', 'profile'], ['load', 'feed'], ['refresh', 'handler']],
  },
  steps: [
    {
      short: 'Job tree',
      title: 'Every coroutine has a parent',
      body: [
        'A `CoroutineScope` is just a holder for a `CoroutineContext` with a `Job`. Every `launch` or `async` started in it creates a child `Job`, and coroutines started inside that become grandchildren. The result is a tree.',
        'The tree gives two guarantees: a parent doesn\'t complete until all its children have, and cancelling a parent cancels everything below it. That is what "structured" means: no coroutine outlives the thing that started it.',
      ],
      idea: 'Scopes form a Job tree; a parent waits for its children and cancelling it cancels them all.',
      code: {
        lang: 'kotlin',
        text: `fun load() = viewModelScope.launch {          // child of the scope's Job
    val profile = async { api.profile() }         // grandchild
    val feed = async { api.feed() }               // grandchild, runs concurrently
    _uiState.value = HomeUiState(profile.await(), feed.await())
}`,
      },
      flows: [
        { path: ['scope', 'load', 'profile'], color: 'req', label: 'child' },
        { path: ['scope', 'load', 'feed'], color: 'req', delay: 0.4 },
        { path: ['scope', 'refresh'], color: 'req', delay: 0.8 },
      ],
      focus: ['scope', 'load'],
    },
    {
      short: 'Cancel down',
      title: 'Cancellation flows down the tree',
      body: [
        'When the ViewModel is cleared, `viewModelScope` is cancelled. The cancellation travels down to every child and grandchild, so in-flight requests stop and nobody writes to state that no one will read. `lifecycleScope` does the same when its Lifecycle is destroyed.',
        'You get this for free only if you launch in the right scope. That is why you should rarely create a bare `CoroutineScope()` inside a class that has no clear end.',
      ],
      idea: 'Pick the scope whose lifetime matches the work: the scope\'s end cancels everything in it.',
      code: {
        lang: 'kotlin',
        text: `// Inside ViewModel.clear(), conceptually:
viewModelScope.cancel()   // load, refresh, profile, feed: all cancelled`,
      },
      set: {
        scope: { sub: 'cancelled: onCleared' },
        load: { color: 'slate', sub: 'cancelled' },
        refresh: { color: 'slate', sub: 'cancelled' },
        profile: { color: 'slate', sub: 'cancelled' },
        feed: { color: 'slate', sub: 'cancelled' },
      },
      flows: [
        { path: ['scope', 'load', 'profile'], color: 'bad', label: 'cancel' },
        { path: ['scope', 'load', 'feed'], color: 'bad' },
        { path: ['scope', 'refresh'], color: 'bad' },
      ],
    },
    {
      short: 'Cooperative',
      title: 'Cancellation is cooperative',
      body: [
        'Cancelling a Job only sets a flag. The coroutine notices when it next reaches a suspension point from kotlinx.coroutines (`delay`, `withContext`, `emit`, `await`…), which then throws `CancellationException`. A tight CPU loop with no suspension points runs to the end regardless.',
        'In long loops call `ensureActive()` (or check `isActive`, or `yield()`). And never swallow `CancellationException`: a blanket `catch (e: Exception)` or `runCatching` around a suspend call catches it, and the coroutine carries on as if nothing happened.',
      ],
      idea: 'Check for cancellation in long loops, and always rethrow CancellationException.',
      code: {
        lang: 'kotlin',
        text: `suspend fun hashAll(files: List<File>) = withContext(Dispatchers.Default) {
    files.map { file ->
        ensureActive()                 // throws CancellationException if cancelled
        sha256(file)
    }
}

try {
    api.feed()
} catch (e: CancellationException) {
    throw e                            // let cancellation finish its job
} catch (e: IOException) {
    showError(e)                       // catch what you can actually handle
}`,
      },
      set: {
        scope: { sub: 'SupervisorJob + Main' },
        load: { color: 'green', sub: 'Job' },
        refresh: { color: 'green', sub: 'Job' },
        profile: { color: 'cyan', sub: 'Deferred' },
        feed: { color: 'rose', sub: 'tight loop, never checks' },
      },
      flows: [{ path: ['load', 'feed'], color: 'bad', label: 'cancel (ignored)' }],
      focus: ['feed'],
    },
    {
      short: 'Failures up',
      title: 'Failures flow up, then down again',
      body: [
        'With a regular `Job`, a child that fails with an exception cancels its parent, the parent cancels its other children, and the exception keeps travelling up. One failed `async` tears down the whole `load`, including the healthy `feed` request. That is usually right: half a screen is no use.',
        '`viewModelScope` uses a `SupervisorJob`, so the failure stops there and `refresh` keeps running. Wrap the concurrent work in `coroutineScope { }` and catch around it: catching inside `async` is too late, because the parent is already cancelled.',
      ],
      idea: 'A failing child cancels its parent and siblings; catch around coroutineScope, not inside async.',
      code: {
        lang: 'kotlin',
        text: `fun load() = viewModelScope.launch {
    try {
        coroutineScope {                         // one fails → all cancelled
            val profile = async { api.profile() }
            val feed = async { api.feed() }
            _uiState.value = HomeUiState(profile.await(), feed.await())
        }
    } catch (e: IOException) {
        _uiState.value = HomeUiState(error = e.message)
    }
}`,
      },
      set: {
        profile: { color: 'rose', sub: 'throws IOException' },
        load: { color: 'rose', sub: 'failed' },
        feed: { color: 'slate', sub: 'cancelled' },
        refresh: { color: 'green', sub: 'unaffected' },
      },
      flows: [
        { path: ['profile', 'load', 'scope'], color: 'bad', label: 'failure' },
        { path: ['load', 'feed'], color: 'bad', delay: 0.8 },
      ],
      focus: ['profile', 'load', 'feed'],
    },
    {
      short: 'Supervisor',
      title: 'supervisorScope and CoroutineExceptionHandler',
      body: [
        'When children are independent (sync contacts, sync photos), use `supervisorScope` or a `SupervisorJob`: a failing child no longer cancels its siblings. But then each child must handle its own errors, because an uncaught one still crashes an Android app.',
        'A `CoroutineExceptionHandler` is the last stop for uncaught exceptions. It only works on root coroutines (a `launch` directly in a scope or a supervisor), never on `async`, whose exception is delivered by `await()`. Use it for logging, not for control flow.',
      ],
      idea: 'Supervisors isolate failures between siblings; the exception handler is a logging hook, not a try/catch.',
      code: {
        lang: 'kotlin',
        text: `suspend fun syncAll() = supervisorScope {
    launch {                                    // fails alone
        try { syncContacts() } catch (e: IOException) { log(e) }
    }
    launch {
        try { syncPhotos() } catch (e: IOException) { log(e) }
    }
}

private val handler = CoroutineExceptionHandler { _, e -> crashReporter.log(e) }
fun refresh() = viewModelScope.launch(handler) { repository.refresh() }`,
      },
      set: {
        profile: { color: 'cyan', sub: 'Deferred' },
        load: { color: 'green', sub: 'Job' },
        feed: { color: 'cyan', sub: 'Deferred' },
        refresh: { color: 'rose', sub: 'uncaught exception' },
      },
      show: ['handler'],
      flows: [{ path: ['refresh', 'handler'], color: 'event', label: 'uncaught' }],
      focus: ['refresh', 'handler'],
    },
    {
      short: 'GlobalScope',
      title: 'Why GlobalScope is a smell',
      body: [
        '`GlobalScope` has no Job. Coroutines launched there have no parent, so nothing cancels them, nothing waits for them, and their failures surface nowhere useful. If the lambda captures an Activity, that Activity leaks until the work ends. It is marked `@DelicateCoroutinesApi` for a reason.',
        'For work that must outlive a screen, inject an application-wide scope you own (and can replace in tests). For work that must survive process death, use WorkManager.',
      ],
      idea: 'Every coroutine should have an owner. Use an injected app scope or WorkManager instead of GlobalScope.',
      code: {
        lang: 'kotlin',
        text: `// Smell: no owner, no cancellation, captures 'this'
GlobalScope.launch { upload(photo) }

// Better: one app-wide scope, provided by DI
@Provides @Singleton
fun appScope(): CoroutineScope = CoroutineScope(SupervisorJob() + Dispatchers.Default)`,
      },
      set: { refresh: { color: 'green', sub: 'Job' } },
      show: ['global'],
      flows: [{ path: ['global', 'refresh'], color: 'bad', label: 'outside the tree' }],
      focus: ['global'],
    },
  ],
  quiz: [
    {
      q: 'A CPU loop inside a cancelled coroutine keeps running. Why?',
      options: ['Cancellation only works on Main', 'Cancellation is cooperative; the loop never reaches a suspension point or checks isActive', 'The Job tree is broken', 'Dispatchers.Default ignores cancellation'],
      answer: 1,
      why: 'Cancelling sets a flag. Code must suspend or call ensureActive() to notice it.',
    },
    {
      q: 'Inside coroutineScope, one of two async calls throws. What happens to the other?',
      options: ['It continues and its result is returned', 'It is cancelled, and the exception propagates out of coroutineScope', 'It is retried', 'Nothing until you call await on it'],
      answer: 1,
      why: 'With a regular Job, a failing child cancels the parent and all its other children.',
    },
    {
      q: 'Where does a CoroutineExceptionHandler take effect?',
      options: ['On any async', 'On root coroutines started with launch', 'Inside withContext blocks', 'Only in GlobalScope'],
      answer: 1,
      why: 'Child coroutines delegate exceptions to their parent; async exposes its exception through await().',
    },
  ],
};

const coldFlows = {
  id: 'cold-flows',
  title: 'Cold Flows and Operators',
  summary: 'Build a search-as-you-type pipeline and learn how Flow handles threads, errors and slow collectors.',
  minutes: 11,
  level: 'Intermediate',
  goals: [
    'What a Flow is and why it is cold',
    'Operators: debounce, distinctUntilChanged, flatMapLatest',
    'flowOn, catch and context preservation',
    'Backpressure: buffer, conflate, collectLatest',
  ],
  legend: [
    { color: 'req', label: 'value emitted' },
    { color: 'res', label: 'result' },
    { color: 'bad', label: 'cancelled / dropped' },
  ],
  scene: {
    nodes: {
      builder: { at: [-6, 3.5], color: 'violet', label: 'flow { emit() }', sub: 'runs once per collect' },
      collector: { at: [2, 4], color: 'green', label: 'collect { }', sub: 'ViewModel, on Main' },
      collector2: { at: [-2.5, 7], color: 'green', label: 'Second collect', sub: 'runs the block again', hidden: true },
      query: { kind: 'phone', at: [-6.5, -5.5], color: 'slate', label: 'Search field', sub: 'MutableStateFlow<String>', hidden: true },
      debounce: { at: [-2.5, -5.5], color: 'amber', label: 'debounce(300)', sub: 'wait for a pause', hidden: true },
      distinct: { at: [1.5, -5.5], color: 'amber', label: 'distinctUntilChanged', sub: 'drop repeats', hidden: true },
      latest: { at: [5.5, -5.5], color: 'violet', label: 'flatMapLatest', sub: 'cancel stale search', hidden: true },
      api: { kind: 'cyl', at: [6.5, 0.5], color: 'cyan', label: 'Search API', sub: 'repo.search(q): Flow', hidden: true },
    },
    links: [
      ['builder', 'collector'], ['builder', 'collector2'],
      ['query', 'debounce'], ['debounce', 'distinct'], ['distinct', 'latest'], ['latest', 'api'], ['api', 'collector'],
    ],
  },
  steps: [
    {
      short: 'Flow',
      title: 'A Flow is a suspending stream',
      body: [
        'A `Flow<T>` is a recipe for producing values over time. The `flow { }` builder takes a suspend lambda that calls `emit`. Building the flow does nothing; the block runs only when someone calls `collect`, and it runs in the collector\'s coroutine.',
        '`collect` is a suspend function that returns when the flow completes. For an endless flow that means never, so collect inside its own `launch`, not in the middle of other work.',
      ],
      idea: 'A Flow is code that emits values, run by collect. No collect, no work.',
      code: {
        lang: 'kotlin',
        text: `fun prices(): Flow<Price> = flow {
    while (true) {                 // nothing runs until someone collects
        emit(api.latestPrice())
        delay(5_000)
    }
}

viewModelScope.launch {
    prices().collect { price -> _uiState.update { it.copy(price = price) } }
}`,
      },
      flows: [{ path: ['builder', 'collector'], color: 'req', label: 'emit' }],
      focus: ['builder', 'collector'],
    },
    {
      short: 'Cold',
      title: 'Cold means one run per collector',
      body: [
        'Each `collect` starts the block from scratch. Two collectors on the same cold flow mean two independent runs: two network requests, two database queries. Nothing is shared and nothing is cached.',
        'That is a feature: a cold flow holds no resources while unobserved. When you do want one upstream shared by many collectors, you turn it into a hot flow with `stateIn` or `shareIn` (next lesson).',
      ],
      idea: 'Cold flows don\'t share: every collector gets its own run of the producer.',
      code: {
        lang: 'kotlin',
        text: `val feed: Flow<List<Post>> = flow { emit(api.feed()) }   // nothing happens yet

launch { feed.collect(::showList) }     // network request #1
launch { feed.collect(::showBadge) }    // network request #2, fully independent`,
      },
      show: ['collector2'],
      flows: [
        { path: ['builder', 'collector'], color: 'req', label: 'run #1' },
        { path: ['builder', 'collector2'], color: 'req', label: 'run #2', delay: 0.5 },
      ],
      focus: ['builder', 'collector', 'collector2'],
    },
    {
      short: 'Operators',
      title: 'Search as you type',
      body: [
        'Operators return new flows that wrap the upstream. For a search box: `debounce` waits until typing pauses, `filter` ignores tiny queries, `distinctUntilChanged` skips a search when the trimmed text didn\'t change, and `flatMapLatest` starts a search for each query.',
        '`debounce` is still a `@FlowPreview` API and `flatMapLatest` is `@ExperimentalCoroutinesApi`, so both need an opt-in. They have been stable in practice for years.',
      ],
      idea: 'Compose small operators into a pipeline; each one is a few lines of suspend code around collect.',
      code: {
        lang: 'kotlin',
        text: `@OptIn(FlowPreview::class, ExperimentalCoroutinesApi::class)
val results: Flow<List<Hit>> = query          // MutableStateFlow<String>
    .debounce(300)                            // wait for a 300 ms pause
    .map { it.trim() }
    .filter { it.length >= 2 }
    .distinctUntilChanged()                   // "kot " → "kot": no new search
    .flatMapLatest { q -> repository.search(q) }`,
      },
      hide: ['builder', 'collector2'],
      show: ['query', 'debounce', 'distinct', 'latest', 'api'],
      set: { collector: { sub: 'results.collect' } },
      flows: [{ path: ['query', 'debounce', 'distinct', 'latest', 'api', 'collector'], color: 'req', label: '"kotlin"' }],
    },
    {
      short: 'Latest',
      title: 'flatMapLatest cancels stale work',
      body: [
        'When a new query arrives while the previous search is still in flight, `flatMapLatest` cancels the old inner flow and switches to the new one. Results for "ko" can never arrive after, and overwrite, results for "kotlin".',
        'Plain `flatMapConcat` would wait for every old search to finish; `flatMapMerge` would run them all and interleave the results. For "only the latest matters" UIs, latest is what you want.',
      ],
      idea: 'flatMapLatest = switch to the newest value and cancel the work for the old one.',
      stats: [
        { label: '"ko"', value: 'cancelled', tone: 'bad' },
        { label: '"kotlin"', value: 'shown' },
      ],
      set: { latest: { sub: 'cancelled "ko"' } },
      flows: [
        { path: ['latest', 'api'], color: 'bad', label: '"ko"' },
        { path: ['latest', 'api', 'collector'], color: 'res', label: '"kotlin"', delay: 0.8 },
      ],
      focus: ['latest', 'api'],
    },
    {
      short: 'flowOn',
      title: 'flowOn, catch and context preservation',
      body: [
        'A flow emits in the collector\'s context, so you may not call `emit` from inside `withContext`: that breaks context preservation and throws `IllegalStateException`. Use `flowOn(dispatcher)` instead. It changes the dispatcher for everything upstream of it, and leaves the collector where it was.',
        '`catch` works the same way: it only sees exceptions from upstream operators, and can emit a fallback. An exception thrown inside your `collect` block is not caught by it. Rethrown `CancellationException` passes straight through.',
      ],
      idea: 'flowOn and catch affect what is upstream of them; the collector keeps its own context.',
      code: {
        lang: 'kotlin',
        text: `repository.search(q)                     // flow { emit(api.search(q)) }
    .map { hits -> hits.map(::toRow) }   // upstream of flowOn: runs on Default
    .flowOn(Dispatchers.Default)
    .catch { e -> log(e); emit(emptyList()) }   // upstream errors only
    .collect { rows -> render(rows) }    // collector's context: Main`,
      },
      set: { latest: { sub: 'cancel stale search' }, api: { sub: 'flowOn(Default) upstream' } },
      flows: [{ path: ['api', 'collector'], color: 'res', label: 'rows on Main' }],
      focus: ['api', 'collector'],
    },
    {
      short: 'Backpressure',
      title: 'Slow collectors and backpressure',
      body: [
        'By default producer and collector run in one coroutine: `emit` suspends until the collector has finished with the value. That is natural backpressure: a slow collector slows the producer down, and nothing piles up.',
        'To decouple them, `buffer()` runs the producer in a separate coroutine with a queue. `conflate()` keeps only the newest value, so a slow collector skips intermediate ones. `collectLatest` cancels the collector\'s work for an old value as soon as a new one arrives.',
      ],
      idea: 'emit suspends until collected; buffer, conflate and collectLatest choose what happens when the collector is slow.',
      code: {
        lang: 'kotlin',
        text: `sensor.readings()            // emits every 10 ms
    .conflate()              // collector busy? keep only the newest reading
    .collect { draw(it) }    // takes about 16 ms

downloads.progress()
    .buffer(capacity = 64)   // producer runs ahead in its own coroutine
    .collect { save(it) }`,
      },
      set: { collector: { color: 'amber', sub: 'slow: about 16 ms each' }, api: { sub: 'emits every 10 ms' } },
      flows: [
        { path: ['api', 'collector'], color: 'req', label: 'newest' },
        { path: ['api', 'collector'], color: 'bad', label: 'skipped', delay: 0.5 },
      ],
      focus: ['api', 'collector'],
    },
  ],
  quiz: [
    {
      q: 'Two screens collect the same cold flow that makes a network request. How many requests?',
      options: ['One, shared', 'Two, one per collector', 'None until both collect', 'Depends on the dispatcher'],
      answer: 1,
      why: 'Cold flows run their producer once per collect. Use stateIn or shareIn to share.',
    },
    {
      q: 'Why use flatMapLatest for search?',
      options: ['It caches results', 'It cancels the previous search when a new query arrives', 'It runs searches in parallel', 'It debounces input'],
      answer: 1,
      why: 'Stale searches are cancelled, so old results can\'t overwrite new ones.',
    },
    {
      q: 'You need the producer on Dispatchers.Default. What is the correct approach?',
      options: ['withContext(Default) { emit(x) } inside flow { }', '.flowOn(Dispatchers.Default) after the producer', 'Collect on Default', 'launch(Default) inside the builder'],
      answer: 1,
      why: 'flowOn changes the upstream context; emitting from another context violates context preservation.',
    },
  ],
};

const hotFlows = {
  id: 'stateflow-sharedflow',
  title: 'Hot Flows: StateFlow and SharedFlow',
  summary: 'Share one upstream with many collectors, survive rotation, and decide how to send one-off events.',
  minutes: 11,
  level: 'Advanced',
  goals: [
    'Hot vs cold, and what StateFlow guarantees',
    'stateIn with SharingStarted.WhileSubscribed(5_000)',
    'Conflation and equality: why some updates vanish',
    'SharedFlow, shareIn and the one-off events debate',
  ],
  legend: [
    { color: 'req', label: 'upstream data' },
    { color: 'res', label: 'state to UI' },
    { color: 'event', label: 'one-off event' },
    { color: 'bad', label: 'lost / stopped' },
  ],
  scene: {
    nodes: {
      source: { kind: 'cyl', at: [-6.5, 0], color: 'cyan', label: 'Room query', sub: 'cold Flow<List<Note>>' },
      state: { at: [-2, 0], w: 1.8, d: 1.8, color: 'violet', label: 'StateFlow', sub: 'uiState: latest value' },
      timer: { at: [-2.5, -5.5], color: 'amber', label: 'WhileSubscribed', sub: 'stops 5 s after last', hidden: true },
      screen1: { kind: 'phone', at: [3, -3.5], color: 'slate', label: 'Notes screen', sub: 'collector 1' },
      screen2: { kind: 'phone', at: [3, 3.5], color: 'slate', label: 'Badge', sub: 'collector 2' },
      events: { at: [-2, 5], color: 'amber', label: 'Channel', sub: 'one-off events', hidden: true },
    },
    links: [['source', 'state'], ['timer', 'state'], ['state', 'screen1'], ['state', 'screen2'], ['events', 'screen2']],
  },
  steps: [
    {
      short: 'Hot',
      title: 'StateFlow: a hot holder of the latest value',
      body: [
        'A hot flow exists independently of its collectors. `StateFlow` always has a current `value`, gives it to every new collector immediately, then sends updates. Many collectors share the same state; collecting starts no new work.',
        'Expose it read-only and mutate a private `MutableStateFlow`. Use `update { }` for read-modify-write: it retries atomically if another coroutine changed the value in between.',
      ],
      idea: 'StateFlow = an observable value: always has one, shares it with every collector.',
      code: {
        lang: 'kotlin',
        text: `class NotesViewModel : ViewModel() {
    private val _uiState = MutableStateFlow(NotesUiState())
    val uiState: StateFlow<NotesUiState> = _uiState.asStateFlow()

    fun onQueryChanged(q: String) = _uiState.update { it.copy(query = q) }
}`,
      },
      flows: [
        { path: ['state', 'screen1'], color: 'res', label: 'value' },
        { path: ['state', 'screen2'], color: 'res', label: 'same value' },
      ],
      focus: ['state', 'screen1', 'screen2'],
    },
    {
      short: 'stateIn',
      title: 'stateIn: from cold to hot',
      body: [
        '`stateIn` collects a cold upstream (a Room query, a repository flow) in a scope and exposes the result as a `StateFlow`. However many collectors attach, the Room query runs once.',
        '`SharingStarted` decides when the upstream runs. `Eagerly` starts now and never stops; `Lazily` starts on the first collector and never stops. `WhileSubscribed(5_000)` starts on the first collector and stops 5 seconds after the last one leaves, keeping the last value.',
      ],
      idea: 'stateIn shares one upstream run between all collectors; SharingStarted decides when it runs.',
      code: {
        lang: 'kotlin',
        text: `val uiState: StateFlow<NotesUiState> = notesDao.observeAll()   // cold
    .map { notes -> NotesUiState(notes = notes) }
    .stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5_000),
        initialValue = NotesUiState(loading = true),
    )`,
      },
      show: ['timer'],
      flows: [
        { path: ['source', 'state', 'screen1'], color: 'req', label: 'one query' },
        { path: ['state', 'screen2'], color: 'res', delay: 0.8 },
      ],
      focus: ['source', 'state', 'timer'],
    },
    {
      short: 'Why 5 s',
      title: 'Why WhileSubscribed(5_000)',
      body: [
        'On rotation the Activity is destroyed and recreated, typically in well under a second. For that moment there are zero collectors. With a 5 s timeout the upstream keeps running, so the new screen gets the cached value and the query isn\'t restarted.',
        'When the user goes to the home screen, collectors stop (next lesson) and after 5 s the upstream is cancelled: no database observers or location updates for an invisible app. `Eagerly` would keep them running for the ViewModel\'s whole life.',
      ],
      idea: 'The 5 s grace period survives configuration changes but still stops work when the app is really in the background.',
      stats: [
        { label: 'Rotation', value: 'upstream kept' },
        { label: 'Background > 5 s', value: 'upstream stopped' },
      ],
      set: { screen1: { sub: 'rotating: 0 collectors' }, timer: { sub: 'counting: 5 s grace' } },
      flows: [{ path: ['timer', 'state'], color: 'event', label: 'still within 5 s' }],
      focus: ['timer', 'state', 'screen1'],
    },
    {
      short: 'Conflation',
      title: 'Conflation and equality',
      body: [
        'StateFlow is conflated: a slow collector only sees the latest value and silently skips intermediate ones. It is also distinct by `equals`: setting a value equal to the current one emits nothing.',
        'That bites when you mutate a list in place and set the same object again: nothing is emitted, the UI doesn\'t update. Keep UI state immutable and always set a new copy. If you need every value, StateFlow is the wrong tool.',
      ],
      idea: 'StateFlow is state, not a stream of events: intermediate and equal values are dropped.',
      code: {
        lang: 'kotlin',
        text: `// Emits: a new, unequal value
_uiState.update { it.copy(notes = it.notes + note) }

// Never emits: same instance, so equals() is true
state.mutableNotes.add(note)
_uiState.value = state`,
      },
      set: { screen1: { sub: 'collector 1' }, timer: { sub: 'stops 5 s after last' } },
      flows: [
        { path: ['state', 'screen1'], color: 'bad', label: 'equal: skipped' },
        { path: ['state', 'screen1'], color: 'res', label: 'new copy', delay: 0.8 },
      ],
      focus: ['state', 'screen1'],
    },
    {
      short: 'SharedFlow',
      title: 'SharedFlow and shareIn',
      body: [
        '`SharedFlow` is the general hot flow: no initial value, a configurable `replay` cache and buffer, and no equality check, so every emission is delivered to every current collector. `StateFlow` is a SharedFlow with replay 1 plus conflation and equality.',
        '`shareIn` turns a cold flow into a SharedFlow: useful for a single WebSocket or sensor stream read by several collectors. With `replay = 0`, an emission while nobody collects is simply gone.',
      ],
      idea: 'SharedFlow broadcasts every emission to current collectors; replay decides what late collectors get.',
      code: {
        lang: 'kotlin',
        text: `val ticks: SharedFlow<Tick> = socket.ticks()          // one WebSocket…
    .shareIn(viewModelScope, SharingStarted.WhileSubscribed(), replay = 1)

private val _toasts = MutableSharedFlow<String>()     // replay = 0
// tryEmit/emit while nobody collects: the message is dropped`,
      },
      set: { state: { label: 'SharedFlow', sub: 'replay = 1, every value' }, source: { label: 'WebSocket', sub: 'cold: one per collect' } },
      flows: [
        { path: ['source', 'state', 'screen1'], color: 'req', label: 'tick' },
        { path: ['state', 'screen2'], color: 'req', label: 'tick', delay: 0.6 },
      ],
      focus: ['source', 'state'],
    },
    {
      short: 'Events',
      title: 'One-off events: the great debate',
      body: [
        'Navigation, snackbars and "payment done" are events, not state. A `SharedFlow` with no replay drops them when no one is collecting, for example during rotation. A `Channel` buffers them until one collector receives them, which is better, but an event can still be lost if the collector is cancelled after receiving and before handling it.',
        'Google\'s architecture guidance therefore prefers modelling events as state: put the message in `UiState`, let the UI show it, then tell the ViewModel it was handled. It is more code, but it survives rotation and process death and is easy to test.',
      ],
      idea: 'Prefer events-as-state acknowledged by the UI; if you use a Channel, collect it on Main.immediate.',
      code: {
        lang: 'kotlin',
        text: `// Option A: Channel, each event to exactly one collector
private val _events = Channel<UiEvent>(Channel.BUFFERED)
val events = _events.receiveAsFlow()

// Option B (guidance): an event is state until the UI consumes it
data class NotesUiState(val userMessage: String? = null /* … */)
fun userMessageShown() = _uiState.update { it.copy(userMessage = null) }`,
      },
      set: { state: { label: 'StateFlow', sub: 'uiState: latest value' }, source: { label: 'Room query', sub: 'cold Flow<List<Note>>' } },
      show: ['events'],
      flows: [
        { path: ['events', 'screen2'], color: 'event', label: 'navigate' },
        { path: ['state', 'screen1'], color: 'res', label: 'userMessage', delay: 0.6 },
      ],
      focus: ['events', 'state'],
    },
  ],
  quiz: [
    {
      q: 'Why WhileSubscribed(5_000) rather than Eagerly?',
      options: ['It is faster', 'It survives rotation but stops upstream work when the app is backgrounded', 'It replays more values', 'Eagerly is deprecated'],
      answer: 1,
      why: 'The grace period covers the brief gap during a configuration change; longer gaps stop the upstream.',
    },
    {
      q: 'You add an item to a mutable list inside your state and set the same state object again. What happens?',
      options: ['The UI updates', 'Nothing is emitted, because the new value equals the old one', 'An exception', 'Two emissions'],
      answer: 1,
      why: 'StateFlow skips values equal to the current one. Use immutable state and copy().',
    },
    {
      q: 'What happens to an emission on a MutableSharedFlow (replay = 0) with no collectors?',
      options: ['It is buffered forever', 'It is dropped', 'It throws', 'It waits for the first collector'],
      answer: 1,
      why: 'Without replay or subscribers, there is nobody to deliver it to.',
    },
  ],
};

const collectSafely = {
  id: 'collect-lifecycle',
  title: 'Collecting Flows Safely in the UI',
  summary: 'Stop collecting when the screen is not visible, so upstream work and battery use stop too.',
  minutes: 9,
  level: 'Intermediate',
  goals: [
    'Why lifecycleScope.launch { collect } leaks work',
    'Why launchWhenStarted was deprecated',
    'repeatOnLifecycle(STARTED) for Views',
    'collectAsStateWithLifecycle for Compose',
  ],
  legend: [
    { color: 'res', label: 'state to UI' },
    { color: 'req', label: 'upstream work' },
    { color: 'event', label: 'lifecycle signal' },
    { color: 'bad', label: 'wasted work' },
  ],
  scene: {
    nodes: {
      gps: { kind: 'cyl', at: [-6.5, 6], color: 'cyan', label: 'Location updates', sub: 'upstream: costs battery' },
      vm: { at: [-6, 0], color: 'violet', label: 'ViewModel', sub: 'uiState: StateFlow' },
      lifecycle: { at: [-1.5, -6], color: 'amber', label: 'Lifecycle', sub: 'STARTED ↔ STOPPED' },
      ui: { kind: 'phone', at: [-1.5, 1.5], color: 'slate', label: 'MapActivity', sub: 'View-based screen' },
      compose: { kind: 'phone', at: [3, -2.5], color: 'slate', label: 'Compose screen', sub: 'collectAsStateWithLifecycle', hidden: true },
      you: { kind: 'person', at: [3.5, 4], color: 'amber', label: 'you' },
    },
    links: [['gps', 'vm'], ['vm', 'ui'], ['lifecycle', 'ui'], ['you', 'ui'], ['vm', 'compose'], ['lifecycle', 'compose']],
  },
  steps: [
    {
      short: 'The leak',
      title: 'Collecting until onDestroy',
      body: [
        '`lifecycleScope.launch { flow.collect { } }` looks right, but `lifecycleScope` is only cancelled when the Lifecycle is destroyed. Press Home and the Activity is stopped, not destroyed, so the collector keeps running.',
        'It keeps the upstream alive (here, location updates draining the battery) and keeps updating views nobody can see. With `stateIn(WhileSubscribed)` upstream, the subscription count never drops to zero, so the timeout never fires.',
      ],
      idea: 'lifecycleScope lives until DESTROYED; a plain collect in it keeps working in the background.',
      code: {
        lang: 'kotlin',
        text: `// Looks fine. Keeps collecting while the app is in the background.
lifecycleScope.launch {
    viewModel.uiState.collect { render(it) }
}`,
      },
      set: {
        ui: { color: 'rose', sub: 'stopped, still collecting' },
        gps: { color: 'rose', sub: 'GPS on in background' },
      },
      flows: [
        { path: ['you', 'ui'], color: 'event', label: 'Home' },
        { path: ['gps', 'vm', 'ui'], color: 'bad', label: 'wasted', delay: 0.6 },
      ],
      focus: ['ui', 'gps'],
    },
    {
      short: 'launchWhen',
      title: 'Why launchWhenStarted was deprecated',
      body: [
        '`launchWhenStarted` tried to fix this by pausing the coroutine while the Lifecycle was below STARTED. Pausing is not cancelling: the flow stays subscribed, so a `callbackFlow` producer keeps running and its buffer fills, and a `WhileSubscribed` upstream still sees a subscriber.',
        'Because it wasted resources in exactly the case it was meant to handle, the `launchWhenX` family was deprecated in Lifecycle 2.6. Replace it, don\'t suppress the warning.',
      ],
      idea: 'Pausing a collector keeps its upstream alive. Cancel and restart instead.',
      code: {
        lang: 'kotlin',
        text: `// Deprecated: suspends the collector, the upstream keeps producing
lifecycleScope.launchWhenStarted {
    viewModel.locations.collect { marker.position = it }
}`,
      },
      set: { ui: { sub: 'paused, not cancelled' } },
      flows: [
        { path: ['lifecycle', 'ui'], color: 'event', label: 'pause' },
        { path: ['gps', 'vm'], color: 'bad', label: 'still producing', delay: 0.6 },
      ],
      focus: ['lifecycle', 'gps', 'vm'],
    },
    {
      short: 'repeatOn',
      title: 'repeatOnLifecycle(STARTED)',
      body: [
        '`repeatOnLifecycle(STARTED)` launches its block each time the Lifecycle reaches STARTED and cancels it when it drops to STOPPED. Cancelled collectors unsubscribe, so upstream work can actually stop. When the app returns, the block runs again and StateFlow hands over the latest value at once.',
        'Call it once, from `onCreate` (or `onViewCreated` with `viewLifecycleOwner` in a Fragment), and launch one child per flow inside it: `collect` never returns, so a second collect after it would never run.',
      ],
      idea: 'repeatOnLifecycle cancels collectors on STOP and restarts them on START.',
      code: {
        lang: 'kotlin',
        text: `override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    lifecycleScope.launch {
        repeatOnLifecycle(Lifecycle.State.STARTED) {
            launch { viewModel.uiState.collect(::render) }
            launch { viewModel.events.collect(::handle) }
        }
    }
}`,
      },
      set: {
        ui: { color: 'green', sub: 'collects only when STARTED' },
        gps: { color: 'cyan', sub: 'upstream: costs battery' },
      },
      flows: [
        { path: ['lifecycle', 'ui'], color: 'event', label: 'STOPPED: cancel' },
        { path: ['gps', 'vm', 'ui'], color: 'res', label: 'STARTED: collect', delay: 0.8 },
      ],
      focus: ['lifecycle', 'ui'],
    },
    {
      short: 'Compose',
      title: 'collectAsStateWithLifecycle in Compose',
      body: [
        '`collectAsState()` collects for as long as the composable is in the composition. A backgrounded Activity keeps its composition, so it keeps collecting, the same leak as before.',
        '`collectAsStateWithLifecycle()` from `lifecycle-runtime-compose` uses `repeatOnLifecycle` under the hood: it collects only while the Lifecycle is at least STARTED (configurable via `minActiveState`). It is the default choice for Android apps.',
      ],
      idea: 'In Compose on Android, use collectAsStateWithLifecycle, not collectAsState.',
      code: {
        lang: 'kotlin',
        text: `@Composable
fun MapRoute(viewModel: MapViewModel = viewModel()) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    MapScreen(state)
}`,
      },
      show: ['compose'],
      flows: [
        { path: ['vm', 'compose'], color: 'res', label: 'state' },
        { path: ['lifecycle', 'compose'], color: 'event', label: 'STARTED?', delay: 0.6 },
      ],
      focus: ['compose', 'vm'],
    },
    {
      short: 'End to end',
      title: 'The whole chain, and React Native',
      body: [
        'Put it together: the user leaves, the Lifecycle drops to STOPPED, collectors are cancelled, the StateFlow has zero subscribers, and 5 s later `WhileSubscribed` cancels the upstream. Location updates stop. Come back and everything restarts with the cached value on screen immediately.',
        'React Native has no lifecycle-aware collectors, so you do this by hand: subscribe in `useEffect` (or `useFocusEffect` for a screen) and unsubscribe in its cleanup, and react to `AppState` changes for background vs foreground.',
      ],
      idea: 'Lifecycle-aware collection plus WhileSubscribed means nothing runs that nobody can see.',
      code: {
        lang: 'js',
        text: `useEffect(() => {
  const sub = AppState.addEventListener('change', (state) => {
    if (state === 'active') socket.connect();
    else socket.disconnect();          // background: stop the upstream
  });
  return () => sub.remove();           // cleanup is your cancellation
}, []);`,
      },
      set: { ui: { sub: 'STOPPED: not collecting' }, gps: { color: 'slate', sub: 'stopped after 5 s' } },
      flows: [
        { path: ['you', 'ui'], color: 'event', label: 'leave' },
        { path: ['lifecycle', 'ui', 'vm', 'gps'], color: 'event', label: 'stop', delay: 0.6 },
      ],
      focus: ['gps', 'vm', 'ui'],
    },
  ],
  quiz: [
    {
      q: 'lifecycleScope.launch { flow.collect { } } in onCreate. When does collection stop?',
      options: ['onStop', 'onPause', 'onDestroy', 'Never'],
      answer: 2,
      why: 'lifecycleScope is cancelled at DESTROYED; until then the collector runs, even in the background.',
    },
    {
      q: 'Why was launchWhenStarted deprecated?',
      options: ['It was slow', 'It paused the collector but kept the upstream subscribed and producing', 'It crashed on rotation', 'Compose replaced it'],
      answer: 1,
      why: 'Suspending isn\'t cancelling; producers kept running in the background.',
    },
    {
      q: 'In Compose, which collects only while the screen is at least STARTED?',
      options: ['collectAsState()', 'collectAsStateWithLifecycle()', 'LaunchedEffect { collect }', 'remember { flow }'],
      answer: 1,
      why: 'It wraps repeatOnLifecycle; collectAsState follows the composition, which survives backgrounding.',
    },
  ],
};

export default {
  id: 'coroutines',
  title: 'Kotlin Coroutines & Flow',
  color: 'violet',
  lessons: [suspendDispatchers, structured, coldFlows, hotFlows, collectSafely],
};
