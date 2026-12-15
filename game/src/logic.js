// Twin Lanterns: pure game logic and level definitions.
// Scene space is 1000 x 700 for every picture; the renderer scales it into
// whichever panel is on screen, so hit-testing never depends on pixels.
// A difference is a circle in scene space plus a short label. The scene
// painter reads the same ids to draw the changed version of each picture,
// which keeps the artwork and the clickable spots in lock-step.

export const SCENE_W = 1000;
export const SCENE_H = 700;

export const LEVELS = [
  {
    id: 'harbor', name: 'Harbor Dawn', place: 'First light over the little port',
    palette: ['#ffd9a0', '#ff8c69', '#2b4c7e'],
    diffs: [
      { id: 'sun', x: 818, y: 128, r: 74, label: 'The sun changed colour' },
      { id: 'bird', x: 268, y: 112, r: 52, label: 'A gull vanished' },
      { id: 'lamp', x: 150, y: 238, r: 52, label: 'The lighthouse lamp went dark' },
      { id: 'sail', x: 636, y: 452, r: 76, label: 'The big sail changed colour' },
      { id: 'flag', x: 452, y: 372, r: 52, label: 'A pennant flag is missing' },
      { id: 'buoy', x: 884, y: 566, r: 56, label: 'The red buoy drifted away' },
      { id: 'fish', x: 338, y: 584, r: 56, label: 'The leaping fish is gone' },
    ],
  },
  {
    id: 'grove', name: 'Mushroom Grove', place: 'A picnic under the old oaks',
    palette: ['#b8e6c9', '#3f9d63', '#5b3a29'],
    diffs: [
      { id: 'owl', x: 786, y: 214, r: 58, label: 'The owl left its branch' },
      { id: 'cap', x: 214, y: 548, r: 70, label: 'A mushroom cap changed colour' },
      { id: 'tent', x: 486, y: 492, r: 76, label: 'The tent door closed' },
      { id: 'butterfly', x: 652, y: 306, r: 52, label: 'A butterfly appeared' },
      { id: 'flowers', x: 116, y: 622, r: 60, label: 'A flower patch vanished' },
      { id: 'lantern', x: 348, y: 322, r: 54, label: 'The hanging lantern is missing' },
      { id: 'fox', x: 748, y: 522, r: 66, label: 'The fox lost its white tail tip' },
    ],
  },
  {
    id: 'market', name: 'Night Market', place: 'Lanterns, spices and one cat',
    palette: ['#2b2350', '#ff9e5e', '#ffd166'],
    diffs: [
      { id: 'moon', x: 856, y: 116, r: 68, label: 'The moon shrank to a crescent' },
      { id: 'lantern', x: 500, y: 196, r: 58, label: 'A lantern changed colour' },
      { id: 'cat', x: 750, y: 540, r: 62, label: 'The market cat wandered off' },
      { id: 'awning', x: 238, y: 356, r: 78, label: 'An awning changed colour' },
      { id: 'pumpkins', x: 452, y: 592, r: 64, label: 'A pumpkin is missing' },
      { id: 'sign', x: 640, y: 330, r: 56, label: 'The shop sign changed symbol' },
      { id: 'banner', x: 128, y: 210, r: 58, label: 'A hanging banner vanished' },
    ],
  },
  {
    id: 'snow', name: 'Snowy Village', place: 'Quiet roofs and woodsmoke',
    palette: ['#cfe8ff', '#ffffff', '#c0392b'],
    diffs: [
      { id: 'hat', x: 700, y: 362, r: 60, label: 'The snowman changed hats' },
      { id: 'window', x: 207, y: 435, r: 56, label: 'A cottage window went dark' },
      { id: 'ornament', x: 856, y: 500, r: 58, label: 'A tree ornament is missing' },
      { id: 'sled', x: 452, y: 596, r: 70, label: 'The sled changed colour' },
      { id: 'smoke', x: 548, y: 252, r: 60, label: 'A smoke puff vanished' },
      { id: 'bird', x: 140, y: 180, r: 52, label: 'A robin flew away' },
      { id: 'wreath', x: 564, y: 466, r: 54, label: 'The door wreath is gone' },
    ],
  },
  {
    id: 'oasis', name: 'Desert Oasis', place: 'Shade, water and a patient camel',
    palette: ['#ffe3ae', '#f2a65a', '#2a9d8f'],
    diffs: [
      { id: 'coconuts', x: 246, y: 292, r: 58, label: 'A coconut fell from the palm' },
      { id: 'saddle', x: 660, y: 452, r: 70, label: 'The camel saddle changed colour' },
      { id: 'flag', x: 452, y: 330, r: 54, label: 'The tent flag is missing' },
      { id: 'flower', x: 873, y: 452, r: 56, label: 'The cactus flower bloomed' },
      { id: 'duck', x: 356, y: 584, r: 58, label: 'The duck left the pond' },
      { id: 'jar', x: 582, y: 612, r: 54, label: 'A clay jar vanished' },
      { id: 'cloud', x: 716, y: 116, r: 66, label: 'A cloud drifted in' },
    ],
  },
  {
    id: 'reef', name: 'Coral Reef', place: 'Slow turtles and bright fish',
    palette: ['#0b3d66', '#19b5c9', '#ff7b9c'],
    diffs: [
      { id: 'turtle', x: 300, y: 315, r: 72, label: 'A spot left the turtle shell' },
      { id: 'fish', x: 700, y: 250, r: 66, label: 'A fish changed its stripes' },
      { id: 'starfish', x: 150, y: 600, r: 58, label: 'The starfish crawled away' },
      { id: 'bubbles', x: 560, y: 234, r: 58, label: 'A bubble column vanished' },
      { id: 'coral', x: 850, y: 540, r: 72, label: 'The coral changed colour' },
      { id: 'gem', x: 500, y: 596, r: 60, label: 'The treasure gem is missing' },
      { id: 'jelly', x: 128, y: 190, r: 62, label: 'A jellyfish drifted in' },
    ],
  },
];

