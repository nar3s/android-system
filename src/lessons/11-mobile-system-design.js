// Chapter 11 — Mobile system design.
//
// A reusable approach first, then the transports behind "realtime", then four
// classic design questions worked end to end on the client.

const approach = {
  id: 'system-design-approach',
  title: 'How to Approach a Mobile System Design',
  summary: 'A repeatable framework: requirements, client architecture, API, data flow, then deep dives.',
  minutes: 11,
  level: 'Advanced',
  goals: [
    'Turning a vague prompt into functional and non-functional requirements',
    'Sketching the client: UI → ViewModel → repository → DB + network',
    'Designing an API that suits a phone, not just a server',
    'Choosing deep dives and stating trade-offs out loud',
  ],
  legend: [
    { color: 'event', label: 'question / signal' },
    { color: 'req', label: 'request' },
    { color: 'res', label: 'data' },
    { color: 'ipc', label: 'background sync' },
  ],
  scene: {
    nodes: {
      asker: { kind: 'person', at: [-6.5, -5], color: 'amber', label: 'Interviewer', sub: 'or your product lead' },
      reqs: { at: [-3, -5], color: 'amber', label: 'Requirements', sub: 'features, limits, scale' },
      ui: { kind: 'phone', at: [-6.5, 0.5], color: 'slate', label: 'UI', sub: 'Compose or RN screen', hidden: true },
      vm: { at: [-3, 0.5], color: 'green', label: 'ViewModel', sub: 'exposes UI state', hidden: true },
      repo: { at: [0.5, 0.5], w: 1.8, d: 1.8, color: 'green', label: 'Repository', sub: 'single source of truth', hidden: true },
      db: { kind: 'cyl', at: [0.5, 6], color: 'cyan', label: 'Room', sub: 'local database', hidden: true },
      api: { at: [4, 0.5], color: 'violet', label: 'API client', sub: 'Retrofit + OkHttp', hidden: true },
      server: { kind: 'cyl', at: [7, -3.5], color: 'slate', label: 'Backend', sub: 'REST or GraphQL', hidden: true },
      sync: { at: [4, 6], color: 'amber', label: 'Sync worker', sub: 'WorkManager', hidden: true },
    },
    links: [
      ['asker', 'reqs'], ['ui', 'vm'], ['vm', 'repo'], ['repo', 'db'], ['repo', 'api'],
      ['api', 'server'], ['sync', 'repo'], ['sync', 'api'],
    ],
  },
  steps: [
    {
      short: 'Clarify',
      title: 'Start with questions, not boxes',
      body: [
        '"Design Instagram" is deliberately vague. Spend the first few minutes pinning down scope: which screens, which user actions, what is out of scope. Pick two or three core flows (see a feed, post a photo, like) and say explicitly what you will skip (DMs, stories, ads).',
        'Ask who the users are and where: a market with cheap phones and patchy 3G changes the design far more than the feature list does.',
      ],
      idea: 'Agree on two or three core flows and an explicit out-of-scope list before drawing anything.',
      flows: [
        { path: ['asker', 'reqs'], color: 'event', label: '"design a feed"' },
        { path: ['reqs', 'asker'], color: 'event', label: 'which flows?', delay: 0.5 },
      ],
      focus: ['asker', 'reqs'],
    },
    {
      short: 'Non-functional',
      title: 'Non-functional requirements decide the design',
      body: [
        'For mobile, the interesting requirements are rarely the features. Ask about: offline (read-only cache, or offline writes too?), latency (what must appear instantly?), battery and data use (metered networks, background limits), consistency (is a stale like count fine?), and scale (users, items per screen, payload sizes).',
        'Do quick back-of-envelope sums. A feed page of 20 posts is about 20 KB of JSON, but its images are about 2 MB, so image sizing and caching will matter more than JSON parsing.',
      ],
      idea: 'Offline, latency, battery, data use and scale shape a mobile design more than the feature list.',
      stats: [
        { label: 'JSON per page', value: 'about 20 KB' },
        { label: 'Images per page', value: 'about 2 MB', tone: 'bad' },
        { label: 'Offline', value: 'read + queue writes' },
      ],
      set: { reqs: { sub: 'offline, latency, battery' } },
      flows: [{ path: ['asker', 'reqs'], color: 'event', label: 'answers' }],
      focus: ['reqs'],
    },
    {
      short: 'Architecture',
      title: 'Sketch the client architecture',
      body: [
        'Draw the layers you would actually build: a UI that renders state, a ViewModel that holds screen state and survives rotation, a repository that owns the data, and below it a local database and a network client.',
        'Say why each exists. The ViewModel keeps the UI dumb and testable. The repository hides whether data came from disk or network. In React Native the same shape works: components, a hook or store (Zustand, Redux, TanStack Query), and a data layer over SQLite or MMKV plus fetch.',
      ],
      idea: 'UI → ViewModel → repository → (local DB, network). Name each layer\'s job in one sentence.',
      show: ['ui', 'vm', 'repo', 'db', 'api'],
      flows: [{ path: ['ui', 'vm', 'repo', 'api'], color: 'req', label: 'load feed' }],
      focus: ['ui', 'vm', 'repo', 'db', 'api'],
    },
    {
      short: 'API',
      title: 'Design the API for a phone',
      body: [
        'Phones are on slow, high-latency, metered links, so prefer few round trips with exactly the fields the screen needs. Use cursor pagination for lists, ETags or a "since" token for cheap revalidation, and gzip or Brotli compression.',
        'Make writes idempotent with a client-generated ID so a retry after a timeout cannot create duplicates. Version the API: old app versions stay installed for years, so the server must keep serving them.',
      ],
      idea: 'Few round trips, cursor pagination, idempotent writes and a versioned API: phones retry and never all update.',
      code: {
        lang: 'kotlin',
        text: `interface FeedApi {
    @GET("v2/feed")
    suspend fun feed(
        @Query("cursor") cursor: String?,          // opaque, from the last page
        @Query("limit") limit: Int = 20,
    ): FeedPage                                    // { items, nextCursor }

    @POST("v2/posts/{id}/like")                    // id chosen by the client:
    suspend fun like(@Path("id") postId: String,   // retrying is harmless
                     @Header("Idempotency-Key") key: String)
}`,
      },
      show: ['server'],
      flows: [{ path: ['api', 'server'], color: 'req', label: 'GET /v2/feed', back: true }],
      focus: ['api', 'server'],
    },
    {
      short: 'Data flow',
      title: 'One source of truth: the database',
      body: [
        'The most useful pattern to state early: the UI only ever reads from the local database, and the network only ever writes into it. The screen shows cached data instantly, works offline, and updates itself when fresh data lands.',
        'This also settles conflicts in one place: the repository decides how a server response merges with local, not-yet-sent changes.',
      ],
      idea: 'Network writes to the DB, UI observes the DB. Offline support and instant start come for free.',
      code: {
        lang: 'kotlin',
        text: `class FeedRepository(private val dao: PostDao, private val api: FeedApi) {
    val posts: Flow<List<Post>> = dao.observeFeed()        // UI reads only this

    suspend fun refresh() {
        val page = api.feed(cursor = null)
        dao.upsertAll(page.items.map { it.toEntity() })     // network → DB → UI
    }
}`,
      },
      flows: [
        { path: ['server', 'api', 'repo', 'db'], color: 'res', label: 'fresh page' },
        { path: ['db', 'repo', 'vm', 'ui'], color: 'res', label: 'Flow', delay: 0.6 },
      ],
      focus: ['repo', 'db'],
    },
    {
      short: 'Deep dive',
      title: 'Deep dives, trade-offs and failure modes',
      body: [
        'With the skeleton agreed, go deep on the two or three hardest parts for this product: background sync, pagination, image loading, realtime updates, offline writes. For each, give options, pick one, and say what you gave up.',
        'Then walk the failure modes: no network, a slow network, the process killed mid-write, a server error, an old app version, a user on two devices. Finish with how you would observe it in production: crash and ANR rates, startup time, sync success rate.',
      ],
      idea: 'Options → choice → what it costs. Then list failure modes and how you would measure success.',
      show: ['sync'],
      flows: [
        { path: ['sync', 'repo', 'db'], color: 'ipc', label: 'queued writes' },
        { path: ['sync', 'api', 'server'], color: 'ipc', label: 'retry with backoff', delay: 0.4 },
      ],
      focus: ['sync', 'repo', 'api'],
    },
  ],
  quiz: [
    {
      q: 'What should you do in the first few minutes of a mobile system design?',
      options: ['Draw the database schema', 'Clarify core flows, scope and non-functional requirements', 'Pick a networking library', 'Estimate server QPS in detail'],
      answer: 1,
      why: 'The design depends on which flows matter and on constraints such as offline, latency and data use.',
    },
    {
      q: 'In the "single source of truth" pattern, where does the UI read data from?',
      options: ['Directly from the network response', 'From the local database, which the network writes into', 'From SharedPreferences', 'From whichever is faster'],
      answer: 1,
      why: 'Reading only from the DB gives instant cached screens, offline support and one place to merge changes.',
    },
    {
      q: 'Why should a "like" request carry a client-generated ID or idempotency key?',
      options: ['To make it faster', 'So a retry after a timeout cannot create a duplicate', 'For analytics', 'Because REST requires it'],
      answer: 1,
      why: 'Phones retry on flaky networks; the server can recognise and ignore the repeat.',
    },
  ],
};

