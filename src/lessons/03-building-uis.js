// Chapter 3 — Building UIs in React Native.

// Flexbox lesson helpers: the container is a 6×6 plate on the grid (0..6),
// children sit on top of it (z = 0.14). Positions are grid coordinates.
const ON = 0.14;
const child = (color, label) => ({ pos: [3, 3], z: ON, w: 1.2, d: 1.2, h: 0.5, color, label });

const flexbox = {
  id: 'flexbox',
  title: 'Flexbox Layout',
  summary: 'Move boxes around with flexDirection, justifyContent, alignItems and flex.',
  minutes: 8,
  level: 'Beginner',
  goals: [
    'React Native\'s defaults (column, stretch)',
    'Main axis vs cross axis',
    'justifyContent vs alignItems',
    'flex: 1 to fill the remaining space',
  ],
  scene: {
    nodes: {
      box: { kind: 'plate', pos: [3, 3], w: 6.2, d: 6.2, color: 'slate', label: 'container', sub: 'flexDirection: column' },
      a: { ...child('green', 'A'), pos: [3, 0.8], w: 5.6 },
      b: { ...child('cyan', 'B'), pos: [3, 2.2], w: 5.6 },
      c: { ...child('violet', 'C'), pos: [3, 3.6], w: 5.6 },
    },
  },
  steps: [
    {
      short: 'Defaults',
      title: 'Column and stretch by default',
      body: [
        'Every <View> is a flex container. Unlike CSS on the web, React Native defaults to flexDirection: "column", so children stack along the main axis, here running down-left.',
        'alignItems defaults to "stretch", so each child fills the cross axis: the full width.',
      ],
      idea: 'Main axis = flexDirection. Cross axis = the other one. RN defaults: column + stretch.',
      code: {
        lang: 'jsx',
        text: `<View style={{ flex: 1 }}>
  <View style={{ height: 40 }} />  {/* A */}
  <View style={{ height: 40 }} />  {/* B */}
  <View style={{ height: 40 }} />  {/* C */}
</View>`,
      },
    },
    {
      short: 'alignItems',
      title: 'alignItems: the cross axis',
      body: [
        'alignItems controls children along the cross axis. "flex-start" stops the stretching: each child keeps its own width and sits at the start.',
        'Other values: "center", "flex-end", "stretch", "baseline".',
      ],
      idea: 'alignItems → cross axis (across the flow).',
      code: { lang: 'jsx', text: `<View style={{ alignItems: 'flex-start' }}>` },
      set: {
        box: { sub: 'alignItems: flex-start' },
        a: { pos: [0.8, 0.8], w: 1.2 }, b: { pos: [0.8, 2.2], w: 1.2 }, c: { pos: [0.8, 3.6], w: 1.2 },
      },
      focus: ['a', 'b', 'c'],
    },
    {
      short: 'center',
      title: 'justifyContent: the main axis',
      body: [
        'justifyContent controls children along the main axis. "center" groups them in the middle of the column.',
      ],
      idea: 'justifyContent → main axis (along the flow).',
      code: { lang: 'jsx', text: `<View style={{ justifyContent: 'center', alignItems: 'flex-start' }}>` },
      set: { box: { sub: 'justifyContent: center' }, a: { pos: [0.8, 1.6] }, b: { pos: [0.8, 3.0] }, c: { pos: [0.8, 4.4] } },
      focus: ['a', 'b', 'c'],
    },
    {
      short: 'space-between',
      title: 'Spreading items out',
      body: [
        '"space-between" puts the first child at the start, the last at the end, and spreads the free space between them.',
        'Use "space-around" or "space-evenly" for space at the edges too, or the gap property for fixed spacing.',
      ],
      idea: 'space-between: edges touch, free space in between.',
      code: { lang: 'jsx', text: `<View style={{ justifyContent: 'space-between' }}>` },
      set: { box: { sub: 'justifyContent: space-between' }, a: { pos: [0.8, 0.8] }, b: { pos: [0.8, 3.0] }, c: { pos: [0.8, 5.2] } },
      focus: ['a', 'c'],
    },
    {
      short: 'row',
      title: 'flexDirection: row',
      body: [
        'Switch to "row" and the axes swap: the main axis now runs right-down, so justifyContent works horizontally and alignItems vertically.',
        'Toolbars, chips and avatar-plus-name lines are usually rows.',
      ],
      idea: 'Changing flexDirection swaps which axis justifyContent and alignItems control.',
      code: { lang: 'jsx', text: `<View style={{ flexDirection: 'row', gap: 8 }}>` },
      set: { box: { sub: 'flexDirection: row' }, a: { pos: [0.8, 0.8] }, b: { pos: [2.2, 0.8] }, c: { pos: [3.6, 0.8] } },
      focus: ['a', 'b', 'c'],
    },
    {
      short: 'flex: 1',
      title: 'flex: 1 fills the rest',
      body: [
        'Give one child flex: 1 and it grows to take all the remaining space on the main axis. Two children with flex: 1 share it equally; flex: 2 takes twice as much.',
        'Here alignItems: "center" also centres all three on the cross axis.',
      ],
      idea: 'flex: 1 = "take whatever space is left". It\'s the most-used layout style in RN.',
      code: {
        lang: 'jsx',
        text: `<View style={{ flexDirection: 'row', alignItems: 'center' }}>
  <Avatar />                      {/* A */}
  <Text style={{ flex: 1 }} />    {/* B grows */}
  <Button />                      {/* C */}
</View>`,
      },
      set: {
        box: { sub: 'row · alignItems: center' },
        a: { pos: [0.8, 3] }, b: { pos: [3, 3], w: 2.8 }, c: { pos: [5.2, 3] },
      },
      focus: ['b'],
    },
  ],
  quiz: [
    {
      q: 'What is the default flexDirection in React Native?',
      options: ['row', 'column', 'row-reverse', 'none'],
      answer: 1,
      why: 'Unlike CSS on the web (row), React Native defaults to column.',
    },
    {
      q: 'In a row, which property centres children vertically?',
      options: ['justifyContent: "center"', 'alignItems: "center"', 'textAlign: "center"', 'flex: 1'],
      answer: 1,
      why: 'In a row the cross axis is vertical, and alignItems controls the cross axis.',
    },
    {
      q: 'Two siblings have flex: 1 and flex: 3. How is free space split?',
      options: ['50 / 50', '25 / 75', '33 / 66', 'The first gets it all'],
      answer: 1,
      why: 'Space is shared in proportion: 1 part and 3 parts out of 4.',
    },
  ],
};