/** Deterministic RNG so both panels scatter identical decoration. */
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function next() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** The nearest unfound difference within reach of a scene-space point, or null. */
export function hitDifference(level, found, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const d of level.diffs) {
    if (found.has(d.id)) continue;
    const dist = Math.hypot(x - d.x, y - d.y);
    if (dist <= d.r && dist < bestDist) { best = d; bestDist = dist; }
  }
  return best;
}

/** Points for a find: base plus a streak bonus that grows with the combo. */
export function findPoints(combo) {
  return 100 + Math.min(combo, 6) * 25;
}

/** Stars for a finished level: speed and accuracy both count. */
export function starsFor({ seconds, mistakes, hintsUsed, timed }) {
  let stars = 3;
  if (mistakes >= 2 || hintsUsed >= 2) stars -= 1;
  if (mistakes >= 4 || hintsUsed >= 3) stars -= 1;
  if (timed && seconds > 150) stars -= 1;
  if (!timed && seconds > 300) stars -= 1;
  return Math.max(1, Math.min(3, stars));
}

/** A fresh run of one level. Mode is 'relaxed' (count up) or 'timed' (count down). */
export function newRun(levelIndex, mode) {
  const level = LEVELS[levelIndex];
  return {
    levelIndex,
    mode,
    found: new Set(),
    mistakes: 0,
    combo: 0,
    bestCombo: 0,
    score: 0,
    hintsLeft: 3,
    hintsUsed: 0,
    hearts: 5,
    elapsed: 0,
    timeLeft: mode === 'timed' ? 60 + level.diffs.length * 18 : Infinity,
    finished: false,
    failed: false,
    lastFindAt: -10,
  };
}

/**
 * Register a tap at scene-space (x, y). Mutates the run and returns an event:
 * {type:'find', diff, points} | {type:'miss'} | {type:'ignored'}.
 */
export function tap(run, x, y) {
  if (run.finished || run.failed) return { type: 'ignored' };
  const level = LEVELS[run.levelIndex];
  const diff = hitDifference(level, run.found, x, y);
  if (diff) {
    // A find soon after the previous one keeps the streak alive.
    run.combo = run.elapsed - run.lastFindAt <= 12 ? run.combo + 1 : 0;
    run.bestCombo = Math.max(run.bestCombo, run.combo);
    run.lastFindAt = run.elapsed;
    const points = findPoints(run.combo);
    run.score += points;
    run.found.add(diff.id);
    if (run.found.size >= level.diffs.length) {
      run.finished = true;
      const timeBonus = run.mode === 'timed' ? Math.round(run.timeLeft) * 5 : Math.max(0, 300 - Math.round(run.elapsed)) * 2;
      run.score += timeBonus;
      run.timeBonus = timeBonus;
    }
    return { type: 'find', diff, points };
  }
  run.mistakes += 1;
  run.combo = 0;
  run.hearts -= 1;
  run.score = Math.max(0, run.score - 40);
  if (run.mode === 'timed') run.timeLeft = Math.max(0, run.timeLeft - 5);
  if (run.hearts <= 0) run.failed = true;
  return { type: 'miss' };
}

/** Spend a hint: returns the first unfound difference, or null if none left. */
export function useHint(run) {
  if (run.hintsLeft <= 0 || run.finished || run.failed) return null;
  const level = LEVELS[run.levelIndex];
  const diff = level.diffs.find((d) => !run.found.has(d.id));
  if (!diff) return null;
  run.hintsLeft -= 1;
  run.hintsUsed += 1;
  run.score = Math.max(0, run.score - 60);
  return diff;
}

/** Advance the clock; returns true when a timed run runs out. */
export function tick(run, dt) {
  if (run.finished || run.failed) return false;
  run.elapsed += dt;
  if (run.mode === 'timed') {
    run.timeLeft -= dt;
    if (run.timeLeft <= 0) { run.timeLeft = 0; run.failed = true; return true; }
  }
  return false;
}

export function remaining(run) {
  return LEVELS[run.levelIndex].diffs.length - run.found.size;
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
