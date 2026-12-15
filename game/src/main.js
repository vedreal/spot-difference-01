// Twin Lanterns: a spot-the-difference voyage in six hand-drawn pictures.
// Canvas UI at a fixed 1280x720 logical size, scaled to fit the window.
// Mouse, touch and keyboard all play: click either picture, or move the
// crosshair with the arrow keys and press Enter. H hints, P pauses,
// R restarts, Esc returns to the menu. Progress lives in localStorage.
// Screenshot scenes: ?shot=start|play|play2|play3|end&seed=1 stage real
// game states (the same code paths a player reaches) with a frozen clock.
import { LEVELS, SCENE_W, SCENE_H, newRun, tap, useHint, tick, remaining, formatTime, starsFor, makeRng } from './logic.js';
import { drawScene } from './scenes.js';

const W = 1280, H = 720;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');

const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
const INK = '#fff7e8';
const GOLD = '#ffd166';
const CORAL = '#ff7b6b';
const TEAL = '#3ec6b8';

// ------------------------------------------------------------ persistence
const SAVE_KEY = 'twin-lanterns-v1';
let save = { stars: {}, best: {}, mode: 'relaxed', muted: false, selected: 0 };
try {
  const raw = localStorage.getItem(SAVE_KEY);
  if (raw) save = { ...save, ...JSON.parse(raw) };
} catch { /* private mode: play without saving */ }
function persist() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* ignore */ }
}

// ------------------------------------------------------------ sound synth
let audio = null;
function ensureAudio() {
  if (!audio) {
    try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch { audio = null; }
  }
  if (audio && audio.state === 'suspended') audio.resume();
}
function tone(freq, dur = 0.16, type = 'sine', gain = 0.12, when = 0) {
  if (save.muted || SHOT) return;
  ensureAudio();
  if (!audio) return;
  const t = audio.currentTime + when;
  const osc = audio.createOscillator();
  const g = audio.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(audio.destination);
  osc.start(t); osc.stop(t + dur + 0.05);
}
const sfx = {
  find(combo) { tone(660 + combo * 60, 0.18, 'sine', 0.14); tone(990 + combo * 60, 0.24, 'sine', 0.11, 0.07); },
  miss() { tone(160, 0.22, 'triangle', 0.13); tone(120, 0.26, 'triangle', 0.1, 0.06); },
  hint() { tone(880, 0.14, 'sine', 0.1); tone(1174, 0.2, 'sine', 0.09, 0.09); },
  click() { tone(520, 0.07, 'triangle', 0.07); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, 'sine', 0.13, i * 0.12)); },
  fail() { [392, 330, 262].forEach((f, i) => tone(f, 0.3, 'triangle', 0.11, i * 0.14)); },
};

// ------------------------------------------------------------ state
let screen = 'menu'; // menu | how | play | complete
let run = null;
let paused = false;
let overlay = null; // null | 'win' | 'fail'
let buttons = [];
let particles = [];
let floaters = [];
let wrongMarks = []; // {panel, x, y, until}
let foundAnim = {}; // diffId -> time found (for ring pop)
let hintMark = null; // {diff, until}
let toast = '';
let toastUntil = 0;
let shakeUntil = 0;
let cursor = { panel: 0, x: 500, y: 350, visible: false };
let hoverPanel = null; // {panel, x, y} scene coords under mouse
let timeNow = 0;
let winStars = 0;
let lastTick = performance.now();

function announce(text) { if (statusEl) statusEl.textContent = text; }
function showToast(text, seconds = 2.6) { toast = text; toastUntil = timeNow + seconds; announce(text); }

function startLevel(index) {
  save.selected = index;
  persist();
  run = newRun(index, save.mode);
  screen = 'play';
  paused = false;
  overlay = null;
  particles = []; floaters = []; wrongMarks = []; foundAnim = {}; hintMark = null;
  cursor = { panel: 0, x: 500, y: 350, visible: false };
  const level = LEVELS[index];
  showToast(`${level.name}: find ${level.diffs.length} differences`, 3);
}

function finishLevel() {
  const level = LEVELS[run.levelIndex];
  winStars = starsFor({ seconds: run.elapsed, mistakes: run.mistakes, hintsUsed: run.hintsUsed, timed: run.mode === 'timed' });
  if (!SHOT) {
    save.stars[level.id] = Math.max(save.stars[level.id] || 0, winStars);
    save.best[level.id] = Math.max(save.best[level.id] || 0, run.score);
    persist();
  }
  overlay = 'win';
  sfx.win();
  burst(W / 2, 300, 90);
  announce(`Level complete. ${winStars} stars, score ${run.score}.`);
}

function failLevel(reason) {
  overlay = 'fail';
  sfx.fail();
  announce(reason);
}