const realtime = {
  id: 'realtime-updates',
  title: 'Realtime: Polling, SSE, WebSockets and Push',
  summary: 'How each way of getting live updates behaves on a phone, and why push plus sync usually wins.',
  minutes: 11,
  level: 'Advanced',
  goals: [
    'Polling, long polling, SSE and WebSockets compared',
    'Why backgrounding silently kills connections',
    'Reconnecting with exponential backoff and jitter',
    'Combining FCM push with a sync call',
  ],
  legend: [
    { color: 'req', label: 'request' },
    { color: 'res', label: 'update' },
    { color: 'event', label: 'push' },
    { color: 'bad', label: 'dropped' },
  ],
  scene: {
    nodes: {
      app: { kind: 'phone', at: [-6.5, 0], color: 'slate', label: 'Your app', sub: 'in the foreground' },
      conn: { at: [-1.5, 0], w: 1.8, d: 1.8, color: 'amber', label: 'HTTP polling', sub: 'GET every 30 s' },
      server: { kind: 'cyl', at: [4.5, 0], color: 'slate', label: 'Backend', sub: 'produces events' },
      fcm: { at: [-1.5, -5.5], color: 'cyan', label: 'FCM', sub: 'via Google Play services', hidden: true },
      os: { at: [-5, 5.5], color: 'rose', label: 'Android', sub: 'Doze, cached-app freezer', hidden: true },
      nat: { at: [2, 5.5], color: 'rose', label: 'Carrier NAT', sub: 'drops idle TCP', hidden: true },
    },
    links: [['app', 'conn'], ['conn', 'server'], ['server', 'fcm'], ['fcm', 'app'], ['os', 'app'], ['nat', 'conn']],
  },
  steps: [
    {
      short: 'Polling',
      title: 'Polling: simple and wasteful',
      body: [
        'The app asks "anything new?" every N seconds. It is trivial to build and works through every proxy, but most responses are empty, the average delay is half the interval, and every request wakes the cellular radio, which then stays in a high-power state for several seconds afterwards.',
        'Polling is fine for slow-changing data on a visible screen (an order status every 30 s), never in the background.',
      ],
      idea: 'Polling trades battery and latency for simplicity. Only poll while the screen is visible.',
      stats: [
        { label: 'Avg delay', value: '≈ interval ÷ 2' },
        { label: 'Empty replies', value: 'most of them', tone: 'bad' },
      ],
      flows: [
        { path: ['app', 'conn', 'server'], color: 'req', label: 'anything new?', back: true },
        { path: ['app', 'conn', 'server'], color: 'req', back: true, delay: 0.5 },
      ],
      focus: ['app', 'conn'],
    },
    {
      short: 'SSE',
      title: 'Long polling and Server-Sent Events',
      body: [
        'Long polling holds each request open until there is news (or a timeout), then the client immediately asks again: lower latency, still one request per event. Server-Sent Events go further: one long HTTP response that the server keeps writing events into.',
        'SSE is one-way (server to client), plain HTTP, and has reconnection with a Last-Event-ID built into the protocol. OkHttp supports it with the okhttp-sse artifact; in React Native you need a library such as react-native-sse.',
      ],
      idea: 'SSE = one long HTTP response streaming events. Great for one-way feeds like live scores.',
      code: {
        lang: 'kotlin',
        text: `val factory = EventSources.createFactory(okHttp)
factory.newEventSource(Request.Builder().url("$BASE/scores/stream").build(),
    object : EventSourceListener() {
        override fun onEvent(source: EventSource, id: String?, type: String?, data: String) {
            scores.tryEmit(json.decodeFromString<Score>(data))
        }
    })`,
      },
      set: { conn: { color: 'cyan', label: 'SSE stream', sub: 'one long HTTP response' } },
      flows: [
        { path: ['server', 'conn', 'app'], color: 'res', label: 'event' },
        { path: ['server', 'conn', 'app'], color: 'res', delay: 0.35 },
        { path: ['server', 'conn', 'app'], color: 'res', delay: 0.7 },
      ],
      focus: ['conn', 'server'],
    },
    {
      short: 'WebSocket',
      title: 'WebSockets: two-way, low latency',
      body: [
        'A WebSocket upgrades one HTTP connection into a full-duplex channel. Both sides send small frames at any time with no per-message HTTP overhead, which suits chat, typing indicators, multiplayer and collaborative editing.',
        'The cost is state: the server must hold a connection per online user, and you design your own message protocol, acknowledgements and resume logic. React Native has a built-in WebSocket global with the same browser API.',
      ],
      idea: 'WebSockets give two-way, low-latency messaging, but you own the protocol, acks and resume.',
      code: {
        lang: 'kotlin',
        text: `val okHttp = OkHttpClient.Builder()
    .pingInterval(30, TimeUnit.SECONDS)      // heartbeat: detects dead links
    .build()

val ws = okHttp.newWebSocket(Request.Builder().url("wss://chat.example.com/v1").build(),
    object : WebSocketListener() {
        override fun onMessage(webSocket: WebSocket, text: String) = handle(text)
        override fun onFailure(webSocket: WebSocket, t: Throwable, r: Response?) = reconnect()
    })`,
      },
      set: { conn: { color: 'violet', label: 'WebSocket', sub: 'full duplex over TCP' } },
      flows: [
        { path: ['app', 'conn', 'server'], color: 'req', label: 'send' },
        { path: ['server', 'conn', 'app'], color: 'res', label: 'push', delay: 0.4 },
      ],
      focus: ['conn'],
    },
    {
      short: 'Background',
      title: 'Backgrounding kills your connection',
      body: [
        'A socket only lives as long as your process can run. Once the app leaves the screen, Android may freeze the cached process, Doze cuts network access, and the low-memory killer may end it. Meanwhile carrier NATs and proxies silently drop TCP connections that have been idle for a few minutes.',
        'Often nothing tells you: the socket looks open but is dead. Heartbeats (WebSocket pings) detect it. The usual design is to hold the socket only while in the foreground and close it deliberately when the app is backgrounded.',
      ],
      idea: 'Assume every long-lived connection dies in the background. Connect in onStart, close in onStop.',
      code: {
        lang: 'kotlin',
        text: `ProcessLifecycleOwner.get().lifecycle.addObserver(object : DefaultLifecycleObserver {
    override fun onStart(owner: LifecycleOwner) = socket.connect()     // app visible
    override fun onStop(owner: LifecycleOwner) = socket.close()        // app hidden
})
// React Native: AppState.addEventListener('change', s => s === 'active' ? connect() : close())`,
      },
      show: ['os', 'nat'],
      set: {
        app: { sub: 'backgrounded' },
        conn: { color: 'rose', sub: 'looks open, is dead' },
      },
      flows: [
        { path: ['os', 'app'], color: 'bad', label: 'freeze' },
        { path: ['nat', 'conn'], color: 'bad', label: 'idle timeout', delay: 0.4 },
      ],
      focus: ['os', 'nat', 'conn'],
    },
    {
      short: 'Reconnect',
      title: 'Reconnect with backoff and jitter',
      body: [
        'When the connection drops, reconnect, but not instantly and not on a fixed timer. If a server restarts and a million clients all retry after exactly 1 s, they knock it over again (a thundering herd).',
        'Use exponential backoff with a cap, plus random jitter so clients spread out. Reset the delay after a successful connection, and retry straight away when the network comes back (ConnectivityManager.registerDefaultNetworkCallback) or the app returns to the foreground. On reconnect, resume from the last event ID you processed.',
      ],
      idea: 'Exponential backoff + full jitter + resume from the last seen ID. Never retry in lockstep.',
      code: {
        lang: 'kotlin',
        text: `suspend fun connectWithBackoff() {
    var attempt = 0
    while (currentCoroutineContext().isActive) {
        if (socket.tryConnect(resumeFrom = lastEventId)) return
        val cap = min(60_000L, 1_000L shl min(attempt++, 6))   // 1 s, 2 s, 4 s … 60 s
        delay(Random.nextLong(cap))                            // "full jitter"
    }
}`,
      },
      hide: ['nat'],
      set: {
        app: { sub: 'in the foreground' },
        conn: { color: 'violet', sub: 'reconnecting…' },
      },
      flows: [
        { path: ['app', 'conn', 'server'], color: 'bad', label: 'retry 1' },
        { path: ['app', 'conn', 'server'], color: 'bad', label: 'retry 2', delay: 0.35 },
        { path: ['app', 'conn', 'server'], color: 'req', label: 'connected', delay: 0.75 },
      ],
      focus: ['app', 'conn'],
    },
    {
      short: 'Push + sync',
      title: 'Push to wake, then sync to catch up',
      body: [
        'In the background, let Firebase Cloud Messaging carry the signal. Google Play services keeps one shared connection for every app on the phone, so you get updates without a socket of your own. Data messages are small (about 4 KB) and not guaranteed to arrive in order or at all, so treat them as a "something changed" tickle.',
        'On the tickle, or when the app opens, call a sync endpoint with your last cursor and fetch what you missed. Use high priority only for messages that show a notification right away. In React Native, @react-native-firebase/messaging or expo-notifications wrap the same FCM service.',
      ],
      idea: 'Foreground: socket. Background: FCM tickle. Always: a "changes since cursor" sync as the source of truth.',
      code: {
        lang: 'kotlin',
        text: `class PushService : FirebaseMessagingService() {
    override fun onMessageReceived(msg: RemoteMessage) {
        // Don't trust the payload to be complete: just schedule a catch-up sync.
        WorkManager.getInstance(this).enqueueUniqueWork("sync", ExistingWorkPolicy.REPLACE,
            OneTimeWorkRequestBuilder<SyncWorker>()
                .setExpedited(OutOfQuotaPolicy.RUN_AS_NON_EXPEDITED_WORK_REQUEST).build())
    }
}`,
      },
      show: ['fcm'],
      set: {
        app: { sub: 'backgrounded' },
        conn: { color: 'slate', label: 'Sync call', sub: 'GET /changes?since=…' },
      },
      flows: [
        { path: ['server', 'fcm', 'app'], color: 'event', label: 'tickle' },
        { path: ['app', 'conn', 'server'], color: 'req', label: 'since=c812', back: true, delay: 0.5 },
      ],
      focus: ['fcm', 'app', 'conn'],
    },
  ],
  quiz: [
    {
      q: 'Your chat app keeps a WebSocket open. The user locks the phone for 20 minutes. What should you expect?',
      options: ['The socket stays up thanks to pings', 'The connection is likely dead, possibly without any error, and must be re-established', 'Android keeps sockets alive for all apps', 'FCM takes over the socket'],
      answer: 1,
      why: 'Process freezing, Doze and NAT timeouts kill idle connections in the background, often silently.',
    },
    {
      q: 'Why add random jitter to reconnection backoff?',
      options: ['To make retries faster', 'So many clients do not retry at the same moment and overload the server', 'It saves data', 'Because TCP requires it'],
      answer: 1,
      why: 'Synchronised retries form a thundering herd; jitter spreads them out.',
    },
    {
      q: 'Which statement about FCM data messages is accurate?',
      options: ['They are delivered exactly once, in order', 'They are small and best treated as a signal to sync from the server', 'They can carry unlimited payloads', 'They need a WebSocket per app'],
      answer: 1,
      why: 'Payloads are limited to about 4 KB and delivery is best-effort, so the sync call is the source of truth.',
    },
  ],
};