const state = {
  id: 'state-rerender',
  title: 'State and Re-renders',
  summary: 'What happens when you call setState, and how to stop unnecessary work.',
  minutes: 8,
  level: 'Beginner',
  goals: [
    'Why setState doesn\'t change the variable immediately',
    'Components re-run as functions',
    'Children re-render by default',
    'React.memo and useCallback',
  ],
  legend: [
    { color: 'event', label: 'event' },
    { color: 'req', label: 're-render' },
    { color: 'res', label: 'screen update' },
  ],
  scene: {
    nodes: {
      btn: { at: [-7, 0], w: 1.4, d: 1.4, h: 0.45, color: 'amber', label: '<Button>', sub: 'onPress' },
      state: { kind: 'cyl', at: [-3, -3.5], color: 'violet', label: 'useState', sub: 'count = 0' },
      comp: { at: [1, 0], w: 1.9, d: 1.9, color: 'cyan', label: 'Counter()', sub: 'the function runs again' },
      label: { at: [5.5, -3.5], color: 'green', label: '<Label>', sub: 'shows the count' },
      chart: { at: [5.5, 3.5], color: 'green', label: '<HeavyChart>', sub: 'slow to render' },
      screen: { kind: 'phone', at: [-3, 4], color: 'slate', label: 'Screen' },
    },
    links: [['btn', 'state'], ['state', 'comp'], ['comp', 'label'], ['comp', 'chart'], ['comp', 'screen']],
  },
  steps: [
    {
      short: 'setState',
      title: 'Pressing the button',
      body: [
        'onPress calls setCount(count + 1). This does not change `count` right away. It asks React to schedule a re-render with the new value.',
        'Reading `count` on the next line still gives the old value. That surprises everybody once.',
      ],
      idea: 'setState schedules a render; it doesn\'t mutate the variable.',
      code: {
        lang: 'jsx',
        text: `const [count, setCount] = useState(0);

const onPress = () => {
  setCount(count + 1);
  console.log(count); // still 0 here!
};`,
      },
      set: { state: { sub: 'count = 1 (scheduled)' } },
      flows: [{ path: ['btn', 'state'], color: 'event', label: 'setCount' }],
      focus: ['btn', 'state'],
    },
    {
      short: 'Re-run',
      title: 'The component runs again',
      body: [
        'React calls the Counter function again from the top. useState now returns 1. Local variables and inline functions are created fresh on every render.',
      ],
      idea: 'A render is just React calling your function again with the latest state.',
      set: { state: { sub: 'count = 1' } },
      flows: [{ path: ['state', 'comp'], color: 'req', label: 'render' }],
      focus: ['comp'],
    },
    {
      short: 'Children',
      title: 'Children render too',
      body: [
        'By default, when a component renders, all of its children render too, even ones whose props didn\'t change, like <HeavyChart>.',
        'Usually that\'s fine and fast. It only matters when a child is expensive or the parent renders very often.',
      ],
      idea: 'Parent renders → every child renders, unless you opt out.',
      stats: [{ label: 'HeavyChart render', value: '45 ms', tone: 'bad' }],
      flows: [
        { path: ['comp', 'label'], color: 'req' },
        { path: ['comp', 'chart'], color: 'req' },
      ],
      focus: ['label', 'chart'],
    },
    {
      short: 'memo',
      title: 'Skipping work with React.memo',
      body: [
        'Wrap a component in React.memo and React skips rendering it when its props are the same as last time.',
        'Functions are new objects on every render, so pass callbacks through useCallback, or memo sees "new" props every time. Measure first: memo has its own cost.',
      ],
      idea: 'React.memo skips a child whose props didn\'t change. useCallback keeps function props stable.',
      code: {
        lang: 'jsx',
        text: `const HeavyChart = React.memo(function HeavyChart({ data, onSelect }) {
  /* … */
});

const onSelect = useCallback((p) => setPoint(p), []);
<HeavyChart data={data} onSelect={onSelect} />`,
      },
      stats: [{ label: 'HeavyChart render', value: 'skipped' }],
      set: { chart: { color: 'slate', sub: 'React.memo: skipped' } },
      flows: [{ path: ['comp', 'label'], color: 'req' }],
      focus: ['chart'],
    },
    {
      short: 'Commit',
      title: 'Only real changes reach the screen',
      body: [
        'After rendering, React compares the results and sends only the actual difference (the new number in <Label>) to the native side.',
        'Several setState calls in the same event are batched into one render.',
      ],
      idea: 'Many renders can lead to one tiny native update. Renders aren\'t paints.',
      flows: [{ path: ['comp', 'screen'], color: 'res', label: 'text: "1"' }],
      focus: ['screen'],
    },
  ],
  quiz: [
    {
      q: 'After setCount(count + 1), what does console.log(count) print on the next line?',
      options: ['The new value', 'The old value', 'undefined', 'It throws'],
      answer: 1,
      why: 'State updates apply on the next render; this render keeps its snapshot.',
    },
    {
      q: 'A parent re-renders. Does an unmemoised child with identical props re-render?',
      options: ['No, never', 'Yes, by default', 'Only on Android', 'Only if it uses state'],
      answer: 1,
      why: 'Children render with their parent unless wrapped in React.memo (or similar).',
    },
    {
      q: 'Why pair React.memo with useCallback for function props?',
      options: ['To make functions faster', 'Inline functions are new each render, which breaks memo\'s props comparison', 'It is required by Hermes', 'To avoid memory leaks'],
      answer: 1,
      why: 'memo compares props by reference; a new function every render always looks changed.',
    },
  ],
};

