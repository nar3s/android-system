// The course outline on the left: chapters, lessons and progress.

import { chapters, lessons } from '../lessons/index.js';
import { esc, icon, stepHref } from './dom.js';
import { getProgress } from './store.js';

export function renderSidebar(root, currentId) {
  const { seen, done } = getProgress();
  const doneCount = lessons.filter((l) => done[l.id]).length;
  const current = lessons.find((l) => l.id === currentId);

  root.innerHTML = `
    <div class="side-head"><b>${icon('book', 16)} Course</b><span>${lessons.length} lessons</span></div>
    <div class="chapters">
      ${chapters.map((ch, ci) => {
        const finished = ch.lessons.filter((l) => done[l.id]).length;
        const open = !current || current.chapter.id === ch.id;
        return `
          <details class="chapter" ${open ? 'open' : ''}>
            <summary>
              <i class="folder c-${ch.color}"></i>
              <span>${String(ci + 1).padStart(2, '0')}. ${esc(ch.title)}</span>
              <small>${finished}/${ch.lessons.length}</small>
            </summary>
            <ul>
              ${ch.lessons.map((l) => {
                const state = done[l.id] ? 'done' : seen[l.id] !== undefined ? 'started' : 'new';
                return `<li><a href="${stepHref(l.id, 0)}" class="lesson-link is-${state} ${l.id === currentId ? 'is-current' : ''}">
                  <span class="status">${state === 'done' ? icon('check', 12) : ''}</span>${esc(l.title)}</a></li>`;
              }).join('')}
            </ul>
          </details>`;
      }).join('')}
    </div>
    <div class="progress">
      <div class="progress-row"><b>Progress</b><span>${doneCount} / ${lessons.length}</span></div>
      <div class="bar"><i style="width:${(doneCount / lessons.length) * 100}%"></i></div>
    </div>`;
}
