// Headless logic tests for Twin Lanterns. Run: node selftest.mjs
// Verifies every level is winnable by tapping its differences, hit-testing
// rejects empty space, scoring/combo/hints/hearts/timer behave, and the
// scene painters really do draw different pixels for the two variants
// (checked with a tiny recording canvas stub: the call streams must differ
// only where a difference lives, and identical variants must match exactly).
import assert from 'node:assert';
import { LEVELS, SCENE_W, SCENE_H, newRun, tap, useHint, tick, remaining, hitDifference, findPoints, starsFor, formatTime } from './game/src/logic.js';
import { PAINTERS } from './game/src/scenes.js';

let checks = 0;
function ok(cond, msg) { assert.ok(cond, msg); checks++; }

// --- level shape -----------------------------------------------------------
ok(LEVELS.length >= 6, 'at least six scenes');
const ids = new Set();
for (const level of LEVELS) {
  ok(!ids.has(level.id), `unique level id ${level.id}`); ids.add(level.id);
  ok(level.diffs.length >= 5 && level.diffs.length <= 7, `${level.id} has 5-7 differences`);
  const diffIds = new Set();
  for (const d of level.diffs) {
    ok(!diffIds.has(d.id), `${level.id}/${d.id} unique`); diffIds.add(d.id);
    ok(d.x - d.r >= -20 && d.x + d.r <= SCENE_W + 20, `${level.id}/${d.id} x in scene`);
    ok(d.y - d.r >= -20 && d.y + d.r <= SCENE_H + 20, `${level.id}/${d.id} y in scene`);
    ok(d.r >= 40, `${level.id}/${d.id} generous tap radius`);
    ok(typeof d.label === 'string' && d.label.length > 8, `${level.id}/${d.id} labelled`);
  }
  // differences must not overlap so much that one tap is ambiguous
  for (let i = 0; i < level.diffs.length; i++) {
    for (let j = i + 1; j < level.diffs.length; j++) {
      const a = level.diffs[i], b = level.diffs[j];
      ok(Math.hypot(a.x - b.x, a.y - b.y) > Math.min(a.r, b.r), `${level.id} ${a.id}/${b.id} separated`);
    }
  }
}

// --- every level is winnable, counter counts down --------------------------
for (let i = 0; i < LEVELS.length; i++) {
  const run = newRun(i, 'relaxed');
  ok(remaining(run) === LEVELS[i].diffs.length, 'counter starts full');
  for (const d of LEVELS[i].diffs) {
    run.elapsed += 3; // steady pace keeps the combo alive
    const event = tap(run, d.x, d.y);
    ok(event.type === 'find' && event.diff.id === d.id, `tap finds ${LEVELS[i].id}/${d.id}`);
  }
  ok(run.finished && remaining(run) === 0, `${LEVELS[i].id} finished`);
  ok(run.score > LEVELS[i].diffs.length * 100, 'combo + time bonus scored');
  ok(tap(run, 10, 10).type === 'ignored', 'taps after finish ignored');
}

// --- hit-testing: edges, empty space, already-found ------------------------
{
  const level = LEVELS[0];
  const d = level.diffs[0];
  ok(hitDifference(level, new Set(), d.x + d.r - 2, d.y)?.id === d.id, 'edge of ring still hits');
  ok(hitDifference(level, new Set(), d.x + d.r + 30, d.y) === null, 'outside ring misses');
  ok(hitDifference(level, new Set([d.id]), d.x, d.y) === null, 'found difference no longer hits');
}

// --- misses, hearts, hints, timer ------------------------------------------
{
  const run = newRun(0, 'timed');
  const before = run.timeLeft;
  const event = tap(run, 500, 60); // empty sky between sun and clouds
  if (event.type === 'find') throw new Error('sky tap unexpectedly found a difference');
  ok(run.mistakes === 1 && run.hearts === 4, 'miss costs a heart');
  ok(run.timeLeft === before - 5, 'timed miss costs 5 seconds');
  const hint = useHint(run);
  ok(hint && !run.found.has(hint.id) && run.hintsLeft === 2, 'hint points at an unfound difference');
  useHint(run); useHint(run);
  ok(useHint(run) === null, 'hints run out');
  ok(tick(run, run.timeLeft + 1) === true && run.failed, 'timed run fails at zero');
}
{
  const run = newRun(1, 'relaxed');
  for (let i = 0; i < 5; i++) tap(run, 500, 60);
  ok(run.failed && run.hearts === 0, 'five misses end the hunt');
}
ok(findPoints(0) === 100 && findPoints(2) === 150 && findPoints(99) === 250, 'combo points cap');
ok(starsFor({ seconds: 60, mistakes: 0, hintsUsed: 0, timed: false }) === 3, 'clean run is 3 stars');
ok(starsFor({ seconds: 400, mistakes: 5, hintsUsed: 3, timed: false }) === 1, 'rough run is 1 star');
ok(formatTime(0) === '0:00' && formatTime(65) === '1:05' && formatTime(600) === '10:00', 'clock format');

// --- painters: variants differ, identical variants match exactly -----------
function recordingCanvas() {
  const calls = [];
  const gradient = { addColorStop: (...a) => calls.push(['stop', ...a]) };
  const ctx = new Proxy({}, {
    get(_t, prop) {
      if (prop === 'createLinearGradient') return (...a) => { calls.push(['grad', ...a]); return gradient; };
      return (...a) => calls.push([String(prop), ...a.map((v) => (typeof v === 'number' ? Math.round(v * 10) / 10 : v))]);
    },
    set(_t, prop, value) { calls.push(['set', String(prop), value]); return true; },
  });
  return { ctx, calls };
}
for (const level of LEVELS) {
  const a = recordingCanvas(); PAINTERS[level.id](a.ctx, 0);
  const b = recordingCanvas(); PAINTERS[level.id](b.ctx, 0);
  const changed = recordingCanvas(); PAINTERS[level.id](changed.ctx, 1);
  ok(JSON.stringify(a.calls) === JSON.stringify(b.calls), `${level.id} original is deterministic`);
  ok(JSON.stringify(a.calls) !== JSON.stringify(changed.calls), `${level.id} changed picture really differs`);
  ok(a.calls.length > 350, `${level.id} is richly drawn (${a.calls.length} draw calls)`);
  // the difference must be local: most of the call stream is shared
  const setA = new Set(a.calls.map((c) => JSON.stringify(c)));
  const shared = changed.calls.filter((c) => setA.has(JSON.stringify(c))).length;
  ok(shared / changed.calls.length > 0.72, `${level.id} pictures stay near-identical (${Math.round(shared / changed.calls.length * 100)}% shared)`);
}

console.log(`selftest: all ${checks} checks passed across ${LEVELS.length} scenes, ${LEVELS.reduce((n, l) => n + l.diffs.length, 0)} differences`);