const rowAt = (r, label) => ({ at: [3, r], w: 1.9, d: 0.8, h: 0.3, color: 'green', label, labelSide: 'right' });

const lists = {
  id: 'flatlist',
  title: 'Long Lists with FlatList',
  summary: 'Why ScrollView struggles with 10,000 items and how virtualisation fixes it.',
  minutes: 8,
  level: 'Intermediate',
  goals: [
    'Why rendering everything is slow',
    'How FlatList keeps a window of rows',
    'Recycling with FlashList',
    'keyExtractor and getItemLayout',
  ],
  legend: [
    { color: 'req', label: 'mount row' },
    { color: 'bad', label: 'unmount row' },
  ],
  scene: {
    nodes: {
      data: { kind: 'cyl', at: [-6.5, 0], color: 'cyan', label: 'Data', sub: '10,000 items' },
      list: { at: [-2, 0], w: 1.8, d: 1.8, color: 'rose', label: 'ScrollView', sub: 'renders everything' },
      r1: rowAt(-4.8, 'Item 1'),
      r2: rowAt(-2.4, 'Item 2'),
      r3: rowAt(0, 'Item 3'),
      r4: rowAt(2.4, 'Item 4'),
      r5: rowAt(4.8, '… 9,996 more'),
    },
    links: [['data', 'list'], ['list', 'r1'], ['list', 'r2'], ['list', 'r3'], ['list', 'r4'], ['list', 'r5']],
  },
  steps: [
    {
      short: 'ScrollView',
      title: 'The naive way: ScrollView',
      body: [
        'Mapping 10,000 items inside a <ScrollView> creates 10,000 components and their native views up front, even though only about 8 fit on screen.',
        'Startup takes seconds, memory balloons, and low-end phones may crash.',
      ],
      idea: 'ScrollView renders all its children. Fine for 20 items, terrible for 10,000.',
      code: {
        lang: 'jsx',
        text: `<ScrollView>
  {products.map((p) => <ProductRow key={p.id} product={p} />)}
</ScrollView>`,
      },
      stats: [{ label: 'Rows mounted', value: '10,000', tone: 'bad' }],
      flows: [{ path: ['data', 'list', 'r5'], color: 'req' }, { path: ['data', 'list', 'r3'], color: 'req', delay: 0.2 }],
      focus: ['list'],
    },
    {
      short: 'FlatList',
      title: 'FlatList renders a window',
      body: [
        'FlatList only renders the rows near the visible area. windowSize (21 by default) counts viewport-heights of rows to keep mounted around the screen; initialNumToRender decides the first batch.',
        'Rows far off-screen are replaced by empty space of the right height, so the scrollbar stays accurate.',
      ],
      idea: 'Virtualisation: only render what is on, or near, the screen.',
      code: {
        lang: 'jsx',
        text: `<FlatList
  data={products}
  renderItem={({ item }) => <ProductRow product={item} />}
  keyExtractor={(item) => item.id}
/>`,
      },
      stats: [{ label: 'Rows mounted', value: '~ a few dozen' }],
      set: { list: { color: 'violet', label: 'FlatList', sub: 'virtualised window' }, r5: { label: 'Item 5' } },
      flows: [{ path: ['data', 'list', 'r1'], color: 'req' }, { path: ['data', 'list', 'r4'], color: 'req', delay: 0.25 }],
      focus: ['list'],
    },
    {
      short: 'Scroll',
      title: 'Scrolling moves the window',
      body: [
        'As you scroll down, rows leaving the window are unmounted and new ones are mounted ahead. If you scroll faster than JS can render, you briefly see blank areas.',
      ],
      idea: 'Scrolling = unmount behind, mount ahead. Fast flings can show blank space.',
      set: {
        r1: { label: 'Item 41' }, r2: { label: 'Item 42' }, r3: { label: 'Item 43' }, r4: { label: 'Item 44' }, r5: { label: 'Item 45' },
      },
      flows: [
        { path: ['r1', 'list'], color: 'bad', label: 'unmount' },
        { path: ['list', 'r5'], color: 'req', delay: 0.4, label: 'mount' },
      ],
      focus: ['r1', 'r5'],
    },
    {
      short: 'Recycle',
      title: 'Recycling with FlashList',
      body: [
        'Unmounting and mounting creates and destroys views. FlashList (from Shopify) recycles instead: a row that scrolls off is reused for the next item, keeping its views and just getting new props. Native Android RecyclerView works the same way.',
      ],
      idea: 'Recycling reuses row views instead of creating new ones: less work, fewer blank cells.',
      set: {
        list: { label: 'FlashList', sub: 'recycles rows' },
        r1: { label: 'Item 46', sub: 'reused' },
      },
      flows: [{ path: ['r1', 'list', 'r5'], color: 'req', label: 'recycle' }],
      focus: ['r1'],
    },
    {
      short: 'Tips',
      title: 'Making lists fast',
      body: [
        'Give every row a stable key. If rows have a fixed height, provide getItemLayout so the list can jump without measuring. Keep renderItem cheap and wrap row components in React.memo.',
        'Use resized thumbnails, not full-size photos.',
      ],
      idea: 'Stable keys, fixed heights when possible, cheap memoised rows, small images.',
      code: {
        lang: 'jsx',
        text: `const ROW = 72;
<FlatList
  data={products}
  keyExtractor={(p) => p.id}
  renderItem={renderRow}            // defined outside or with useCallback
  getItemLayout={(_, i) => ({ length: ROW, offset: ROW * i, index: i })}
/>`,
      },
      set: { r1: { sub: undefined } },
    },
  ],
  quiz: [
    {
      q: 'Why is a ScrollView with 10,000 children slow?',
      options: ['ScrollView is deprecated', 'It mounts every child up front', 'It uses the network', 'It runs on the JS thread only'],
      answer: 1,
      why: 'All 10,000 components and native views are created at once.',
    },
    {
      q: 'What does getItemLayout help with?',
      options: ['Styling rows', 'Skipping measurement when rows have a known fixed size', 'Fetching data', 'Animations'],
      answer: 1,
      why: 'With known sizes the list can compute offsets and scroll anywhere instantly.',
    },
    {
      q: 'What does FlashList do differently from FlatList?',
      options: ['Renders everything', 'Recycles row views instead of unmounting them', 'Uses a WebView', 'Only works on iOS'],
      answer: 1,
      why: 'Like RecyclerView, it reuses row views for new items.',
    },
  ],
};

export default {
  id: 'ui',
  title: 'Building UIs',
  color: 'violet',
  lessons: [flexbox, state, lists],
};
