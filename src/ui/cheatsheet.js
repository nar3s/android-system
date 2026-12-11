// The cheatsheet is generated from the lessons themselves: every step's
// "key idea" plus the first code sample. No separate content to maintain.

import { chapters } from '../lessons/index.js';
import { esc, richText, stepHref } from './dom.js';
import { highlight } from './highlight.js';

export function renderCheatsheet(root) {
  root.innerHTML = `
    <section class="cheatsheet">
      <header class="card sheet-head">
        <h1>Cheatsheet</h1>
        <p class="summary">Every key idea from the course on one page. Click a lesson title to jump back into it.</p>
      </header>
      ${chapters.map((ch, ci) => `
        <h2 class="sheet-chapter"><i class="folder c-${ch.color}"></i>${String(ci + 1).padStart(2, '0')}. ${esc(ch.title)}</h2>
        <div class="sheet-grid">
          ${ch.lessons.map((l) => {
            const ideas = l.steps.filter((s) => s.idea).map((s) => `<li>${richText(s.idea)}</li>`).join('');
            const sample = l.steps.find((s) => s.code && s.code.text.includes('\n'))?.code;
            return `
              <article class="card sheet-card">
                <h3><a href="${stepHref(l.id, 0)}">${esc(l.title)}</a></h3>
                <ul>${ideas}</ul>
                ${sample ? `<pre class="code"><code>${highlight(sample.text, sample.lang)}</code></pre>` : ''}
              </article>`;
          }).join('')}
        </div>`).join('')}
    </section>`;
}
