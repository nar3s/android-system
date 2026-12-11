// The lesson screen: diagram in the middle, step card on the right.
//
// createLessonView(root, lesson, { onNavigate }) builds the screen once.
// show(step) switches steps without rebuilding, so the diagram can glide
// between states instead of redrawing from scratch.

import { createStage } from '../engine/stage.js';
import { esc, richText, icon, stepHref, $ } from './dom.js';
import { highlight } from './highlight.js';
import { renderQuiz } from './quiz.js';
import { markSeen } from './store.js';
import { lessons } from '../lessons/index.js';

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function createLessonView(root, lesson, { onNavigate }) {
  const total = lesson.steps.length;
  const position = lessons.findIndex((l) => l.id === lesson.id);
  const chapterLessons = lesson.chapter.lessons;
  const indexInChapter = chapterLessons.findIndex((l) => l.id === lesson.id);

  root.innerHTML = `
    <section class="lesson">
      <div class="card main-card">
        <header class="lesson-head">
          <div class="crumb">${String(lesson.chapterNumber).padStart(2, '0')}. ${esc(lesson.chapter.title)}
            <span>/</span> Lesson ${indexInChapter + 1} of ${chapterLessons.length}</div>
          <div class="title-row">
            <h1>${esc(lesson.title)}</h1>
            <div class="chips">
              <span class="chip chip-amber">${icon('clock', 14)} ${lesson.minutes} min</span>
              <span class="chip chip-green">${esc(lesson.level)}</span>
              <span class="chip chip-violet">${icon('layers', 14)} ${total} steps</span>
            </div>
          </div>
          <p class="summary">${esc(lesson.summary)}</p>
        </header>

        <div class="stage-wrap">
          <div class="stats" aria-live="polite"></div>
          <div class="stage-controls">
            <button class="btn btn-small" data-act="replay" title="Replay (R)">${icon('replay', 15)} Replay</button>
            <button class="btn btn-small" data-act="pause" title="Pause (Space)">${icon('pause', 15)} Pause</button>
          </div>
          <svg class="stage" role="img" aria-label="Animated diagram for ${esc(lesson.title)}"></svg>
          <div class="legend">${(lesson.legend || [])
            .map((l) => `<span><i class="swatch p-${l.color}"></i>${esc(l.label)}</span>`)
            .join('')}</div>
        </div>

        <nav class="stepbar" aria-label="Steps">
          <div class="stepbar-head"><b>In this lesson</b><span class="stepbar-count"></span></div>
          <ol>
            ${lesson.steps.map((s, i) => `
              <li><a href="${stepHref(lesson.id, i)}" data-step="${i}">
                <span class="dot">${i + 1}</span><span class="dot-label">${esc(s.short || s.title)}</span>
              </a></li>`).join('')}
            ${lesson.quiz?.length ? `
              <li><a href="${stepHref(lesson.id, 'quiz')}" data-step="quiz">
                <span class="dot">${icon('quiz', 14)}</span><span class="dot-label">Quiz</span>
              </a></li>` : ''}
          </ol>
        </nav>
      </div>

      <aside class="side">
        <div class="card step-card"></div>
        <div class="card goals">
          <h3>You'll learn</h3>
          <ul>${lesson.goals.map((g) => `<li>${icon('check', 14)}<span>${esc(g)}</span></li>`).join('')}</ul>
        </div>
      </aside>
    </section>`;

  const svg = $('.stage', root);
  const stage = createStage(svg, lesson, { reducedMotion });
  const card = $('.step-card', root);
  const stats = $('.stats', root);
  const pauseBtn = $('[data-act="pause"]', root);

  function setPausedUI(paused) {
    stage.setPaused(paused);
    pauseBtn.innerHTML = paused ? `${icon('play', 15)} Play` : `${icon('pause', 15)} Pause`;
  }

  $('[data-act="replay"]', root).addEventListener('click', () => { stage.replay(); setPausedUI(false); });
  pauseBtn.addEventListener('click', () => setPausedUI(!stage.paused));

  const next = lessons[position + 1];

  function show(step) {
    const isQuiz = step === 'quiz';
    const index = isQuiz ? total - 1 : step;
    stage.setStep(index);
    setPausedUI(false);
    if (!isQuiz) markSeen(lesson.id, index);

    stats.innerHTML = (isQuiz ? [] : lesson.steps[index].stats || [])
      .map((s) => `<div class="stat ${s.tone === 'bad' ? 'is-bad' : ''}"><small>${esc(s.label)}</small><b>${esc(s.value)}</b></div>`)
      .join('');

    root.querySelectorAll('.stepbar a').forEach((a) => {
      const s = a.dataset.step === 'quiz' ? 'quiz' : Number(a.dataset.step);
      a.classList.toggle('is-current', s === step);
      a.classList.toggle('is-past', !isQuiz && typeof s === 'number' && s < step || isQuiz && s !== 'quiz');
      if (s === step) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current');
    });
    $('.stepbar-count', root).textContent = isQuiz ? 'Quiz' : `Step ${index + 1} of ${total}`;

    if (isQuiz) {
      renderQuiz(card, lesson, { next, onNavigate, onBack: () => onNavigate(lesson.id, total - 1) });
      return;
    }

    const s = lesson.steps[index];
    const last = index === total - 1;
    const nextLabel = !last
      ? `Next: ${esc(lesson.steps[index + 1].short || 'next')}`
      : lesson.quiz?.length ? 'Take the quiz' : next ? `Next lesson` : 'Finish';

    card.innerHTML = `
      <div class="step-top">
        <span class="step-num">Step ${index + 1} / ${total}</span>
      </div>
      <h2>${esc(s.title)}</h2>
      <div class="step-body">${s.body.map((p) => `<p>${richText(p)}</p>`).join('')}</div>
      ${s.idea ? `<div class="idea">${icon('bulb', 18)}<div><small>Key idea</small><p>${richText(s.idea)}</p></div></div>` : ''}
      ${s.code ? `<pre class="code" data-lang="${esc(s.code.lang)}"><code>${highlight(s.code.text, s.code.lang)}</code></pre>` : ''}
      <div class="step-nav">
        <button class="btn" data-act="back" ${index === 0 ? 'disabled' : ''}>${icon('left', 16)} Back</button>
        <button class="btn btn-primary" data-act="next">${nextLabel} ${icon('right', 16)}</button>
      </div>
      <div class="keys"><kbd>←</kbd><kbd>→</kbd> step · <kbd>R</kbd> replay · <kbd>Space</kbd> pause</div>`;

    $('[data-act="back"]', card).addEventListener('click', () => onNavigate(lesson.id, index - 1));
    $('[data-act="next"]', card).addEventListener('click', () => {
      if (!last) onNavigate(lesson.id, index + 1);
      else if (lesson.quiz?.length) onNavigate(lesson.id, 'quiz');
      else if (next) onNavigate(next.id, 0);
    });
    card.scrollTop = 0;
  }

  return {
    lessonId: lesson.id,
    show,
    replay: () => { stage.replay(); setPausedUI(false); },
    togglePause: () => setPausedUI(!stage.paused),
    destroy: () => stage.destroy(),
  };
}