const newsFeed = {
  id: 'design-news-feed',
  title: 'Design: An Infinite News Feed',
  summary: 'Cursor pagination, a Room cache driven by Paging 3, prefetching, images and new posts at the top.',
  minutes: 12,
  level: 'Advanced',
  goals: [
    'Why cursors beat offsets for a changing list',
    'Room as the source of truth with Paging 3 and RemoteMediator',
    'Prefetching and sizing images through a CDN',
    'Refresh, deduplication and new items arriving at the top',
  ],
  legend: [
    { color: 'req', label: 'request' },
    { color: 'res', label: 'data' },
    { color: 'event', label: 'user action' },
  ],
  scene: {
    nodes: {
      ui: { kind: 'phone', at: [-6.5, 0], color: 'slate', label: 'Feed screen', sub: 'LazyColumn' },
      pager: { at: [-3, 0], color: 'green', label: 'Pager', sub: 'Paging 3' },
      mediator: { at: [0.5, -3.5], color: 'violet', label: 'RemoteMediator', sub: 'fetches the next page', hidden: true },
      api: { kind: 'cyl', at: [4.5, -3.5], color: 'slate', label: 'Feed API', sub: 'cursor pagination' },
      room: { kind: 'cyl', at: [0.5, 4.5], color: 'cyan', label: 'Room', sub: 'posts + remote keys', hidden: true },
      cdn: { at: [4.5, 4.5], color: 'amber', label: 'Image CDN', sub: 'resized per device', hidden: true },
    },
    links: [['ui', 'pager'], ['pager', 'room'], ['pager', 'mediator'], ['mediator', 'api'], ['mediator', 'room'], ['ui', 'cdn']],
  },
  steps: [
    {
      short: 'API',
      title: 'Requirements and a cursor-based API',
      body: [
        'Requirements: endless scroll, instant start from cache, readable offline, smooth at 60–120 fps, modest data use. New posts arrive constantly while the user scrolls.',
        'That rules out offset pagination. With ?offset=40, if five posts were added at the top since page 1, page 3 repeats five items you already showed; deletions skip items. A cursor is an opaque pointer to "after this item" (for example an encoded timestamp and ID), so pages stay stable however the list changes.',
      ],
      idea: 'Use opaque cursors, not offsets: inserts and deletes at the top cannot shift your pages.',
      code: {
        lang: 'ts',
        text: `// GET /v2/feed?cursor=eyJ0IjoxNzM…&limit=20
type FeedPage = {
  items: Post[];              // newest first
  nextCursor: string | null;  // null = end of feed
};
type Post = { id: string; author: User; text: string;
              image?: { url: string; width: number; height: number; blurhash: string } };`,
      },
      stats: [
        { label: 'Offset', value: 'duplicates & gaps', tone: 'bad' },
        { label: 'Cursor', value: 'stable pages' },
      ],
      flows: [{ path: ['ui', 'pager', 'api'], color: 'req', label: '?cursor=c9f2', back: true }],
      focus: ['pager', 'api'],
    },
    {
      short: 'Room',
      title: 'Room is the source of truth',
      body: [
        'Don\'t page straight from the network. Store posts in Room and let Paging 3 read pages from the database: a cold start shows the cached feed immediately, scrolling works offline, and a like made on a post updates the row in place.',
        'Room generates a PagingSource for you, and the Pager turns it into a Flow<PagingData> that the list collects. In React Native, the equivalent is FlashList or FlatList fed by TanStack Query\'s useInfiniteQuery, persisted to storage for an instant start.',
      ],
      idea: 'Page from the local DB; the network only fills it. Instant start, offline reading, consistent updates.',
      code: {
        lang: 'kotlin',
        text: `@Dao interface PostDao {
    @Query("SELECT * FROM posts ORDER BY feedPosition")
    fun pagingSource(): PagingSource<Int, PostEntity>
}

@Composable fun Feed(vm: FeedViewModel) {
    val posts = vm.posts.collectAsLazyPagingItems()
    LazyColumn { items(posts.itemCount, key = posts.itemKey { it.id }) { PostRow(posts[it]) } }
}`,
      },
      show: ['room'],
      flows: [{ path: ['room', 'pager', 'ui'], color: 'res', label: 'cached pages' }],
      focus: ['room', 'pager'],
    },
    {
      short: 'Mediator',
      title: 'RemoteMediator loads more as you scroll',
      body: [
        'When the user nears the end of what Room holds, Paging calls your RemoteMediator with LoadType.APPEND. It fetches the next page using the cursor saved in a "remote keys" table, writes posts and the new cursor in one transaction, and Room\'s invalidation makes the list update.',
        'prefetchDistance (by default the page size) sets how early that happens. Prefetch about one screen ahead so the user never sees a spinner on a decent network.',
      ],
      idea: 'RemoteMediator: fetch with the saved cursor, write posts + next cursor in one transaction, let Room notify.',
      code: {
        lang: 'kotlin',
        text: `override suspend fun load(type: LoadType, state: PagingState<Int, PostEntity>): MediatorResult {
    val cursor = when (type) {
        LoadType.REFRESH -> null
        LoadType.PREPEND -> return MediatorResult.Success(endOfPaginationReached = true)
        LoadType.APPEND -> keys.next() ?: return MediatorResult.Success(endOfPaginationReached = true)
    }
    val page = try { api.feed(cursor) } catch (e: IOException) { return MediatorResult.Error(e) }
    db.withTransaction {
        if (type == LoadType.REFRESH) { dao.clearFeed(); keys.clear() }
        dao.upsertAll(page.items.map { it.toEntity() })   // upsert by id: no duplicates
        keys.save(page.nextCursor)
    }
    return MediatorResult.Success(endOfPaginationReached = page.nextCursor == null)
}`,
      },
      show: ['mediator'],
      flows: [
        { path: ['pager', 'mediator', 'api'], color: 'req', label: 'APPEND', back: true },
        { path: ['mediator', 'room', 'pager', 'ui'], color: 'res', label: 'invalidate', delay: 0.6 },
      ],
      focus: ['mediator', 'api', 'room'],
    },
    {
      short: 'Images',
      title: 'Images are most of the bytes',
      body: [
        'A 20-post page is about 20 KB of JSON and about 2 MB of images. Never download originals: ask the CDN for a size that matches the slot on this device (width × density) in a modern format such as WebP or AVIF. The API can return a URL template or the CDN can take ?w= parameters.',
        'Send width, height and a tiny blurhash with each post so the row can reserve its exact size and paint a placeholder before the image arrives: no layout jumps.',
      ],
      idea: 'Request images at display size from a CDN, and send dimensions + blurhash so rows never jump.',
      stats: [
        { label: 'Original photo', value: 'about 4 MB' },
        { label: '1080 px WebP', value: 'about 150 KB' },
      ],
      show: ['cdn'],
      flows: [{ path: ['ui', 'cdn'], color: 'req', label: '?w=1080&fmt=webp', back: true }],
      focus: ['ui', 'cdn'],
    },
    {
      short: 'Refresh',
      title: 'Pull-to-refresh and new posts at the top',
      body: [
        'Pull-to-refresh triggers LoadType.REFRESH: fetch page 1, replace the cached feed in one transaction. Because rows are upserted by post ID and the list uses stable keys, posts already on screen don\'t flicker or duplicate.',
        'For posts that arrive while the user is reading, don\'t insert them above the viewport and yank the scroll position. Show a "12 new posts" pill (driven by a cheap check or a push), and refresh only when tapped. Also decide how long the cache lives, for example refresh on open if it is older than 15 minutes (RemoteMediator.initialize).',
      ],
      idea: 'Stable keys + upsert by ID prevent duplicates; new posts wait behind a pill instead of moving the list.',
      set: { ui: { sub: '↑ 12 new posts' } },
      flows: [
        { path: ['ui', 'pager', 'mediator', 'api'], color: 'event', label: 'REFRESH' },
        { path: ['api', 'mediator', 'room', 'pager', 'ui'], color: 'res', label: 'page 1', delay: 0.5 },
      ],
      focus: ['ui', 'mediator', 'room'],
    },
  ],
  quiz: [
    {
      q: 'Five posts are added to the top between page 1 and page 2. With offset pagination, what does page 2 show?',
      options: ['Exactly the next 20 posts', 'Five posts the user already saw', 'An error', 'Only the new posts'],
      answer: 1,
      why: 'Everything shifted down by five, so the offset lands five items too early. Cursors avoid this.',
    },
    {
      q: 'In Paging 3 with RemoteMediator, where does the list read its pages from?',
      options: ['Directly from Retrofit', 'From Room, which RemoteMediator fills from the network', 'From the image cache', 'From SharedPreferences'],
      answer: 1,
      why: 'Room is the single source of truth; RemoteMediator only writes network pages into it.',
    },
    {
      q: 'How should new posts that arrive while the user is mid-scroll be handled?',
      options: ['Insert them at the top immediately', 'Show a "new posts" pill and refresh when tapped', 'Ignore them until the next install', 'Append them at the bottom'],
      answer: 1,
      why: 'Inserting above the viewport moves what the user is reading; a pill lets them choose.',
    },
  ],
};

