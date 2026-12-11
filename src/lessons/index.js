// The course outline. To add a chapter, create a file like the others and
// add it to this list; to add a lesson, add it to a chapter's `lessons`.

import android from './01-android-basics.js';
import rn from './02-rn-internals.js';
import ui from './03-building-uis.js';
import realApps from './04-real-apps.js';
import security from './05-security.js';
import buildTools from './06-build-tools.js';
import performance from './07-performance.js';
import systemDesign from './11-mobile-system-design.js';

export const chapters = [android, rn, ui, realApps, security, buildTools, performance, systemDesign];

// A flat list is handy for "next lesson" and lookups by id.
export const lessons = chapters.flatMap((chapter, ci) =>
  chapter.lessons.map((lesson) => ({ ...lesson, chapter, chapterNumber: ci + 1 })),
);

export const lessonById = Object.fromEntries(lessons.map((l) => [l.id, l]));