function burst(x, y, n) {
  const rng = makeRng((Math.random() * 1e9) | 0);
  const cols = [GOLD, CORAL, TEAL, '#ff9eb5', '#7fd1e8', INK];
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, sp = 90 + rng() * 340;
    particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 170,
      life: 0, ttl: 1.1 + rng() * 1.1, size: 3 + rng() * 6,
      col: cols[i % cols.length], rot: rng() * Math.PI,
    });
  }
}

function panelRect(panel) {
  return panel === 0 ? { x: 36, y: 118, w: 580, h: 406 } : { x: 664, y: 118, w: 580, h: 406 };
}
function toScene(panel, px, py) {
  const r = panelRect(panel);
  return { x: (px - r.x) / r.w * SCENE_W, y: (py - r.y) / r.h * SCENE_H };
}
function toPanel(panel, sx, sy) {
  const r = panelRect(panel);
  return { x: r.x + sx / SCENE_W * r.w, y: r.y + sy / SCENE_H * r.h };
}

function doTap(panel, sx, sy) {
  if (screen !== 'play' || paused || overlay || !run) return;
  const before = remaining(run);
  const event = tap(run, sx, sy);
  const pos = toPanel(panel, sx, sy);
  if (event.type === 'find') {
    foundAnim[event.diff.id] = timeNow;
    hintMark = null;
    sfx.find(run.combo);
    burst(pos.x, pos.y, 22);
    floaters.push({ x: pos.x, y: pos.y - 34, text: `+${event.points}`, until: timeNow + 1.15, col: GOLD });
    if (run.combo >= 2) floaters.push({ x: pos.x, y: pos.y - 66, text: `COMBO x${run.combo + 1}`, until: timeNow + 1.15, col: CORAL });
    showToast(event.diff.label, 2.4);
    if (run.finished) { finishLevel(); return; }
    announce(`${event.diff.label}. ${remaining(run)} differences remain.`);
  } else if (event.type === 'miss') {
    sfx.miss();
    shakeUntil = timeNow + 0.32;
    wrongMarks.push({ panel, x: sx, y: sy, until: timeNow + 0.9 });
    floaters.push({ x: pos.x, y: pos.y - 30, text: run.mode === 'timed' ? '-40  -5s' : '-40', until: timeNow + 1.0, col: CORAL });
    if (run.failed) failLevel('Out of hearts. The pictures keep their secrets this time.');
    else showToast(`Not there. ${before} still hiding, ${run.hearts} hearts left.`, 1.8);
  }
}

function doHint() {
  if (screen !== 'play' || paused || overlay || !run) return;
  const diff = useHint(run);
  if (diff) {
    hintMark = { diff, until: timeNow + 2.4 };
    sfx.hint();
    showToast('A lantern glows near something different...', 2.2);
  } else if (run.hintsLeft <= 0) {
    showToast('No hints left. Trust your eyes.', 1.8);
  }
}