const chat = {
  id: 'design-chat-app',
  title: 'Design: An Offline-Capable Chat App',
  summary: 'Message IDs, a send queue with delivery states, sockets and push, ordering and attachments.',
  minutes: 12,
  level: 'Advanced',
  goals: [
    'A message model with client IDs and server sequence numbers',
    'An outbox: pending → sent → delivered → read',
    'WebSocket in the foreground, FCM in the background',
    'Ordering, deduplication, catch-up sync and attachments',
  ],
  legend: [
    { color: 'event', label: 'local write' },
    { color: 'req', label: 'to server' },
    { color: 'res', label: 'ack / message' },
    { color: 'ipc', label: 'push' },
  ],
  scene: {
    nodes: {
      ui: { kind: 'phone', at: [-6.5, 0], color: 'slate', label: 'Chat screen', sub: 'observes Room' },
      repo: { at: [-2.5, 0], w: 1.8, d: 1.8, color: 'green', label: 'ChatRepository', sub: 'outbox + sync' },
      db: { kind: 'cyl', at: [-2.5, 6], color: 'cyan', label: 'Room', sub: 'messages + outbox' },
      ws: { at: [1.5, -4], color: 'violet', label: 'WebSocket', sub: 'while in the foreground' },
      server: { kind: 'cyl', at: [5.5, 0], color: 'slate', label: 'Chat server', sub: 'assigns seq numbers' },
      fcm: { at: [1.5, 6], color: 'cyan', label: 'FCM', sub: 'wakes app in background', hidden: true },
      worker: { at: [-6.5, 6], color: 'amber', label: 'WorkManager', sub: 'uploads attachments', hidden: true },
    },
    links: [
      ['ui', 'repo'], ['repo', 'db'], ['repo', 'ws'], ['ws', 'server'],
      ['server', 'fcm'], ['fcm', 'repo'], ['worker', 'repo'], ['ui', 'worker'],
    ],
  },
  steps: [
    {
      short: 'Model',
      title: 'Two IDs per message',
      body: [
        'Requirements: send and read while offline, no lost or duplicated messages, correct order in every conversation, receipts, attachments, history on a new device. The message model carries most of that.',
        'The phone gives every message a UUID when the user taps Send, so it can be shown, stored and retried before the server has seen it. The server then assigns a per-conversation sequence number that defines the one true order. Device clocks are wrong often enough that you never sort by them.',
      ],
      idea: 'Client UUID for identity and dedup; server sequence number for order. Never order by device time.',
      code: {
        lang: 'kotlin',
        text: `@Entity(tableName = "messages", indices = [Index("conversationId", "seq")])
data class MessageEntity(
    @PrimaryKey val clientId: String,   // UUID made on the phone at send time
    val conversationId: String,
    val seq: Long?,                     // set by the server; null while pending
    val senderId: String,
    val body: String,
    val createdAt: Long,                // local clock: display only, never ordering
    val status: Status,                 // PENDING, SENT, DELIVERED, READ, FAILED
)`,
      },
      focus: ['db', 'server'],
    },
    {
      short: 'Outbox',
      title: 'Send through an outbox',
      body: [
        'Tapping Send writes the message to Room as PENDING and the UI shows it at once with a clock icon. The repository sends pending messages in order over the socket; the server stores each one, assigns its seq and acks with the clientId. Only then does the row become SENT.',
        'DELIVERED and READ arrive later as receipts from the other side. If there is no ack, the message stays pending and is resent on reconnect, which is safe because the server dedupes on clientId. After repeated failures, mark it FAILED and offer "tap to retry".',
      ],
      idea: 'Write locally first (PENDING), send from the outbox, update state from server acks and receipts.',
      stats: [
        { label: 'PENDING', value: 'saved locally' },
        { label: 'SENT', value: 'server ack, seq set' },
        { label: 'DELIVERED / READ', value: 'receipts' },
      ],
      flows: [
        { path: ['ui', 'repo', 'db'], color: 'event', label: 'insert PENDING' },
        { path: ['repo', 'ws', 'server'], color: 'req', label: 'send c7a1', delay: 0.35 },
        { path: ['server', 'ws', 'repo', 'db'], color: 'res', label: 'ack seq=1042', delay: 0.75 },
      ],
      focus: ['repo', 'db', 'ws'],
    },
    {
      short: 'Transport',
      title: 'Socket in the foreground, push in the background',
      body: [
        'While a chat is open, a WebSocket gives instant delivery, typing indicators and receipts. When the app goes to the background, close it: Android will kill it anyway.',
        'In the background, the server sends an FCM message. A high-priority message with a notification shows the alert immediately; the app can also use the brief wake-up to sync the conversation so it is already up to date when opened. For end-to-end encrypted chats, the push only carries IDs and the app fetches and decrypts.',
      ],
      idea: 'WebSocket while visible; FCM to notify and trigger a sync when not. Both feed the same Room tables.',
      show: ['fcm'],
      set: { ws: { color: 'slate', sub: 'closed in background' } },
      flows: [
        { path: ['server', 'fcm', 'repo'], color: 'ipc', label: 'new message' },
        { path: ['repo', 'server'], color: 'req', label: 'sync', back: true, delay: 0.5 },
      ],
      focus: ['fcm', 'repo', 'server'],
    },
    {
      short: 'Sync',
      title: 'Ordering, dedup and catch-up',
      body: [
        'Messages can arrive twice (socket and push) or out of order (a resend overtakes). Make every write an upsert keyed by clientId, and sort by seq, with pending messages (no seq yet) at the bottom in local order.',
        'Per conversation, remember the highest seq you have stored. On reconnect or app open, ask for everything after it and page until caught up. A gap in seq numbers on the socket also means you missed something: fetch the range instead of guessing.',
      ],
      idea: 'Upsert by clientId, order by seq, and catch up with "messages after my last seq" on every reconnect.',
      code: {
        lang: 'kotlin',
        text: `suspend fun catchUp(conversationId: String) {
    var after = dao.maxSeq(conversationId) ?: 0L
    do {
        val page = api.messages(conversationId, afterSeq = after, limit = 200)
        dao.upsertAll(page.items.map { it.toEntity(Status.SENT) })  // dedupe by clientId
        after = page.items.lastOrNull()?.seq ?: after
    } while (page.hasMore)
}`,
      },
      set: { ws: { color: 'violet', sub: 'reconnected' } },
      flows: [
        { path: ['repo', 'ws', 'server'], color: 'req', label: 'after_seq=1041', back: true },
        { path: ['repo', 'db'], color: 'event', label: 'upsert', delay: 0.6 },
      ],
      focus: ['repo', 'server', 'db'],
    },
    {
      short: 'Attachments',
      title: 'Attachments go around the socket',
      body: [
        'Don\'t push a 30 MB video through the chat socket. Insert the message as PENDING with a local file reference and a thumbnail, then let a WorkManager job upload the file to object storage (resumable, with retries), get back a mediaId, and only then send a small message that references it.',
        'Receivers download lazily: thumbnail first, full file on tap or on Wi-Fi. Compress images and video on the device first; it saves the user\'s data and your storage.',
      ],
      idea: 'Upload attachments separately and durably, then send a small message that points to them.',
      show: ['worker'],
      flows: [
        { path: ['ui', 'worker', 'repo'], color: 'event', label: 'upload video' },
        { path: ['repo', 'ws', 'server'], color: 'req', label: 'msg + mediaId', delay: 0.5 },
      ],
      focus: ['worker', 'repo'],
    },
  ],
  quiz: [
    {
      q: 'Why does each message get a UUID on the phone before it is sent?',
      options: ['For encryption', 'So it can be stored, shown and retried, and the server can dedupe resends', 'Because servers cannot make IDs', 'To sort by it'],
      answer: 1,
      why: 'The client ID makes retries idempotent and lets the message exist locally while offline.',
    },
    {
      q: 'How should messages in a conversation be ordered?',
      options: ['By the sender\'s device timestamp', 'By the server-assigned sequence number, pending ones last', 'Alphabetically by ID', 'By arrival time on this phone'],
      answer: 1,
      why: 'Device clocks drift and arrival order varies; the server sequence is the one agreed order.',
    },
    {
      q: 'The app was in the background for an hour. What brings it up to date when opened?',
      options: ['Every FCM message, which contains all messages', 'Asking the server for messages after the last stored seq', 'Reopening the WebSocket is enough', 'Waiting for the next push'],
      answer: 1,
      why: 'Pushes can be dropped or collapsed; a catch-up sync from the last known seq is complete.',
    },
  ],
};

