// App entry: the page shell, a hash router and keyboard shortcuts.
//
// Routes:
//   #<lessonId>-<step>   e.g. #app-launch-3 (step is 1-based in the URL)
//   #<lessonId>-quiz
//   #cheatsheet
// Plain #names (letters, digits, hyphens) keep links working in hosts that
// only pass simple hashes through.

import './style.css';
import { lessons, lessonById } from './lessons/index.js';
import { createLessonView } from './ui/lesson-view.js';
import { renderSidebar } from './ui/sidebar.js';
import { renderCheatsheet } from './ui/cheatsheet.js';
import { icon, stepHref, $ } from './ui/dom.js';
import { load, save } from './ui/store.js';

const app = document.getElementById('app');
app.innerHTML = `
  <header class="topbar">
    <button class="icon-btn menu-btn" aria-label="Open course outline">${icon('menu', 20)}</button>
    <a class="brand" href="${stepHref(lessons[0].id, 0)}">
      <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
        <path d="M16 4l11 6-11 6-11-6z" fill="var(--green-t)" stroke="var(--ink)" stroke-width="1.6" stroke-linejoin="round"/>
        <path d="M5 10v8l11 6v-8z" fill="var(--green-l)" stroke="var(--ink)" stroke-width="1.6" stroke-linejoin="round"/>
        <path d="M27 10v8l-11 6v-8z" fill="var(--green-r)" stroke="var(--ink)" stroke-width="1.6" stroke-linejoin="round"/>
        <circle cx="16" cy="10" r="2.4" fill="var(--cyan-t)" stroke="var(--ink)" stroke-width="1.4"/>
      </svg>
      <span>Under the Hood <em>Android &amp; React Native</em></span>
    </a>
    <nav class="tabs">
      <a href="#learn" data-view="learn">${icon('book', 16)} Learn</a>
      <a href="#cheatsheet" data-view="cheatsheet">${icon('sheet', 16)} Cheatsheet</a>
    </nav>
    <button class="icon-btn theme-btn" aria-label="Toggle dark mode"></button>
  </header>
  <div class="layout">
    <aside class="sidebar card" id="sidebar"></aside>
    <main id="main"></main>
  </div>
  <div class="scrim"></div>`;

const main = $('#main');
const sidebar = $('#sidebar');
let view = null; // the current lesson view, kept while you move between its steps

// ---------------------------------------------------------------------------
// Routing

function parseRoute() {
  const hash = location.hash.slice(1);
  if (hash === 'cheatsheet') return { name: 'cheatsheet' };
  const [, id, step] = /^(.+)-(\d+|quiz)$/.exec(hash) || [];
  const lesson = lessonById[id] || lessonById[load('last', null)?.id] || lessons[0];
  let s = step === 'quiz' && lesson.quiz?.length ? 'quiz' : Math.max(0, (parseInt(step, 10) || 1) - 1);
  if (s !== 'quiz') s = Math.min(s, lesson.steps.length - 1);
  return { name: 'learn', lesson, step: s };
}

export function navigate(lessonId, step) {
  location.hash = stepHref(lessonId, step);
}

function render() {
  const route = parseRoute();
  document.body.classList.remove('nav-open');
  app.querySelectorAll('.tabs a').forEach((a) => a.classList.toggle('is-active', a.dataset.view === route.name));

  if (route.name === 'cheatsheet') {
    view?.destroy();
    view = null;
    renderCheatsheet(main);
    renderSidebar(sidebar, null);
    document.title = 'Cheatsheet · Under the Hood';
    window.scrollTo(0, 0);
    return;
  }

  const { lesson, step } = route;
  if (!view || view.lessonId !== lesson.id) {
    view?.destroy();
    view = createLessonView(main, lesson, { onNavigate: navigate });
    window.scrollTo(0, 0);
  }
  view.show(step);
  renderSidebar(sidebar, lesson.id);
  save('last', { id: lesson.id });
  document.title = `${lesson.title} · Under the Hood`;

  // keep the canonical URL in the address bar (e.g. "#learn" → the current step)
  const canonical = stepHref(lesson.id, step);
  if (location.hash !== canonical) history.replaceState(null, '', canonical);
}

window.addEventListener('hashchange', render);
document.addEventListener('progress-changed', () => renderSidebar(sidebar, view?.lessonId ?? null));

// ---------------------------------------------------------------------------
// Keyboard: ← → steps, R replay, Space pause

document.addEventListener('keydown', (e) => {
  if (!view || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.target.closest('input, textarea, select')) return;
  const route = parseRoute();
  if (route.name !== 'learn') return;
  const { lesson, step } = route;
  const last = lesson.steps.length - 1;

  if (e.key === 'ArrowRight') {
    if (step === 'quiz') return;
    if (step < last) navigate(lesson.id, step + 1);
    else if (lesson.quiz?.length) navigate(lesson.id, 'quiz');
  } else if (e.key === 'ArrowLeft') {
    if (step === 'quiz') navigate(lesson.id, last);
    else if (step > 0) navigate(lesson.id, step - 1);
  } else if (e.key === 'r' || e.key === 'R') {
    view.replay();
  } else if (e.key === ' ' && !e.target.closest('button, a, summary')) {
    e.preventDefault();
    view.togglePause();
  } else {
    return;
  }
});

// ---------------------------------------------------------------------------
// Theme (the inline script in index.html applies it before first paint)

const themeBtn = $('.theme-btn');
function paintThemeButton() {
  const dark = document.documentElement.dataset.theme === 'dark';
  themeBtn.innerHTML = icon(dark ? 'sun' : 'moon', 18);
}
themeBtn.addEventListener('click', () => {
  const dark = document.documentElement.dataset.theme !== 'dark';
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  save('theme', dark ? 'dark' : 'light');
  paintThemeButton();
});
paintThemeButton();

// Mobile: the outline slides in as a drawer
$('.menu-btn').addEventListener('click', () => document.body.classList.toggle('nav-open'));
$('.scrim').addEventListener('click', () => document.body.classList.remove('nav-open'));

render();
