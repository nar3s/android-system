// The end-of-lesson quiz. Answers are checked instantly with an explanation;
// when every question is answered the score is saved and the lesson counts
// as done.

import { esc, icon, $ } from './dom.js';
import { markDone } from './store.js';

export function renderQuiz(card, lesson, { next, onNavigate, onBack }) {
  const answers = new Array(lesson.quiz.length).fill(null);

  card.innerHTML = `
    <div class="step-top"><span class="step-num">Quiz · ${lesson.quiz.length} questions</span></div>
    <h2>Check what stuck</h2>
    <div class="quiz">
      ${lesson.quiz.map((q, qi) => `
        <fieldset class="question" data-q="${qi}">
          <legend><b>${qi + 1}.</b> ${esc(q.q)}</legend>
          ${q.options.map((o, oi) => `<button class="option" data-o="${oi}">${esc(o)}</button>`).join('')}
          <p class="why" hidden></p>
        </fieldset>`).join('')}
    </div>
    <div class="quiz-result" hidden></div>
    <div class="step-nav">
      <button class="btn" data-act="back">${icon('left', 16)} Back to steps</button>
    </div>`;

  $('[data-act="back"]', card).addEventListener('click', onBack);

  card.querySelectorAll('.question').forEach((fs) => {
    const qi = Number(fs.dataset.q);
    const q = lesson.quiz[qi];
    fs.querySelectorAll('.option').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (answers[qi] !== null) return; // first answer counts
        const oi = Number(btn.dataset.o);
        answers[qi] = oi;
        fs.classList.add('is-answered');
        fs.querySelectorAll('.option').forEach((b) => {
          const i = Number(b.dataset.o);
          if (i === q.answer) b.classList.add('is-right');
          else if (i === oi) b.classList.add('is-wrong');
          b.disabled = true;
        });
        const why = $('.why', fs);
        why.hidden = false;
        why.innerHTML = `<b>${oi === q.answer ? 'Correct.' : 'Not quite.'}</b> ${esc(q.why)}`;
        if (answers.every((a) => a !== null)) finish();
      });
    });
  });

  function finish() {
    const score = answers.filter((a, i) => a === lesson.quiz[i].answer).length;
    const total = lesson.quiz.length;
    markDone(lesson.id, score, total);
    const result = $('.quiz-result', card);
    result.hidden = false;
    result.innerHTML = `
      <div class="score"><b>${score} / ${total}</b> ${score === total ? 'Perfect! Lesson complete.' : 'Lesson complete. Re-read the steps you missed any time.'}</div>
      ${next ? `<button class="btn btn-primary" data-act="next">Next lesson: ${esc(next.title)} ${icon('right', 16)}</button>`
             : `<p>That was the last lesson. 🎉 Try the <a href="#cheatsheet">cheatsheet</a> to review.</p>`}`;
    $('[data-act="next"]', result)?.addEventListener('click', () => onNavigate(next.id, 0));
    document.dispatchEvent(new CustomEvent('progress-changed'));
    result.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}
