// A deliberately tiny syntax highlighter (Kotlin, JS/JSX, TS, XML, YAML, bash).
// One regex finds comments, strings, keywords, numbers and JSX tags; every
// piece is escaped before it is wrapped, so lesson code can't inject HTML.

import { esc } from './dom.js';

const KEYWORDS = [
  // Kotlin
  'class', 'fun', 'val', 'var', 'override', 'super', 'private', 'object', 'return', 'if', 'else', 'when', 'by',
  // JS / TS
  'const', 'let', 'function', 'import', 'export', 'default', 'from', 'await', 'async', 'new', 'interface', 'extends', 'true', 'false', 'null', 'undefined',
  // shell
  'cd',
];

const HASH_COMMENTS = new Set(['bash', 'yaml', 'toml', 'properties']);

const TOKEN = new RegExp(
  [
    String.raw`(\/\/[^\n]*|#[^\n]*|\{\/\*[\s\S]*?\*\/\}|<!--[\s\S]*?-->)`, // 1 comments (// … , # … , {/* … */}, <!-- … -->)
    String.raw`("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|\x60(?:[^\x60\\]|\\.)*\x60)`, // 2 strings
    String.raw`(<\/?[A-Z][\w.]*|<\/?[a-z][\w.]*(?=[\s>/]))`, // 3 JSX tags
    String.raw`\b(${KEYWORDS.join('|')})\b`, // 4 keywords
    String.raw`\b(\d[\d_.]*)\b`, // 5 numbers
  ].join('|'),
  'g',
);

export function highlight(code, lang) {
  let out = '';
  let last = 0;
  for (const m of code.matchAll(TOKEN)) {
    // '#' only starts a comment in shell-like and config languages
    if (m[1] && m[1].startsWith('#') && !HASH_COMMENTS.has(lang)) continue;
    out += esc(code.slice(last, m.index));
    const cls = m[1] ? 'c' : m[2] ? 's' : m[3] ? 'tag' : m[4] ? 'k' : 'n';
    out += `<span class="tok-${cls}">${esc(m[0])}</span>`;
    last = m.index + m[0].length;
  }
  return out + esc(code.slice(last));
}