// ------------------------------------------------------------ drawing kit
function rr(x, y, w, h, r, col) {
  ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
}
function circle(x, y, r, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
function text(str, x, y, size, col = INK, align = 'center', weight = 700) {
  ctx.fillStyle = col;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function shadowText(str, x, y, size, col, align = 'center', weight = 800) {
  ctx.save();
  ctx.shadowColor = 'rgba(10,6,30,0.55)'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 3;
  text(str, x, y, size, col, align, weight);
  ctx.restore();
}
function button(x, y, w, h, label, action, opts = {}) {
  const { fill = 'rgba(255,247,232,0.12)', col = INK, size = 21, stroke = 'rgba(255,247,232,0.35)' } = opts;
  rr(x, y, w, h, h / 2, fill);
  ctx.strokeStyle = stroke; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.stroke();
  text(label, x + w / 2, y + h / 2 + 1, size, col);
  buttons.push({ x, y, w, h, action });
}
function backdrop(lanterns = true) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#1b1440'); g.addColorStop(0.55, '#2b1e57'); g.addColorStop(1, '#47265e');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const rng = makeRng(4242);
  for (let i = 0; i < 130; i++) {
    const x = rng() * W, y = rng() * H, r = 0.8 + rng() * 1.9;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(timeNow * 0.7 + i * 1.7));
    circle(x, y, r, `rgba(255,240,200,${0.25 + 0.55 * tw})`);
  }
  // hanging lanterns in the corners, swaying gently (menu only: in play they would cross the HUD)
  if (!lanterns) return;
  for (const [lx, len, col, phase] of [[64, 120, CORAL, 0], [122, 190, GOLD, 1.4], [1216, 130, TEAL, 2.2], [1158, 200, '#ff9eb5', 0.7]]) {
    const sway = Math.sin(timeNow * 0.9 + phase) * 7;
    ctx.strokeStyle = 'rgba(255,240,200,0.4)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(lx, -4); ctx.lineTo(lx + sway, len); ctx.stroke();
    circle(lx + sway, len + 26, 40, 'rgba(255,190,90,0.15)');
    ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(lx + sway, len + 26, 21, 27, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.beginPath(); ctx.ellipse(lx + sway, len + 26, 11, 25, 0, 0, Math.PI * 2); ctx.fill();
    rr(lx + sway - 10, len - 6, 20, 8, 3, '#8a5a2b');
    rr(lx + sway - 10, len + 50, 20, 8, 3, '#8a5a2b');
  }
}
function drawMarker(panel, diff, scale = 1) {
  const p = toPanel(panel, diff.x, diff.y);
  const r = Math.max(27, diff.r * 0.58) * scale;
  const pop = foundAnim[diff.id] !== undefined ? Math.min(1, (timeNow - foundAnim[diff.id]) / 0.35) : 1;
  const rr2 = r * (0.6 + 0.4 * pop) + Math.sin(timeNow * 3 + diff.x) * 1.6;
  circle(p.x, p.y, rr2 + 7, 'rgba(20,12,44,0.18)');
  ctx.strokeStyle = GOLD; ctx.lineWidth = 5.5;
  ctx.beginPath(); ctx.arc(p.x, p.y, rr2, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,247,232,0.9)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(p.x, p.y, rr2 + 5, 0, Math.PI * 2); ctx.stroke();
  // tick badge at the ring's top right
  const bx = p.x + rr2 * 0.72, by = p.y - rr2 * 0.72;
  circle(bx, by, 13, TEAL);
  ctx.strokeStyle = '#0d2b33'; ctx.lineWidth = 3.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(bx - 6, by); ctx.lineTo(bx - 1.5, by + 5); ctx.lineTo(bx + 7, by - 5); ctx.stroke();
}
function drawPanels(level, foundSet) {
  for (let panel = 0; panel < 2; panel++) {
    const r = panelRect(panel);
    // frame with soft shadow
    ctx.save();
    ctx.shadowColor = 'rgba(5,2,20,0.55)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 10;
    rr(r.x - 7, r.y - 7, r.w + 14, r.h + 14, 24, '#fdf6ec');
    ctx.restore();
    drawScene(ctx, level.id, panel, r.x, r.y, r.w, r.h, 17);
    // panel tag
    const tag = panel === 0 ? 'ORIGINAL' : 'CHANGED';
    rr(r.x + 12, r.y + 12, 104, 28, 14, 'rgba(20,12,44,0.62)');
    text(tag, r.x + 64, r.y + 27, 13.5, INK, 'center', 800);
    for (const diff of level.diffs) {
      if (foundSet.has(diff.id)) drawMarker(panel, diff);
    }
    if (hintMark && timeNow < hintMark.until) {
      const p = toPanel(panel, hintMark.diff.x, hintMark.diff.y);
      const pulse = 34 + Math.sin(timeNow * 7) * 12;
      circle(p.x, p.y, pulse + 16, 'rgba(255,209,102,0.22)');
      ctx.strokeStyle = GOLD; ctx.lineWidth = 4;
      ctx.setLineDash([10, 8]);
      ctx.beginPath(); ctx.arc(p.x, p.y, pulse, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }
    for (const m of wrongMarks) {
      if (m.panel !== panel || timeNow > m.until) continue;
      const p = toPanel(panel, m.x, m.y);
      const fade = Math.min(1, (m.until - timeNow) / 0.4);
      ctx.strokeStyle = `rgba(255,90,90,${fade})`; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x - 15, p.y - 15); ctx.lineTo(p.x + 15, p.y + 15);
      ctx.moveTo(p.x + 15, p.y - 15); ctx.lineTo(p.x - 15, p.y + 15);
      ctx.stroke();
    }
  }
  // magnifier ring under the mouse
  if (hoverPanel && screen === 'play' && !paused && !overlay) {
    const p = toPanel(hoverPanel.panel, hoverPanel.x, hoverPanel.y);
    ctx.strokeStyle = 'rgba(255,247,232,0.85)'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(p.x, p.y, 24, 0, Math.PI * 2); ctx.stroke();
    circle(p.x, p.y, 3, 'rgba(255,247,232,0.9)');
  }
  if (cursor.visible && screen === 'play' && !paused && !overlay) {
    const p = toPanel(cursor.panel, cursor.x, cursor.y);
    ctx.strokeStyle = GOLD; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(p.x, p.y, 27, 0, Math.PI * 2); ctx.stroke();
    for (const [dx, dy] of [[0, -38], [0, 38], [-38, 0], [38, 0]]) {
      ctx.beginPath(); ctx.moveTo(p.x + dx * 0.78, p.y + dy * 0.78); ctx.lineTo(p.x + dx, p.y + dy); ctx.stroke();
    }
    circle(p.x, p.y, 3.6, GOLD);
  }
}

// ------------------------------------------------------------ screens
function hearts(x, y, n, total = 5) {
  for (let i = 0; i < total; i++) {
    const hx = x + i * 34, s = 11;
    ctx.fillStyle = i < n ? CORAL : 'rgba(255,247,232,0.22)';
    ctx.beginPath();
    ctx.moveTo(hx, y + s * 0.95);
    ctx.bezierCurveTo(hx - s * 1.5, y - s * 0.15, hx - s * 0.72, y - s * 1.25, hx, y - s * 0.42);
    ctx.bezierCurveTo(hx + s * 0.72, y - s * 1.25, hx + s * 1.5, y - s * 0.15, hx, y + s * 0.95);
    ctx.fill();
  }
}
function starShape(x, y, r, col) {
  ctx.fillStyle = col; ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * 0.46 : r;
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
}

function drawMenu() {
  backdrop();
  shadowText('TWIN LANTERNS', W / 2, 58, 62, INK);
  text('A spot-the-difference voyage in six pictures', W / 2, 104, 23, '#e8dcc4', 'center', 600);
  // twin preview: the harbor, already mid-hunt
  const level = LEVELS[0];
  const previewFound = new Set(['bird', 'sail', 'buoy']);
  const pw = 452, ph = 316, py = 132;
  for (let panel = 0; panel < 2; panel++) {
    const px = panel === 0 ? 168 : 660;
    ctx.save();
    ctx.shadowColor = 'rgba(5,2,20,0.55)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 9;
    rr(px - 6, py - 6, pw + 12, ph + 12, 22, '#fdf6ec');
    ctx.restore();
    drawScene(ctx, level.id, panel, px, py, pw, ph, 16);
    rr(px + 12, py + 12, 112, 28, 14, 'rgba(20,12,44,0.62)');
    text(panel === 0 ? 'ORIGINAL' : 'CHANGED', px + 68, py + 27, 14, INK, 'center', 800);
    for (const diff of level.diffs) {
      if (!previewFound.has(diff.id)) continue;
      const mx = px + diff.x / SCENE_W * pw, my = py + diff.y / SCENE_H * ph;
      const r = Math.max(24, diff.r * 0.45);
      circle(mx, my, r + 6, 'rgba(20,12,44,0.32)');
      ctx.strokeStyle = GOLD; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(mx, my, r, 0, Math.PI * 2); ctx.stroke();
      const bx = mx + r * 0.72, by = my - r * 0.72;
      circle(bx, by, 12, TEAL);
      ctx.strokeStyle = '#0d2b33'; ctx.lineWidth = 3.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(bx - 5.5, by); ctx.lineTo(bx - 1.5, by + 4.5); ctx.lineTo(bx + 6.5, by - 4.5); ctx.stroke();
    }
  }
  // remaining counter between the twins
  circle(W / 2, py + ph / 2, 52, '#241a45');
  ctx.strokeStyle = GOLD; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(W / 2, py + ph / 2, 52, 0, Math.PI * 2); ctx.stroke();
  shadowText('4', W / 2, py + ph / 2 - 14, 46, GOLD);
  text('LEFT', W / 2, py + ph / 2 + 24, 17, INK, 'center', 800);
  // action row
  const by = 472;
  button(330, by, 250, 58, `Play: ${LEVELS[save.selected].name}`, () => { sfx.click(); startLevel(save.selected); },
    { fill: CORAL, col: '#fff', size: 22, stroke: '#ffb3a3' });
  button(596, by, 170, 58, 'How to play', () => { sfx.click(); screen = 'how'; });
  button(782, by, 198, 58, save.mode === 'timed' ? 'Mode: Timed' : 'Mode: Relaxed', () => {
    save.mode = save.mode === 'timed' ? 'relaxed' : 'timed'; persist(); sfx.click();
  });
  button(996, by, 58, 58, save.muted ? '✕' : '♪', () => { save.muted = !save.muted; persist(); if (!save.muted) sfx.click(); }, { size: 26 });
  text(save.mode === 'timed'
    ? 'Timed: the clock counts down, a wrong tap costs 5 seconds.'
    : 'Relaxed: no clock pressure, wrong taps cost a heart.', W / 2, by + 82, 18, '#cfc3e8', 'center', 600);
  // level cards
  const cw = 196, ch = 128, gap = 12, x0 = (W - (cw * 6 + gap * 5)) / 2, cy = 572;
  LEVELS.forEach((lv, i) => {
    const x = x0 + i * (cw + gap);
    const selected = save.selected === i;
    ctx.save();
    if (selected) { ctx.shadowColor = 'rgba(255,209,102,0.65)'; ctx.shadowBlur = 18; }
    rr(x, cy, cw, ch, 16, selected ? '#fdf6ec' : 'rgba(253,246,236,0.88)');
    ctx.restore();
    drawScene(ctx, lv.id, 0, x + 7, cy + 7, cw - 14, 74, 11);
    text(lv.name, x + cw / 2, cy + 98, 17.5, '#2b1e57', 'center', 800);
    const st = save.stars[lv.id] || 0;
    for (let s = 0; s < 3; s++) starShape(x + cw / 2 - 26 + s * 26, cy + 118, 10, s < st ? '#e8a13a' : 'rgba(43,30,87,0.22)');
    buttons.push({ x, y: cy, w: cw, h: ch, action: () => { sfx.click(); startLevel(i); } });
  });
}

function drawHow() {
  backdrop();
  rr(290, 66, 700, 588, 28, 'rgba(253,246,236,0.97)');
  text('How to play', W / 2, 122, 42, '#2b1e57', 'center', 800);
  const lines = [
    ['Two pictures, almost twins.', 'One is the original, one has been quietly changed.'],
    ['Find every difference.', 'Click or tap either picture where they disagree.'],
    ['Golden rings mark your finds', 'on both pictures at once. The counter shows how many remain.'],
    ['Wrong taps cost a heart', 'and 40 points. Lose all five hearts and the hunt ends.'],
    ['Quick finds build a combo', 'for bonus points. Hints glow, but each costs 60 points.'],
    ['Earn up to three stars', 'per picture for speed and accuracy, then sail to the next.'],
  ];
  lines.forEach(([head, body], i) => {
    const y = 182 + i * 56;
    circle(356, y, 15, [CORAL, TEAL, GOLD, '#c86dd7', '#3a86b8', '#e8a13a'][i]);
    text(String(i + 1), 356, y + 1, 17, '#fff', 'center', 800);
    text(head, 392, y - 11, 21, '#2b1e57', 'left', 800);
    text(body, 392, y + 15, 18, '#5a4a7a', 'left', 600);
  });
  rr(356, 522, 568, 52, 14, 'rgba(43,30,87,0.08)');
  text('Arrows move the crosshair · Enter marks · H hint · P pause · R restart · Esc menu', W / 2, 549, 17.5, '#2b1e57', 'center', 700);
  button(W / 2 - 110, 592, 220, 50, 'Back', () => { sfx.click(); screen = 'menu'; },
    { fill: '#2b1e57', col: INK, stroke: '#2b1e57' });
}

function drawPlay() {
  backdrop(false);
  const level = LEVELS[run.levelIndex];
  const left = remaining(run);
  // top bar
  button(36, 24, 104, 48, '‹ Menu', () => { sfx.click(); screen = 'menu'; overlay = null; paused = false; }, { size: 19 });
  text(level.name, 164, 40, 31, INK, 'left', 800);
  text(level.place, 164, 68, 17, '#cfc3e8', 'left', 600);
  // remaining counter, the hero number
  rr(500, 14, 280, 76, 38, 'rgba(20,12,44,0.72)');
  ctx.strokeStyle = GOLD; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(500, 14, 280, 76, 38); ctx.stroke();
  shadowText(String(left), 566, 53, 52, GOLD);
  text(left === 1 ? 'DIFFERENCE LEFT' : 'DIFFERENCES LEFT', 596, 40, 16.5, INK, 'left', 800);
  // found dots
  level.diffs.forEach((d, i) => {
    circle(612 + i * 24, 68, 8, run.found.has(d.id) ? TEAL : 'rgba(255,247,232,0.28)');
  });
  // score, timer, hearts
  text('SCORE', 884, 30, 14, '#cfc3e8', 'center', 800);
  shadowText(String(run.score), 884, 62, 34, INK);
  const clock = run.mode === 'timed' ? run.timeLeft : run.elapsed;
  const urgent = run.mode === 'timed' && run.timeLeft <= 20 && !overlay;
  text(run.mode === 'timed' ? 'TIME LEFT' : 'TIME', 1010, 30, 14, '#cfc3e8', 'center', 800);
  shadowText(formatTime(clock), 1010, 62, 34, urgent && Math.sin(timeNow * 8) > 0 ? CORAL : INK);
  hearts(1112, 50, run.hearts);
  text('HEARTS', 1179, 84, 13, '#cfc3e8', 'center', 800);
  // panels (with a little shake on a miss)
  ctx.save();
  if (timeNow < shakeUntil) {
    const k = (shakeUntil - timeNow) / 0.32;
    ctx.translate(Math.sin(timeNow * 70) * 7 * k, 0);
  }
  drawPanels(level, run.found);
  ctx.restore();
  // bottom bar
  const by = 556;
  button(36, by, 208, 56, `Hint · ${run.hintsLeft} left`, doHint,
    { fill: run.hintsLeft > 0 ? 'rgba(255,209,102,0.2)' : 'rgba(255,247,232,0.06)', col: run.hintsLeft > 0 ? GOLD : 'rgba(255,247,232,0.45)', size: 21 });
  button(260, by, 140, 56, paused ? 'Resume' : 'Pause', () => { paused = !paused; sfx.click(); }, { size: 20 });
  button(416, by, 150, 56, 'Restart', () => { sfx.click(); startLevel(run.levelIndex); }, { size: 20 });
  // progress ribbon: labels of what was found
  rr(582, by, 452, 56, 28, 'rgba(20,12,44,0.55)');
  if (run.found.size === 0) {
    text('Click either picture where they disagree', 808, by + 29, 19, '#e8dcc4', 'center', 600);
  } else {
    const names = level.diffs.filter((d) => run.found.has(d.id)).map((d) => d.label.split(' ').slice(1, 3).join(' '));
    const shown = names.length > 2 ? `Found ${names.length} of ${level.diffs.length} · latest: ${names[names.length - 1]}` : `Found: ${names.join(' · ')}`;
    text(shown, 808, by + 29, 17.5, '#b8f0e4', 'center', 700);
  }
  button(1050, by, 194, 56, run.levelIndex < LEVELS.length - 1 ? 'Skip picture ›' : 'Menu', () => {
    sfx.click();
    if (run.levelIndex < LEVELS.length - 1) startLevel(run.levelIndex + 1);
    else { screen = 'menu'; overlay = null; }
  }, { size: 20 });
  if (run.combo >= 1 && !overlay) {
    rr(W / 2 - 84, 94, 168, 30, 15, 'rgba(255,123,107,0.22)');
    shadowText(`COMBO x${run.combo + 1}`, W / 2, 110, 20, CORAL);
  }
  text('Arrows + Enter also play · H hint · P pause · R restart', W / 2, 648, 17, 'rgba(232,220,196,0.75)', 'center', 600);
  // toast
  if (toast && timeNow < toastUntil && !overlay) {
    ctx.font = `700 21px ${FONT}`;
    const w = ctx.measureText(toast).width + 56;
    rr(W / 2 - w / 2, 662, w, 44, 22, 'rgba(20,12,44,0.85)');
    ctx.strokeStyle = 'rgba(255,209,102,0.6)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(W / 2 - w / 2, 662, w, 44, 22); ctx.stroke();
    text(toast, W / 2, 685, 21, INK);
  }
  if (paused && !overlay) drawPause();
  if (overlay === 'win') drawWin();
  if (overlay === 'fail') drawFail();
}

function veil() { ctx.fillStyle = 'rgba(16,9,38,0.66)'; ctx.fillRect(0, 0, W, H); }
function drawPause() {
  veil();
  rr(440, 216, 400, 288, 28, 'rgba(253,246,236,0.98)');
  text('Paused', W / 2, 278, 44, '#2b1e57', 'center', 800);
  text('The lanterns wait for you.', W / 2, 322, 20, '#5a4a7a', 'center', 600);
  button(530, 352, 220, 54, 'Resume', () => { paused = false; sfx.click(); }, { fill: CORAL, col: '#fff', stroke: '#ffb3a3' });
  button(530, 420, 220, 54, 'Menu', () => { screen = 'menu'; paused = false; sfx.click(); },
    { fill: 'rgba(43,30,87,0.1)', col: '#2b1e57', stroke: 'rgba(43,30,87,0.3)' });
}
function drawWin() {
  veil();
  const level = LEVELS[run.levelIndex];
  rr(370, 128, 540, 464, 30, 'rgba(253,246,236,0.98)');
  text('Every difference found!', W / 2, 182, 38, '#2b1e57', 'center', 800);
  text(level.name, W / 2, 220, 21, '#5a4a7a', 'center', 700);
  for (let i = 0; i < 3; i++) {
    const pop = Math.min(1, Math.max(0, (timeNow - (foundAnim.__win || timeNow)) * 2 - i * 0.35));
    starShape(W / 2 - 74 + i * 74, 282, (i === 1 ? 42 : 34) * (0.4 + 0.6 * pop), i < winStars ? '#e8a13a' : 'rgba(43,30,87,0.18)');
  }
  const rows = [
    ['Score', String(run.score)],
    ['Time', formatTime(run.elapsed)],
    ['Best combo', `x${run.bestCombo + 1}`],
    ['Mistakes', String(run.mistakes)],
    ['Hints used', String(run.hintsUsed)],
  ];
  rows.forEach(([k, val], i) => {
    const y = 342 + i * 36;
    text(k, 470, y, 20, '#5a4a7a', 'left', 700);
    text(val, 810, y, 21, '#2b1e57', 'right', 800);
  });
  const last = run.levelIndex >= LEVELS.length - 1;
  button(440, 528, 190, 54, last ? 'Finish ›' : 'Next picture ›', () => {
    sfx.click();
    if (last) { screen = 'complete'; overlay = null; }
    else startLevel(run.levelIndex + 1);
  }, { fill: CORAL, col: '#fff', size: 20, stroke: '#ffb3a3' });
  button(650, 528, 190, 54, 'Replay', () => { sfx.click(); startLevel(run.levelIndex); },
    { fill: 'rgba(43,30,87,0.1)', col: '#2b1e57', stroke: 'rgba(43,30,87,0.3)', size: 20 });
}
function drawFail() {
  veil();
  const level = LEVELS[run.levelIndex];
  rr(390, 196, 500, 328, 30, 'rgba(253,246,236,0.98)');
  text(run.hearts <= 0 ? 'Out of hearts' : 'Time ran out', W / 2, 262, 42, '#2b1e57', 'center', 800);
  text(`${remaining(run)} of ${level.diffs.length} differences in ${level.name} stayed hidden.`, W / 2, 312, 20, '#5a4a7a', 'center', 600);
  text(`Score ${run.score} · found ${run.found.size}`, W / 2, 352, 21, '#2b1e57', 'center', 800);
  button(450, 396, 180, 54, 'Try again', () => { sfx.click(); startLevel(run.levelIndex); },
    { fill: CORAL, col: '#fff', size: 20, stroke: '#ffb3a3' });
  button(650, 396, 180, 54, 'Menu', () => { sfx.click(); screen = 'menu'; overlay = null; },
    { fill: 'rgba(43,30,87,0.1)', col: '#2b1e57', stroke: 'rgba(43,30,87,0.3)', size: 20 });
}
function drawComplete() {
  backdrop();
  shadowText('The voyage is complete', W / 2, 150, 54, INK);
  text('Six pictures, every secret found. The lanterns bow to your eyes.', W / 2, 204, 23, '#e8dcc4', 'center', 600);
  const totalStars = LEVELS.reduce((sum, lv) => sum + (save.stars[lv.id] || 0), 0);
  const totalBest = LEVELS.reduce((sum, lv) => sum + (save.best[lv.id] || 0), 0);
  for (let i = 0; i < 3; i++) starShape(W / 2 - 80 + i * 80, 292, 44, GOLD);
  shadowText(`${totalStars} / ${LEVELS.length * 3} stars`, W / 2, 372, 40, GOLD);
  text(`Best total score ${totalBest}`, W / 2, 422, 25, INK, 'center', 700);
  // mini gallery of the six pictures
  const cw = 196, gap = 12, x0 = (W - (cw * 6 + gap * 5)) / 2;
  LEVELS.forEach((lv, i) => {
    const x = x0 + i * (cw + gap);
    rr(x, 468, cw, 104, 16, 'rgba(253,246,236,0.92)');
    drawScene(ctx, lv.id, i % 2, x + 7, 475, cw - 14, 66, 11);
    text(lv.name, x + cw / 2, 558, 16.5, '#2b1e57', 'center', 800);
  });
  button(W / 2 - 130, 606, 260, 58, 'Back to the harbor', () => { sfx.click(); screen = 'menu'; },
    { fill: CORAL, col: '#fff', size: 21, stroke: '#ffb3a3' });
}

function drawFloatersAndParticles(dt) {
  for (const p of particles) {
    p.life += dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 420 * dt; p.rot += dt * 6;
    const a = Math.max(0, 1 - p.life / p.ttl);
    ctx.save();
    ctx.translate(p.x, p.y); ctx.rotate(p.rot);
    ctx.globalAlpha = a;
    rr(-p.size / 2, -p.size / 4, p.size, p.size / 2, 2, p.col);
    ctx.restore();
  }
  particles = particles.filter((p) => p.life < p.ttl);
  for (const f of floaters) {
    const left = f.until - timeNow;
    if (left <= 0) continue;
    ctx.globalAlpha = Math.min(1, left / 0.4);
    shadowText(f.text, f.x, f.y - (1.15 - left) * 36, 27, f.col);
    ctx.globalAlpha = 1;
  }
  floaters = floaters.filter((f) => f.until > timeNow);
}

// ------------------------------------------------------------ input
function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * W,
    y: (event.clientY - rect.top) / rect.height * H,
  };
}
function panelAt(px, py) {
  for (let panel = 0; panel < 2; panel++) {
    const r = panelRect(panel);
    if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) return panel;
  }
  return null;
}
canvas.addEventListener('pointermove', (event) => {
  const { x, y } = canvasPos(event);
  const panel = panelAt(x, y);
  hoverPanel = panel === null ? null : { panel, ...toScene(panel, x, y) };
  canvas.style.cursor = buttons.some((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) ? 'pointer' : (panel !== null && screen === 'play' ? 'crosshair' : 'default');
});
canvas.addEventListener('pointerdown', (event) => {
  ensureAudio();
  const { x, y } = canvasPos(event);
  // topmost button wins (later buttons draw above earlier ones)
  for (let i = buttons.length - 1; i >= 0; i--) {
    const b = buttons[i];
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { b.action(); return; }
  }
  if (screen === 'play' && !paused && !overlay) {
    const panel = panelAt(x, y);
    if (panel !== null) {
      const s = toScene(panel, x, y);
      cursor = { panel, x: s.x, y: s.y, visible: false };
      doTap(panel, s.x, s.y);
    }
  }
});
window.addEventListener('keydown', (event) => {
  const key = event.key;
  if (screen === 'menu' && (key === 'Enter' || key === ' ')) { event.preventDefault(); startLevel(save.selected); return; }
  if (screen === 'how' && (key === 'Escape' || key === 'Enter')) { screen = 'menu'; return; }
  if (screen !== 'play') return;
  if (key === 'Escape') {
    if (paused) paused = false;
    else { screen = 'menu'; overlay = null; }
    return;
  }
  if (overlay) {
    if (key === 'Enter') {
      if (overlay === 'win' && run.levelIndex < LEVELS.length - 1) startLevel(run.levelIndex + 1);
      else if (overlay === 'win') { screen = 'complete'; overlay = null; }
      else startLevel(run.levelIndex);
    }
    return;
  }
  if (key === 'p' || key === 'P') { paused = !paused; return; }
  if (paused) return;
  if (key === 'h' || key === 'H') { doHint(); return; }
  if (key === 'r' || key === 'R') { startLevel(run.levelIndex); return; }
  const step = event.shiftKey ? 90 : 34;
  let moved = true;
  if (key === 'ArrowLeft') cursor.x -= step;
  else if (key === 'ArrowRight') cursor.x += step;
  else if (key === 'ArrowUp') cursor.y -= step;
  else if (key === 'ArrowDown') cursor.y += step;
  else if (key === 'Tab') { cursor.panel = 1 - cursor.panel; }
  else moved = false;
  if (moved) {
    event.preventDefault();
    cursor.visible = true;
    cursor.x = Math.max(0, Math.min(SCENE_W, cursor.x));
    cursor.y = Math.max(0, Math.min(SCENE_H, cursor.y));
    return;
  }
  if (key === 'Enter' || key === ' ') {
    event.preventDefault();
    cursor.visible = true;
    doTap(cursor.panel, cursor.x, cursor.y);
  }
});

// ------------------------------------------------------------ shot staging
function stageShot(name) {
  timeNow = 2.5;
  if (name === 'play' || name === 'play2' || name === 'play3' || name === 'end') {
    const config = {
      play: { level: 0, found: ['bird', 'sail', 'buoy'], score: 425, elapsed: 47, hearts: 4, hintsLeft: 2, combo: 1 },
      play2: { level: 2, found: ['moon', 'cat'], score: 275, elapsed: 63, hearts: 5, hintsLeft: 3, combo: 0 },
      play3: { level: 5, found: ['turtle', 'fish', 'gem'], score: 450, elapsed: 58, hearts: 4, hintsLeft: 2, combo: 2 },
      end: { level: 1, found: null, score: 0, elapsed: 96, hearts: 5, hintsLeft: 2, combo: 0 },
    }[name];
    startLevel(config.level);
    run.elapsed = config.elapsed;
    run.hearts = config.hearts;
    run.hintsLeft = config.hintsLeft;
    run.hintsUsed = 3 - config.hintsLeft;
    run.combo = config.combo;
    run.bestCombo = config.combo;
    const level = LEVELS[config.level];
    const ids = config.found || level.diffs.map((d) => d.id);
    for (const id of ids) { run.found.add(id); foundAnim[id] = timeNow - 2; }
    run.score = config.score;
    toast = '';
    if (name === 'end') {
      run.finished = true;
      run.score = 975;
      foundAnim.__win = timeNow - 2;
      finishLevel();
      particles = [];
    } else {
      showToast(`${level.diffs.find((d) => d.id === ids[ids.length - 1]).label} · ${remaining(run)} to go`, 99);
    }
  } else {
    screen = 'menu';
    save.selected = 0;
    save.stars = { harbor: 3, grove: 2 };
  }
}
if (SHOT) stageShot(SHOT);
else if (params.has('level')) {
  const n = Math.max(0, Math.min(LEVELS.length - 1, Number(params.get('level')) || 0));
  startLevel(n);
}

// ------------------------------------------------------------ main loop
function resize() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.width = Math.round(W * scale * (window.devicePixelRatio || 1));
  canvas.height = Math.round(H * scale * (window.devicePixelRatio || 1));
  canvas.style.width = `${Math.round(W * scale)}px`;
  canvas.style.height = `${Math.round(H * scale)}px`;
}
window.addEventListener('resize', resize);
resize();

function frame(now) {
  const dt = Math.min(0.05, (now - lastTick) / 1000);
  lastTick = now;
  if (!SHOT) {
    timeNow += dt;
    if (screen === 'play' && run && !paused && !overlay) {
      if (tick(run, dt)) failLevel('Time ran out. The pictures keep their secrets this time.');
    }
  }
  const scale = canvas.width / W;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  buttons = [];
  if (screen === 'menu') drawMenu();
  else if (screen === 'how') drawHow();
  else if (screen === 'complete') drawComplete();
  else drawPlay();
  drawFloatersAndParticles(SHOT ? 0 : dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
announce('Twin Lanterns. Press Enter to play, or choose a picture.');