const imageLoading = {
  id: 'design-image-pipeline',
  title: 'Design: An Image-Loading Pipeline',
  summary: 'Memory cache, disk cache, network, decoding at size and cancellation, as Coil and Glide do it.',
  minutes: 11,
  level: 'Advanced',
  goals: [
    'The lookup order: memory → disk → network',
    'Cache keys that include size and transformations',
    'Decoding at target size, hardware bitmaps and pooling',
    'Cancellation, placeholders, and expo-image on React Native',
  ],
  legend: [
    { color: 'req', label: 'lookup' },
    { color: 'res', label: 'image' },
    { color: 'bad', label: 'cancelled' },
  ],
  scene: {
    nodes: {
      row: { kind: 'phone', at: [-6.5, 0], color: 'slate', label: 'List row', sub: '120 dp thumbnail' },
      req: { at: [-3, 0], color: 'green', label: 'ImageRequest', sub: 'url + size + transforms' },
      mem: { at: [0, -4], color: 'cyan', label: 'Memory cache', sub: 'decoded bitmaps, LRU' },
      disk: { kind: 'cyl', at: [4, -4], color: 'cyan', label: 'Disk cache', sub: 'encoded bytes' },
      cdn: { kind: 'cyl', at: [6.5, 0.5], color: 'slate', label: 'CDN', sub: 'image at ?w=360' },
      decoder: { at: [1.5, 3.5], color: 'violet', label: 'Decoder', sub: 'downsamples on decode', hidden: true },
    },
    links: [['row', 'req'], ['req', 'mem'], ['mem', 'disk'], ['disk', 'cdn'], ['cdn', 'decoder'], ['disk', 'decoder'], ['decoder', 'req']],
  },
  steps: [
    {
      short: 'Request',
      title: 'Requirements and the request',
      body: [
        'Requirements: scroll a grid of hundreds of images at full frame rate, show something instantly, stay well inside the memory limit, and avoid re-downloading. Every image load starts as a request: the URL, the target size in pixels, transformations (crop, rounded corners) and a lifecycle.',
        'The size matters: a 120 dp slot on a 3× screen is 360 px. The cache key is built from all of these, so a 360 px circle-cropped thumbnail and the full-screen version are different entries.',
      ],
      idea: 'A request = URL + pixel size + transformations + lifecycle. The cache key includes all of them.',
      stats: [
        { label: 'Slot', value: '120 dp × 3 = 360 px' },
        { label: 'Frame budget', value: '8–16 ms' },
      ],
      flows: [{ path: ['row', 'req'], color: 'req', label: 'load(url, 360 px)' }],
      focus: ['row', 'req'],
    },
    {
      short: 'Memory',
      title: 'Memory cache: the fast path',
      body: [
        'First stop is an in-memory LRU of decoded bitmaps. A hit is a map lookup, so the image can be drawn in the same frame with no flicker, which is what makes scrolling back up feel instant.',
        'Size it to a share of the app\'s available memory (Coil defaults to roughly a fifth to a quarter, depending on the device), and clear it in onTrimMemory. Coil also keeps weak references to bitmaps still on screen; Glide calls this "active resources".',
      ],
      idea: 'Memory cache hit = draw immediately. It is an LRU of decoded bitmaps sized to a share of RAM.',
      code: {
        lang: 'kotlin',
        text: `class App : Application(), SingletonImageLoader.Factory {
    override fun newImageLoader(context: PlatformContext) = ImageLoader.Builder(context)
        .memoryCache { MemoryCache.Builder().maxSizePercent(context, 0.20).build() }
        .diskCache {
            DiskCache.Builder()
                .directory(context.cacheDir.resolve("images").toOkioPath())
                .maxSizeBytes(250L * 1024 * 1024)
                .build()
        }
        .build()
}`,
      },
      flows: [{ path: ['row', 'req', 'mem'], color: 'req', label: 'hit?', back: true, backColor: 'res' }],
      focus: ['req', 'mem'],
    },
    {
      short: 'Disk + net',
      title: 'Disk cache, then the network',
      body: [
        'On a memory miss, a worker thread checks the disk cache, which holds encoded bytes (JPEG, WebP) and survives restarts. On a disk miss, fetch from the CDN, honouring HTTP cache headers, and write the bytes to disk on the way through.',
        'Good loaders also coalesce: if ten rows ask for the same URL at once, Glide runs one download and shares it. Everything off the main thread: lookups, I/O and decoding.',
      ],
      idea: 'Memory → disk → network, all off the main thread, with duplicate in-flight requests merged.',
      stats: [
        { label: 'Memory hit', value: 'same frame' },
        { label: 'Disk hit', value: 'a few ms' },
        { label: 'Network', value: '100s of ms', tone: 'bad' },
      ],
      flows: [{ path: ['req', 'mem', 'disk', 'cdn'], color: 'req', label: 'miss → fetch', back: true }],
      focus: ['mem', 'disk', 'cdn'],
    },
    {
      short: 'Decode',
      title: 'Decode at the size you show',
      body: [
        'A 4000 × 3000 photo decoded at ARGB_8888 is 4 bytes × 12 million pixels, about 48 MB. The same image decoded for a 360 px slot is about 0.5 MB. Always downsample during decode (ImageDecoder.setTargetSize, or BitmapFactory inSampleSize), never decode full size and then scale.',
        'On Android 8+, hardware bitmaps keep pixels only in GPU memory, which saves RAM and upload time; Coil uses them by default when it can. Glide reuses bitmaps through a pool (inBitmap) to reduce GC churn; Coil dropped pooling because native-heap bitmaps since Android 8 made it less valuable.',
      ],
      idea: 'Downsample while decoding. Full-size decodes are the classic image OOM.',
      code: {
        lang: 'kotlin',
        text: `val bitmap = ImageDecoder.decodeBitmap(ImageDecoder.createSource(file)) { decoder, info, _ ->
    val scale = 360f / min(info.size.width, info.size.height)
    decoder.setTargetSize((info.size.width * scale).toInt(), (info.size.height * scale).toInt())
    decoder.allocator = ImageDecoder.ALLOCATOR_HARDWARE     // pixels live on the GPU
}`,
      },
      stats: [
        { label: 'Full decode', value: 'about 48 MB', tone: 'bad' },
        { label: 'At 360 px', value: 'about 0.5 MB' },
      ],
      show: ['decoder'],
      flows: [
        { path: ['cdn', 'decoder', 'req', 'row'], color: 'res', label: 'decoded 360 px' },
        { path: ['decoder', 'req', 'mem'], color: 'res', label: 'cache it', delay: 0.5 },
      ],
      focus: ['decoder'],
    },
    {
      short: 'Cancel',
      title: 'Cancel what scrolled away, fill the gap',
      body: [
        'In a fast fling, most requested images are off screen before they finish. Tie each request to the row: when the row is recycled or leaves composition, cancel the request so the bandwidth and decode time go to visible rows. Coil does this through coroutine cancellation; Glide clears the old request when a recycled view gets a new one.',
        'While loading, show a placeholder of the right size (a colour or blurhash from the API) and crossfade in. Reserving the size up front prevents the list from jumping.',
      ],
      idea: 'Requests follow the row\'s lifecycle: recycled means cancelled. Placeholders keep the layout stable.',
      code: {
        lang: 'kotlin',
        text: `AsyncImage(                                    // cancelled automatically when the
    model = ImageRequest.Builder(LocalPlatformContext.current)   // item leaves composition
        .data(post.imageUrl)
        .crossfade(true)
        .build(),
    placeholder = BlurHashPainter(post.blurhash),  // your own Painter
    contentDescription = null,
    contentScale = ContentScale.Crop,
    modifier = Modifier.size(120.dp),              // the size Coil decodes to
)`,
      },
      set: { row: { color: 'rose', sub: 'scrolled off screen' } },
      flows: [
        { path: ['row', 'req'], color: 'bad', label: 'cancel' },
        { path: ['req', 'mem', 'disk', 'cdn'], color: 'bad', label: 'abort fetch', delay: 0.3 },
      ],
      focus: ['row', 'req'],
    },
    {
      short: 'Libraries',
      title: 'Coil, Glide and expo-image',
      body: [
        'You rarely build this yourself: Coil (Kotlin-first, coroutines, Compose Multiplatform) and Glide (mature, view-based apps) implement the whole pipeline. Your design job is configuration: cache sizes, CDN URLs at the right width, placeholders and prefetching the next rows.',
        'In React Native, expo-image wraps Glide on Android and SDWebImage on iOS, so you get the same memory and disk caching, downsampling and cancellation. Use recyclingKey in recycled lists so a reused cell never flashes the previous image. The built-in Image uses Fresco on Android.',
      ],
      idea: 'Use Coil, Glide or expo-image; your design work is sizes, CDN URLs, placeholders and cache policy.',
      code: {
        lang: 'jsx',
        text: `import { Image } from 'expo-image';

<Image
  source={{ uri: \`\${post.imageUrl}?w=360\` }}
  placeholder={{ blurhash: post.blurhash }}
  recyclingKey={post.id}          // reset when FlashList reuses the cell
  cachePolicy="memory-disk"
  contentFit="cover"
  transition={150}
  style={{ width: 120, height: 120 }}
/>`,
      },
      set: { row: { color: 'slate', sub: '120 dp thumbnail' } },
      flows: [{ path: ['row', 'req', 'mem'], color: 'req', back: true, backColor: 'res', label: 'cached' }],
      focus: ['row', 'req', 'mem', 'disk'],
    },
  ],
  quiz: [
    {
      q: 'In what order does a typical image loader look for an image?',
      options: ['Network → disk → memory', 'Memory → disk → network', 'Disk → memory → network', 'It always downloads'],
      answer: 1,
      why: 'Fastest first: decoded bitmaps in memory, then encoded bytes on disk, then the network.',
    },
    {
      q: 'Roughly how much memory does a 4000 × 3000 photo take when decoded at full size (ARGB_8888)?',
      options: ['About 4 MB', 'About 12 MB', 'About 48 MB', 'About 480 MB'],
      answer: 2,
      why: '12 million pixels × 4 bytes ≈ 48 MB, which is why you downsample during decode.',
    },
    {
      q: 'A row scrolls off screen before its image finishes loading. What should happen?',
      options: ['Keep loading so it is cached', 'Cancel the request so resources go to visible rows', 'Crash', 'Load it at full size instead'],
      answer: 1,
      why: 'Loaders tie requests to the row lifecycle; cancelling avoids wasted bandwidth and decode time.',
    },
  ],
};

const uploader = {
  id: 'design-file-uploader',
  title: 'Design: A Reliable File Uploader',
  summary: 'Chunked, resumable uploads that survive bad networks and process death, with no duplicates.',
  minutes: 12,
  level: 'Advanced',
  goals: [
    'Chunked, resumable upload protocols',
    'WorkManager constraints, retries and persisted progress',
    'Long uploads: foreground work and user-initiated data transfer jobs',
    'Surviving process death and making completion idempotent',
  ],
  legend: [
    { color: 'req', label: 'upload' },
    { color: 'res', label: 'server reply' },
    { color: 'event', label: 'progress' },
    { color: 'bad', label: 'failure' },
  ],
  scene: {
    nodes: {
      ui: { kind: 'phone', at: [-6.5, 0], color: 'slate', label: 'Composer', sub: '2 GB video picked' },
      wm: { at: [-2.5, 0], w: 1.8, d: 1.8, color: 'violet', label: 'WorkManager', sub: 'UploadWorker' },
      db: { kind: 'cyl', at: [-2.5, 6], color: 'cyan', label: 'Upload table', sub: 'session URL + offset', hidden: true },
      notif: { at: [-6.5, 6], color: 'amber', label: 'Notification', sub: 'Uploading… 42%', hidden: true },
      server: { at: [3, 0], color: 'slate', label: 'Upload API', sub: 'resumable sessions' },
      storage: { kind: 'cyl', at: [6.5, -3.5], color: 'amber', label: 'Object storage', sub: 'chunks → final file', hidden: true },
      os: { at: [1, -5], color: 'rose', label: 'Android', sub: 'kills the process', hidden: true },
    },
    links: [['ui', 'wm'], ['wm', 'db'], ['wm', 'notif'], ['wm', 'server'], ['server', 'storage'], ['os', 'wm']],
  },
  steps: [
    {
      short: 'Requirements',
      title: 'Requirements: big files, bad networks',
      body: [
        'The user picks a 2 GB video. Upload bandwidth on mobile is often only a few Mbit/s, so at about 5 Mbit/s this takes about 55 minutes. In that time the user switches apps, walks between cell towers and Wi-Fi, and Android may kill the process.',
        'So the requirements are: resume instead of restarting after any failure, keep going when the app is closed, show progress, respect metered data if the user asks, and never create the post twice.',
      ],
      idea: 'Plan for the upload to be interrupted many times. Resume, don\'t restart; never duplicate.',
      stats: [
        { label: 'File', value: '2 GB' },
        { label: 'At 5 Mbit/s', value: 'about 55 min', tone: 'bad' },
      ],
      flows: [{ path: ['ui', 'wm', 'server'], color: 'req', label: 'upload' }],
      focus: ['ui', 'wm', 'server'],
    },
    {
      short: 'Protocol',
      title: 'A resumable, chunked protocol',
      body: [
        'Create an upload session first, then send the file in chunks (for example 8 MiB, so 256 chunks for 2 GB), each with its byte range. The server records how many bytes it has durably stored. After any failure, ask the server for its offset and continue from there.',
        'You don\'t need to invent this: tus is an open resumable-upload protocol, Google Cloud Storage has resumable uploads, and S3 has multipart uploads. Chunk size is a trade-off: small chunks lose less work per failure, large ones cost fewer requests.',
      ],
      idea: 'Session → chunks with byte ranges → ask the server for its offset after any failure.',
      code: {
        lang: 'kotlin',
        text: `interface UploadApi {
    @POST("uploads")                                    // → { uploadId, chunkSize }
    suspend fun create(@Body meta: NewUpload, @Header("Idempotency-Key") key: String): Session

    @PUT("uploads/{id}")                                // Content-Range: bytes 0-8388607/2147483648
    suspend fun putChunk(@Path("id") id: String, @Header("Content-Range") range: String,
                         @Body bytes: RequestBody): Offset

    @HEAD("uploads/{id}")                               // Upload-Offset: 25165824
    suspend fun status(@Path("id") id: String): Response<Void>

    @POST("uploads/{id}/complete")
    suspend fun complete(@Path("id") id: String, @Header("Idempotency-Key") key: String): Media
}`,
      },
      show: ['storage'],
      flows: [
        { path: ['wm', 'server', 'storage'], color: 'req', label: 'chunk 3 of 256' },
        { path: ['server', 'wm'], color: 'res', label: 'offset 24 MiB', delay: 0.55 },
      ],
      focus: ['wm', 'server', 'storage'],
    },
    {
      short: 'WorkManager',
      title: 'WorkManager runs and retries it',
      body: [
        'Enqueue the upload as unique work keyed by the upload ID, so tapping twice cannot start two. Constraints wait for a network (or an unmetered one, if the user chose "Wi-Fi only"); exponential backoff handles server errors. WorkManager persists the request, so it also survives reboots.',
        'Persist your own state too: the session ID and the last confirmed offset in a Room table. Also make sure you can still read the file later: take a persistable URI permission for the picked content:// URI, or copy the file into app storage first.',
      ],
      idea: 'Unique work + network constraint + backoff, with session ID and offset persisted in your own DB.',
      code: {
        lang: 'kotlin',
        text: `val request = OneTimeWorkRequestBuilder<UploadWorker>()
    .setInputData(workDataOf("uploadId" to upload.id))
    .setConstraints(Constraints(requiredNetworkType =
        if (wifiOnly) NetworkType.UNMETERED else NetworkType.CONNECTED))
    .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.SECONDS)
    .build()
WorkManager.getInstance(ctx)
    .enqueueUniqueWork("upload-\${upload.id}", ExistingWorkPolicy.KEEP, request)`,
      },
      show: ['db'],
      flows: [
        { path: ['ui', 'wm'], color: 'req', label: 'enqueue' },
        { path: ['wm', 'db'], color: 'event', label: 'save offset', delay: 0.4 },
      ],
      focus: ['wm', 'db'],
    },
    {
      short: 'Long work',
      title: 'Long uploads need to be visible',
      body: [
        'Ordinary background work can be stopped after about 10 minutes, so a long upload must tell the system it is user-visible work. From a Worker, call setForeground with a progress notification and the dataSync foreground service type (declared on WorkManager\'s SystemForegroundService in your manifest). Android 15 limits dataSync foreground services to about 6 hours per day.',
        'On Android 14+, Google recommends user-initiated data transfer jobs for uploads the user started: JobInfo.Builder.setUserInitiated(true), the RUN_USER_INITIATED_JOBS permission, and a notification. They must be scheduled while the app is visible, but can then run for a long time when conditions allow.',
      ],
      idea: 'Long user-started uploads run as foreground work (dataSync) or a user-initiated data transfer job, with a notification.',
      code: {
        lang: 'kotlin',
        text: `override suspend fun doWork(): Result {
    setForeground(ForegroundInfo(NOTIF_ID, progressNotification(0),
        ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC))
    // … upload chunks, calling setProgress() and updating the notification
}`,
      },
      show: ['notif'],
      flows: [
        { path: ['wm', 'server'], color: 'req', label: 'chunks' },
        { path: ['wm', 'notif'], color: 'event', label: '42%', delay: 0.3 },
      ],
      focus: ['wm', 'notif'],
    },
    {
      short: 'Process death',
      title: 'Surviving process death',
      body: [
        'Halfway through, the user opens a game and Android kills your process. Nothing is lost: WorkManager reschedules the job, and the new attempt reads the session ID from Room.',
        'Before sending anything, it asks the server for its offset rather than trusting the local one. The last chunk may have reached the server without the response reaching you, or the local write may not have happened. The server\'s offset is the truth, and the upload continues from there.',
      ],
      idea: 'On every (re)start, ask the server where it got to. Local progress is only a hint.',
      code: {
        lang: 'kotlin',
        text: `var offset = api.status(session.id).headers()["Upload-Offset"]!!.toLong()  // server is truth
while (offset < file.length) {
    val chunk = file.readChunk(offset, CHUNK_SIZE)
    offset = try { api.putChunk(session.id, rangeOf(offset, chunk, file), chunk).bytes }
             catch (e: IOException) { return Result.retry() }   // backoff, then resume
    dao.saveOffset(session.id, offset)
    setProgress(workDataOf("done" to offset, "total" to file.length))
}`,
      },
      show: ['os'],
      set: { wm: { sub: 'rescheduled, resuming' } },
      flows: [
        { path: ['os', 'wm'], color: 'bad', label: 'process killed' },
        { path: ['wm', 'server'], color: 'req', label: 'HEAD → offset?', back: true, delay: 0.45 },
        { path: ['wm', 'db'], color: 'event', label: 'read session', delay: 0.2 },
      ],
      focus: ['os', 'wm', 'db'],
    },
    {
      short: 'Idempotency',
      title: 'Idempotency: no double posts',
      body: [
        'The final "complete and create the post" call is the dangerous one: if its response is lost, the worker retries, and a naive server creates two posts. Send an idempotency key (the client\'s upload ID). The server stores the key with the result and, on a repeat, returns the first result instead of acting again.',
        'Same for session creation. Clean up too: expire abandoned sessions and their chunks on the server, and delete local rows and copied files after success. In React Native, a native module or Expo\'s background task APIs hand this work to the same Android schedulers; plain JS timers do not survive the app being closed.',
      ],
      idea: 'Every non-repeatable call carries an idempotency key, so retries return the same result.',
      stats: [
        { label: 'First call', value: '201 Created' },
        { label: 'Retry, same key', value: 'same post, no duplicate' },
      ],
      hide: ['os'],
      set: { wm: { sub: 'UploadWorker' }, notif: { sub: 'Upload complete' } },
      flows: [
        { path: ['wm', 'server', 'storage'], color: 'req', label: 'complete, key=u-81f' },
        { path: ['wm', 'server'], color: 'req', label: 'retry, same key', back: true, delay: 0.5 },
      ],
      focus: ['wm', 'server'],
    },
  ],
  quiz: [
    {
      q: 'A worker restarts after process death. Where should it get the upload offset from?',
      options: ['Start again from byte 0', 'From the server, which knows what it durably stored', 'From the notification', 'From SharedPreferences only'],
      answer: 1,
      why: 'The last chunk or the local write may not have completed; the server\'s offset is authoritative.',
    },
    {
      q: 'Why send an idempotency key with the "complete" call?',
      options: ['To authenticate the user', 'So a retried call returns the first result instead of creating a second post', 'To compress the request', 'WorkManager requires it'],
      answer: 1,
      why: 'Lost responses cause retries; the server uses the key to recognise and dedupe them.',
    },
    {
      q: 'A user-started 2 GB upload on Android 14+. Which is a recommended way to run it?',
      options: ['A plain coroutine in the ViewModel', 'A user-initiated data transfer job, or foreground work with type dataSync', 'An exact alarm', 'A BroadcastReceiver'],
      answer: 1,
      why: 'Long user-visible transfers need a notification and an API the system lets run that long.',
    },
  ],
};

export default {
  id: 'system-design',
  title: 'Mobile System Design',
  color: 'rose',
  lessons: [approach, realtime, newsFeed, chat, imageLoading, uploader],
};
