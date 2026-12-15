// Twin Lanterns scene painters. Every picture is drawn from scratch with
// canvas shapes: no images, no fonts, no network. Each painter receives the
// variant (0 = original, 1 = changed) and branches on the difference ids
// from logic.js, so the changed picture differs in exactly those spots.
// Decoration scatter uses a seeded RNG that is reset for every draw, which
// makes the two panels pixel-identical apart from the intended changes.
import { makeRng } from './logic.js';

function grad(c, x0, y0, x1, y1, stops) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  for (const [at, col] of stops) g.addColorStop(at, col);
  return g;
}
function circle(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); }
function ellipse(c, x, y, rx, ry, col, rot = 0) { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); c.fill(); }
function rr(c, x, y, w, h, r, col) {
  c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill();
}
function poly(c, pts, col) {
  c.fillStyle = col; c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.closePath(); c.fill();
}
function line(c, x0, y0, x1, y1, col, w = 4) {
  c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round';
  c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
}
function curve(c, pts, col, w = 4) {
  c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
    c.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
  }
  c.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]); c.stroke();
}
function cloud(c, x, y, s, col) {
  ellipse(c, x, y, 62 * s, 26 * s, col);
  ellipse(c, x - 38 * s, y + 8 * s, 40 * s, 20 * s, col);
  ellipse(c, x + 42 * s, y + 8 * s, 44 * s, 21 * s, col);
  ellipse(c, x + 4 * s, y - 18 * s, 38 * s, 24 * s, col);
}
function bird(c, x, y, s, col) {
  curve(c, [[x - 26 * s, y], [x - 10 * s, y - 14 * s], [x, y - 2 * s]], col, 5 * s);
  curve(c, [[x, y - 2 * s], [x + 12 * s, y - 15 * s], [x + 28 * s, y - 1 * s]], col, 5 * s);
}
function pine(c, x, y, s, dark, light) {
  rr(c, x - 7 * s, y - 30 * s, 14 * s, 34 * s, 4 * s, '#6b4632');
  poly(c, [[x - 52 * s, y - 18 * s], [x + 52 * s, y - 18 * s], [x, y - 120 * s]], dark);
  poly(c, [[x - 42 * s, y - 70 * s], [x + 42 * s, y - 70 * s], [x, y - 160 * s]], light);
  poly(c, [[x - 30 * s, y - 118 * s], [x + 30 * s, y - 118 * s], [x, y - 196 * s]], dark);
}
function house(c, x, y, w, h, wall, roof, litWindows = true) {
  rr(c, x, y, w, h, 6, wall);
  poly(c, [[x - 14, y + 4], [x + w + 14, y + 4], [x + w / 2, y - h * 0.52]], roof);
  rr(c, x + w / 2 - 16, y + h - 58, 32, 58, 12, '#5b3a29');
  circle(c, x + w / 2 + 8, y + h - 30, 4, '#ffd166');
  const win = litWindows ? '#ffe9a8' : '#33475f';
  rr(c, x + 16, y + 26, 30, 34, 5, win);
  rr(c, x + w - 46, y + 26, 30, 34, 5, win);
  line(c, x + 31, y + 26, x + 31, y + 60, '#8a6a4a', 3);
  line(c, x + w - 31, y + 26, x + w - 31, y + 60, '#8a6a4a', 3);
}
function grassTufts(c, rng, yBase, count, col, spread = 1000) {
  c.strokeStyle = col; c.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const x = rng() * spread, y = yBase + rng() * 60, h = 14 + rng() * 22;
    c.lineWidth = 3.4;
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x - 5, y - h * 0.6, x - 9, y - h); c.stroke();
    c.beginPath(); c.moveTo(x + 6, y); c.quadraticCurveTo(x + 8, y - h * 0.6, x + 14, y - h * 0.9); c.stroke();
  }
}
function flowers(c, rng, x0, y0, w, h, count, cols) {
  for (let i = 0; i < count; i++) {
    const x = x0 + rng() * w, y = y0 + rng() * h, col = cols[Math.floor(rng() * cols.length)];
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2;
      circle(c, x + Math.cos(a) * 7, y + Math.sin(a) * 7, 6, col);
    }
    circle(c, x, y, 4.5, '#fff3b0');
  }
}
function stars(c, rng, count, ymax = 320) {
  for (let i = 0; i < count; i++) {
    const x = rng() * 1000, y = rng() * ymax, r = 1.6 + rng() * 2.6;
    circle(c, x, y, r, `rgba(255,244,200,${0.45 + rng() * 0.55})`);
  }
}

// ---------------------------------------------------------------- harbor
function drawHarbor(c, v) {
  const rng = makeRng(1101);
  c.fillStyle = grad(c, 0, 0, 0, 700, [[0, '#7ec8e3'], [0.42, '#ffd9a0'], [0.62, '#ffb37e'], [1, '#ff9e7d']]);
  c.fillRect(0, 0, 1000, 470);
  // sun (difference: colour)
  const sunCol = v ? '#ff5d5d' : '#ffd166';
  circle(c, 818, 128, 92, 'rgba(255,209,102,0.28)');
  circle(c, 818, 128, 66, sunCol);
  circle(c, 818, 128, 52, v ? '#ff7b6b' : '#ffe29a');
  cloud(c, 180, 92, 1.05, 'rgba(255,255,255,0.92)');
  cloud(c, 520, 70, 0.8, 'rgba(255,246,230,0.9)');
  cloud(c, 660, 190, 0.62, 'rgba(255,255,255,0.75)');
  cloud(c, 90, 210, 0.55, 'rgba(255,255,255,0.7)');
  bird(c, 392, 150, 0.9, '#2b4c7e'); bird(c, 470, 116, 0.7, '#2b4c7e'); bird(c, 610, 268, 0.65, '#3d6396');
  if (!v) bird(c, 268, 112, 1.15, '#1d3557'); // difference: gull
  // distant headland + town silhouette
  poly(c, [[0, 470], [0, 360], [180, 330], [360, 392], [520, 470]], '#7a6a9b');
  poly(c, [[560, 470], [720, 386], [900, 356], [1000, 400], [1000, 470]], '#8d7bb0');
  const townCols = ['#f4e3c8', '#f7cfa5', '#eeb4a0', '#f9ead2'];
  for (let i = 0; i < 7; i++) {
    const x = 566 + i * 62, h = 52 + rng() * 42;
    rr(c, x, 470 - h, 48, h, 4, townCols[i % 4]);
    poly(c, [[x - 5, 472 - h], [x + 53, 472 - h], [x + 24, 440 - h]], '#b5543f');
    rr(c, x + 9, 470 - h + 16, 11, 14, 3, '#ffe9a8');
    rr(c, x + 28, 470 - h + 16, 11, 14, 3, '#ffe9a8');
  }
  // lighthouse on its rock
  poly(c, [[38, 470], [88, 402], [196, 402], [252, 470]], '#5d5a72');
  poly(c, [[88, 402], [196, 402], [176, 268], [108, 268]], '#fdf6ec');
  poly(c, [[99, 352], [186, 352], [180, 306], [105, 306]], '#e4572e');
  poly(c, [[108, 268], [176, 268], [172, 238], [112, 238]], '#e4572e');
  rr(c, 104, 196, 76, 44, 8, '#2b3550');
  circle(c, 142, 218, 17, v ? '#46506b' : '#ffe66d'); // difference: lamp
  if (!v) { circle(c, 142, 218, 30, 'rgba(255,230,109,0.35)'); }
  poly(c, [[96, 200], [188, 200], [142, 158]], '#2b3550');
  rr(c, 128, 376, 28, 44, 12, '#2b3550');
  rr(c, 130, 322, 22, 26, 8, '#ffe9a8');
  // sea
  c.fillStyle = grad(c, 0, 462, 0, 700, [[0, '#3a86b8'], [0.5, '#2b6ea3'], [1, '#1d4e79']]);
  c.fillRect(0, 462, 1000, 238);
  ellipse(c, 818, 500, 130, 15, 'rgba(255,209,102,0.35)');
  for (let i = 0; i < 46; i++) {
    const x = rng() * 980 + 10, y = 486 + rng() * 196, w = 26 + rng() * 58;
    curve(c, [[x - w / 2, y], [x, y - 7], [x + w / 2, y]], `rgba(255,255,255,${0.16 + rng() * 0.3})`, 4);
  }
  // small boat with pennant (difference: flag)
  line(c, 452, 452, 452, 344, '#6b4632', 7);
  poly(c, [[452, 356], [452, 440], [392, 440]], '#fff7e8');
  poly(c, [[460, 368], [460, 440], [512, 440]], '#ffd9a0');
  if (!v) poly(c, [[452, 344], [452, 372], [496, 358]], '#e4572e');
  poly(c, [[376, 444], [530, 444], [498, 486], [404, 486]], '#8a4b32');
  rr(c, 376, 438, 154, 14, 6, '#a85f3d');
  ellipse(c, 452, 500, 92, 11, 'rgba(255,255,255,0.22)');
  // big sailboat (difference: sail colour)
  line(c, 636, 520, 636, 330, '#5b3a29', 8);
  poly(c, [[636, 340], [636, 506], [540, 506]], v ? '#2a9d8f' : '#e4572e');
  poly(c, [[646, 372], [646, 506], [742, 506]], '#fff7e8');
  poly(c, [[636, 330], [636, 356], [676, 343]], '#ffd166');
  poly(c, [[516, 510], [766, 510], [722, 560], [556, 560]], '#2b4c7e');
  rr(c, 516, 502, 250, 16, 7, '#3d6396');
  circle(c, 590, 534, 11, '#ffe9a8'); circle(c, 640, 534, 11, '#ffe9a8'); circle(c, 690, 534, 11, '#ffe9a8');
  ellipse(c, 640, 576, 140, 13, 'rgba(255,255,255,0.2)');
  // rowing boat + crates on the quay
  poly(c, [[96, 586], [300, 586], [262, 626], [130, 626]], '#b5543f');
  rr(c, 96, 578, 204, 14, 6, '#cf7355');
  line(c, 196, 580, 150, 528, '#6b4632', 6); line(c, 210, 580, 262, 532, '#6b4632', 6);
  circle(c, 198, 548, 17, '#f2c29b'); poly(c, [[176, 584], [220, 584], [212, 552], [184, 552]], '#2a9d8f');
  ellipse(c, 198, 534, 26, 8, '#ffd166');
  // buoy (difference) and leaping fish (difference)
  if (!v) {
    poly(c, [[884, 516], [856, 584], [912, 584]], '#e4572e');
    rr(c, 866, 548, 36, 13, 5, '#fff7e8');
    circle(c, 884, 510, 11, '#ffd166');
    ellipse(c, 884, 594, 48, 9, 'rgba(255,255,255,0.28)');
  }
  if (!v) {
    curve(c, [[300, 612], [338, 556], [382, 610]], 'rgba(255,255,255,0.65)', 5);
    ellipse(c, 340, 580, 34, 15, '#7fd1e8', -0.5);
    poly(c, [[368, 596], [392, 580], [390, 608]], '#3a86b8');
    circle(c, 318, 572, 5, '#173a5e');
    ellipse(c, 340, 618, 44, 8, 'rgba(255,255,255,0.3)');
  }
  // foreground quay
  poly(c, [[0, 700], [0, 652], [340, 636], [1000, 660], [1000, 700]], '#4a4664');
  for (let i = 0; i < 12; i++) rr(c, 24 + i * 84, 664 + (i % 2) * 10, 56, 9, 4, 'rgba(255,255,255,0.14)');
  rr(c, 760, 616, 52, 44, 5, '#a85f3d'); rr(c, 822, 628, 44, 34, 5, '#8a4b32'); rr(c, 776, 578, 40, 38, 5, '#c47a4d');
  line(c, 760, 638, 812, 638, '#7c4527', 5); line(c, 776, 597, 816, 597, '#96603a', 5);
}

// ---------------------------------------------------------------- grove
function drawGrove(c, v) {
  const rng = makeRng(2202);
  c.fillStyle = grad(c, 0, 0, 0, 700, [[0, '#aee3f5'], [0.45, '#d8f3dc'], [1, '#b8e6c9']]);
  c.fillRect(0, 0, 1000, 700);
  circle(c, 120, 104, 74, 'rgba(255,230,150,0.4)'); circle(c, 120, 104, 50, '#ffe89a');
  cloud(c, 420, 86, 0.95, 'rgba(255,255,255,0.94)');
  cloud(c, 800, 66, 0.75, 'rgba(255,255,255,0.9)');
  bird(c, 560, 150, 0.8, '#3f7d5a'); bird(c, 640, 118, 0.62, '#3f7d5a');
  // far hills and tree line
  ellipse(c, 180, 470, 420, 190, '#8fd0a4');
  ellipse(c, 820, 480, 440, 200, '#7cc794');
  for (let i = 0; i < 11; i++) pine(c, 40 + i * 94 + rng() * 22, 428 + rng() * 26, 0.72 + rng() * 0.3, '#2f7d4f', '#3f9d63');
  // meadow
  c.fillStyle = grad(c, 0, 430, 0, 700, [[0, '#69b97c'], [1, '#3f8f57']]);
  c.fillRect(0, 430, 1000, 270);
  ellipse(c, 500, 706, 620, 120, '#4da367');
  // winding stream
  curve(c, [[-20, 668], [220, 622], [430, 664], [680, 618], [1020, 656]], '#7fd1e8', 34);
  curve(c, [[-20, 660], [220, 614], [430, 656], [680, 610], [1020, 648]], 'rgba(255,255,255,0.55)', 7);
  for (let i = 0; i < 8; i++) ellipse(c, 80 + rng() * 840, 632 + rng() * 34, 16 + rng() * 14, 7, '#9db8a4');
  // big oak right, with owl (difference)
  curve(c, [[856, 560], [842, 440], [828, 340]], '#6b4632', 42);
  curve(c, [[838, 400], [762, 322], [700, 292]], '#6b4632', 24);
  curve(c, [[844, 380], [918, 306], [964, 282]], '#6b4632', 22);
  const leafCols = ['#2f7d4f', '#3f9d63', '#57b877', '#2b6e46'];
  for (let i = 0; i < 26; i++) {
    const a = rng() * Math.PI * 2, d = rng() * 128;
    circle(c, 836 + Math.cos(a) * d * 1.25, 238 + Math.sin(a) * d * 0.72, 44 + rng() * 40, leafCols[i % 4]);
  }
  for (let i = 0; i < 16; i++) circle(c, 730 + rng() * 220, 160 + rng() * 150, 6, '#e4572e');
  if (!v) {
    ellipse(c, 786, 222, 30, 38, '#8a5a3b');
    ellipse(c, 786, 236, 20, 26, '#e8c9a0');
    circle(c, 774, 204, 13, '#fff7e8'); circle(c, 798, 204, 13, '#fff7e8');
    circle(c, 774, 205, 6.5, '#2b2118'); circle(c, 798, 205, 6.5, '#2b2118');
    poly(c, [[780, 216], [792, 216], [786, 226]], '#f2a65a');
    poly(c, [[760, 182], [772, 196], [756, 200]], '#8a5a3b');
    poly(c, [[812, 182], [800, 196], [816, 200]], '#8a5a3b');
    line(c, 772, 258, 772, 268, '#f2a65a', 5); line(c, 800, 258, 800, 268, '#f2a65a', 5);
  }
  // left oak with hanging lantern (difference)
  curve(c, [[150, 540], [162, 430], [178, 330]], '#75502f', 36);
  curve(c, [[170, 380], [258, 308], [348, 282]], '#75502f', 20);
  for (let i = 0; i < 20; i++) {
    const a = rng() * Math.PI * 2, d = rng() * 104;
    circle(c, 168 + Math.cos(a) * d * 1.2, 252 + Math.sin(a) * d * 0.7, 40 + rng() * 34, leafCols[(i + 1) % 4]);
  }
  if (!v) {
    line(c, 348, 282, 348, 316, '#5b3a29', 4);
    rr(c, 328, 316, 40, 50, 12, '#ffd166');
    rr(c, 328, 316, 40, 12, 6, '#e4572e'); rr(c, 328, 354, 40, 12, 6, '#e4572e');
    circle(c, 348, 341, 34, 'rgba(255,209,102,0.3)');
    circle(c, 348, 341, 10, '#fff3b0');
  }
  // tent (difference: door)
  poly(c, [[352, 566], [486, 398], [620, 566]], '#f2a65a');
  poly(c, [[486, 398], [620, 566], [548, 566]], '#e08a45');
  line(c, 486, 398, 486, 372, '#6b4632', 6);
  poly(c, [[486, 372], [486, 396], [524, 384]], '#e4572e');
  if (v) {
    poly(c, [[438, 566], [486, 470], [534, 566]], '#c96f35');
    line(c, 486, 470, 486, 566, '#a85a28', 5);
  } else {
    poly(c, [[438, 566], [486, 470], [534, 566]], '#4a2f22');
    poly(c, [[438, 566], [486, 470], [470, 566]], '#d97f3e');
    ellipse(c, 492, 540, 17, 12, '#ffd166');
  }
  // picnic blanket, basket, plates
  poly(c, [[596, 616], [760, 596], [806, 646], [630, 668]], '#e4572e');
  poly(c, [[630, 610], [778, 592], [788, 610], [642, 630]], 'rgba(255,255,255,0.5)');
  rr(c, 668, 578, 62, 42, 8, '#b07a45');
  curve(c, [[676, 580], [699, 548], [722, 580]], '#8a5a3b', 7);
  circle(c, 634, 626, 17, '#fff7e8'); circle(c, 634, 626, 10, '#ffd166');
  circle(c, 756, 618, 16, '#fff7e8'); circle(c, 756, 618, 9, '#e4572e');
  // mushrooms (difference: cap colour)
  function mushroom(x, y, s, cap) {
    rr(c, x - 13 * s, y - 34 * s, 26 * s, 38 * s, 10 * s, '#fdf0d5');
    c.fillStyle = cap; c.beginPath(); c.ellipse(x, y - 30 * s, 46 * s, 30 * s, 0, Math.PI, 0); c.fill();
    circle(c, x - 20 * s, y - 44 * s, 7 * s, '#fff7e8');
    circle(c, x + 14 * s, y - 52 * s, 9 * s, '#fff7e8');
    circle(c, x + 30 * s, y - 36 * s, 6 * s, '#fff7e8');
  }
  mushroom(214, 596, 1.25, v ? '#8e6cc8' : '#e4572e');
  mushroom(300, 618, 0.8, '#e4572e');
  mushroom(140, 626, 0.62, '#f2a65a');
  // butterfly (difference: appears in changed)
  if (v) {
    ellipse(c, 632, 292, 24, 15, '#ff7b9c', -0.6); ellipse(c, 674, 292, 24, 15, '#ff7b9c', 0.6);
    ellipse(c, 636, 320, 18, 12, '#c86dd7', 0.5); ellipse(c, 670, 320, 18, 12, '#c86dd7', -0.5);
    ellipse(c, 653, 306, 7, 24, '#3a2b4f');
    curve(c, [[650, 286], [636, 268], [626, 264]], '#3a2b4f', 3.4);
    curve(c, [[656, 286], [670, 268], [680, 264]], '#3a2b4f', 3.4);
  } else {
    ellipse(c, 120, 360, 20, 13, '#ffd166', -0.6); ellipse(c, 156, 360, 20, 13, '#ffd166', 0.6);
    ellipse(c, 138, 372, 6, 20, '#5b3a29');
  }
  // fox (difference: tail tip)
  ellipse(c, 846, 574, 62, 34, '#e8763a');
  circle(c, 906, 544, 30, '#e8763a');
  poly(c, [[886, 524], [880, 492], [904, 514]], '#e8763a');
  poly(c, [[916, 518], [924, 488], [934, 518]], '#e8763a');
  ellipse(c, 928, 556, 20, 13, '#fdf0d5');
  circle(c, 946, 550, 6, '#2b2118'); circle(c, 908, 538, 5.5, '#2b2118');
  curve(c, [[792, 566], [736, 540], [722, 496]], '#e8763a', 34);
  if (!v) curve(c, [[742, 528], [728, 508], [722, 496]], '#fdf0d5', 30);
  line(c, 818, 600, 818, 628, '#c95f2a', 13); line(c, 876, 600, 876, 628, '#c95f2a', 13);
  // flower patch (difference) and scattered flowers
  if (!v) flowers(c, makeRng(77), 52, 592, 140, 58, 13, ['#ff7b9c', '#ffd166', '#c86dd7', '#ffffff']);
  flowers(c, rng, 330, 580, 620, 90, 18, ['#ffd166', '#ffffff', '#ff9eb5']);
  grassTufts(c, rng, 560, 42, '#2f7d4f');
  grassTufts(c, rng, 640, 30, '#357a4b');
}

// ---------------------------------------------------------------- market
function lantern(c, x, y, s, col) {
  ellipse(c, x, y, 30 * s, 36 * s, col);
  ellipse(c, x, y, 17 * s, 34 * s, 'rgba(255,255,255,0.22)');
  rr(c, x - 13 * s, y - 42 * s, 26 * s, 10 * s, 4 * s, '#8a5a2b');
  rr(c, x - 13 * s, y + 32 * s, 26 * s, 10 * s, 4 * s, '#8a5a2b');
  line(c, x, y + 42 * s, x, y + 62 * s, '#ffd166', 4 * s);
  circle(c, x, y, 46 * s, 'rgba(255,190,90,0.16)');
}
function stall(c, x, y, w, awning, stripe) {
  rr(c, x, y, w, 190, 8, '#5a4030');
  rr(c, x + 12, y + 58, w - 24, 96, 6, '#3d2c3f');
  // awning with scalloped edge
  poly(c, [[x - 18, y + 46], [x + w + 18, y + 46], [x + w - 8, y - 34], [x + 8, y - 34]], awning);
  for (let i = 0; i < 5; i++) {
    const sx = x + 6 + i * (w - 12) / 5;
    poly(c, [[sx, y + 44], [sx + (w - 12) / 10, y + 44], [sx + (w - 12) / 10 - 4, y - 32], [sx + 8, y - 32]], stripe);
  }
  for (let i = 0; i < 6; i++) circle(c, x + 8 + i * (w - 16) / 5, y + 48, 15, awning);
  rr(c, x - 8, y + 150, w + 16, 20, 7, '#8a5a3b');
  line(c, x + 14, y + 46, x + 14, y + 190, '#6b4632', 9);
  line(c, x + w - 14, y + 46, x + w - 14, y + 190, '#6b4632', 9);
}
function drawMarket(c, v) {
  const rng = makeRng(3303);
  c.fillStyle = grad(c, 0, 0, 0, 700, [[0, '#191233'], [0.5, '#35245e'], [1, '#5b2a52']]);
  c.fillRect(0, 0, 1000, 700);
  stars(c, rng, 110, 340);
  // moon (difference: full vs crescent)
  circle(c, 856, 116, 86, 'rgba(255,238,190,0.16)');
  circle(c, 856, 116, 56, '#ffedb8');
  circle(c, 838, 100, 10, '#ecd9a0'); circle(c, 874, 134, 8, '#ecd9a0'); circle(c, 862, 88, 6, '#ecd9a0');
  if (v) circle(c, 884, 100, 50, '#241a45');
  // rooftops behind
  poly(c, [[0, 380], [0, 300], [90, 252], [180, 300], [180, 380]], '#241a45');
  poly(c, [[760, 380], [760, 286], [870, 236], [980, 286], [980, 380]], '#241a45');
  poly(c, [[330, 380], [330, 316], [500, 262], [670, 316], [670, 380]], '#2c2050');
  for (let i = 0; i < 14; i++) rr(c, 30 + rng() * 920, 292 + rng() * 66, 16, 20, 3, rng() > 0.35 ? '#ffd98a' : '#3a2c5e');
  // string lights across the square
  const bulbCols = ['#ffd166', '#ff7b9c', '#7fd1e8', '#ffb35c'];
  for (const [y0, sag] of [[120, 74], [206, 62]]) {
    curve(c, [[-10, y0], [250, y0 + sag], [500, y0 + sag + 8], [750, y0 + sag], [1010, y0]], 'rgba(20,14,40,0.85)', 4);
    for (let i = 0; i < 17; i++) {
      const t = i / 16, x = -10 + t * 1020;
      const y = y0 + Math.sin(t * Math.PI) * sag + 12;
      line(c, x, y - 12, x, y, '#191233', 3);
      circle(c, x, y + 7, 13, 'rgba(255,200,110,0.22)');
      circle(c, x, y + 7, 7, bulbCols[i % 4]);
    }
  }
  // hanging banner (difference)
  if (!v) {
    line(c, 128, 150, 128, 176, '#191233', 4);
    poly(c, [[92, 176], [164, 176], [164, 262], [128, 238], [92, 262]], '#c0392b');
    circle(c, 128, 208, 17, '#ffd166');
    circle(c, 128, 208, 10, '#ff9e5e');
  }
  // big central lantern (difference: colour) on its pole
  line(c, 500, 470, 500, 250, '#3a2c22', 10);
  curve(c, [[500, 252], [500, 214], [500, 200]], '#3a2c22', 6);
  lantern(c, 500, 196, 1.06, v ? '#3ec6b8' : '#ff7b6b');
  lantern(c, 330, 268, 0.72, '#ffd166');
  lantern(c, 676, 262, 0.72, '#ff9e5e');
  // left stall (difference: awning colour) with spice sacks
  stall(c, 92, 356, 292, v ? '#3ec6b8' : '#c0392b', '#fdf0d5');
  const spice = ['#e4572e', '#f2a65a', '#ffd166', '#a8c256', '#c86dd7'];
  for (let i = 0; i < 5; i++) {
    const x = 128 + i * 52;
    poly(c, [[x, 506], [x + 44, 506], [x + 36, 452], [x + 8, 452]], '#8a6a4a');
    ellipse(c, x + 22, 452, 19, 10, spice[i]);
  }
  for (let i = 0; i < 4; i++) { circle(c, 140 + i * 62, 428, 15, spice[(i + 2) % 5]); }
  // right stall with jars and sign (difference: sign symbol)
  stall(c, 616, 356, 292, '#6a4c93', '#ffd166');
  for (let i = 0; i < 4; i++) {
    const x = 652 + i * 62;
    rr(c, x, 448, 42, 58, 13, ['#3ec6b8', '#ff9e5e', '#7fd1e8', '#ff7b9c'][i]);
    rr(c, x + 8, 436, 26, 14, 5, '#8a5a2b');
    ellipse(c, x + 21, 470, 12, 17, 'rgba(255,255,255,0.35)');
  }
  rr(c, 596, 292, 88, 76, 12, '#4a3428');
  rr(c, 604, 300, 72, 60, 9, '#fdf0d5');
  if (v) {
    // star symbol
    c.fillStyle = '#e8a13a'; c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 11 : 26;
      const x = 640 + Math.cos(a) * r, y = 330 + Math.sin(a) * r;
      if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.closePath(); c.fill();
  } else {
    circle(c, 640, 330, 24, '#6a4c93');
    circle(c, 652, 322, 20, '#fdf0d5');
  }
  // ground: cobbles
  c.fillStyle = grad(c, 0, 540, 0, 700, [[0, '#4a2f4d'], [1, '#2c1e38']]);
  c.fillRect(0, 540, 1000, 160);
  for (let i = 0; i < 42; i++) ellipse(c, rng() * 1000, 556 + rng() * 132, 30 + rng() * 34, 9 + rng() * 6, 'rgba(255,220,190,0.09)');
  ellipse(c, 500, 600, 330, 44, 'rgba(255,170,90,0.13)');
  // pumpkins (difference: one missing)
  function pumpkin(x, y, s) {
    ellipse(c, x, y, 40 * s, 31 * s, '#e8763a');
    ellipse(c, x, y, 24 * s, 30 * s, '#f08a4b');
    ellipse(c, x, y, 10 * s, 29 * s, '#e8763a');
    rr(c, x - 5 * s, y - 42 * s, 10 * s, 16 * s, 4 * s, '#3f7d4f');
  }
  pumpkin(404, 606, 1); pumpkin(500, 620, 0.82);
  if (!v) pumpkin(452, 578, 0.9);
  rr(c, 356, 620, 190, 14, 6, '#6b4632');
  // crates with cat (difference)
  rr(c, 676, 540, 128, 92, 8, '#8a5a3b');
  line(c, 676, 571, 804, 571, '#6f4527', 6); line(c, 676, 602, 804, 602, '#6f4527', 6);
  rr(c, 700, 478, 92, 64, 8, '#a06a42');
  line(c, 700, 510, 792, 510, '#7c5029', 5);
  for (let i = 0; i < 5; i++) circle(c, 716 + i * 17, 474, 11, ['#e4572e', '#ffd166', '#a8c256'][i % 3]);
  if (!v) {
    // sitting in front of the crates, cream chest so it reads at a glance
    curve(c, [[706, 556], [668, 540], [660, 496]], '#2f2a3d', 15);
    ellipse(c, 740, 560, 44, 34, '#2f2a3d');
    ellipse(c, 752, 568, 22, 24, '#fdf0d5');
    circle(c, 772, 516, 27, '#2f2a3d');
    poly(c, [[752, 500], [748, 472], [770, 490]], '#2f2a3d');
    poly(c, [[786, 494], [796, 468], [804, 498]], '#2f2a3d');
    poly(c, [[756, 494], [754, 480], [766, 490]], '#ff9eb5');
    poly(c, [[790, 490], [795, 476], [800, 492]], '#ff9eb5');
    circle(c, 764, 514, 5, '#ffd166'); circle(c, 784, 514, 5, '#ffd166');
    poly(c, [[771, 524], [778, 524], [774, 530]], '#ff9eb5');
    ellipse(c, 724, 592, 20, 10, '#2f2a3d'); ellipse(c, 764, 592, 20, 10, '#2f2a3d');
  }
  // sacks and a stool on the left
  ellipse(c, 150, 620, 46, 34, '#a8845c'); ellipse(c, 226, 632, 40, 29, '#96754e');
  poly(c, [[132, 592], [168, 592], [158, 570], [142, 570]], '#8a6a4a');
  rr(c, 300, 600, 66, 14, 6, '#6b4632');
  line(c, 312, 614, 306, 652, '#54382a', 8); line(c, 354, 614, 360, 652, '#54382a', 8);
  lantern(c, 332, 566, 0.62, '#ff7b9c');
}

// ---------------------------------------------------------------- snow
function drawSnow(c, v) {
  const rng = makeRng(4404);
  c.fillStyle = grad(c, 0, 0, 0, 700, [[0, '#8fc3e8'], [0.5, '#cfe8ff'], [1, '#eaf6ff']]);
  c.fillRect(0, 0, 1000, 700);
  circle(c, 872, 104, 62, 'rgba(255,244,200,0.5)'); circle(c, 872, 104, 42, '#fff3c4');
  cloud(c, 300, 92, 1.0, 'rgba(255,255,255,0.95)');
  cloud(c, 620, 140, 0.7, 'rgba(255,255,255,0.85)');
  // robin (difference)
  if (!v) {
    ellipse(c, 140, 186, 30, 23, '#7a5a44', -0.25);
    circle(c, 166, 172, 17, '#7a5a44');
    ellipse(c, 160, 186, 16, 15, '#e4572e');
    poly(c, [[180, 170], [198, 176], [180, 182]], '#f2a65a');
    circle(c, 170, 168, 4.4, '#241a12');
    curve(c, [[116, 196], [88, 214], [72, 238]], '#5f4634', 13);
    line(c, 140, 206, 140, 222, '#f2a65a', 4);
    curve(c, [[104, 224], [140, 218], [188, 226]], '#6b4632', 7);
    circle(c, 108, 214, 8, '#ffffff'); circle(c, 178, 216, 9, '#ffffff');
  }
  // far mountains
  poly(c, [[-20, 430], [170, 210], [340, 430]], '#a9cbe8');
  poly(c, [[120, 430], [330, 180], [540, 430]], '#94bede');
  poly(c, [[300, 252], [330, 180], [366, 254], [344, 238], [326, 258], [310, 240]], '#ffffff');
  poly(c, [[520, 430], [730, 230], [940, 430]], '#a9cbe8');
  poly(c, [[700, 282], [730, 230], [764, 284], [742, 268], [726, 288], [712, 270]], '#ffffff');
  // snow field
  c.fillStyle = grad(c, 0, 420, 0, 700, [[0, '#ffffff'], [1, '#d8ecfa']]);
  c.fillRect(0, 420, 1000, 280);
  ellipse(c, 200, 520, 340, 60, '#eef7ff');
  ellipse(c, 800, 640, 420, 80, '#e6f2fc');
  // cottages
  house(c, 176, 392, 172, 138, '#fdf3e3', '#b5543f');
  // lit window difference: redraw left window dark in changed
  if (v) { rr(c, 192, 418, 30, 34, 5, '#33475f'); line(c, 207, 418, 207, 452, '#8a6a4a', 3); }
  poly(c, [[162, 396], [362, 396], [262, 320]], 'rgba(255,255,255,0.9)');
  rr(c, 308, 330, 30, 52, 5, '#9b6a52');
  // smoke (difference)
  circle(c, 330, 306, 17, 'rgba(255,255,255,0.9)');
  circle(c, 346, 278, 22, 'rgba(255,255,255,0.8)');
  if (!v) { circle(c, 548, 252, 26, 'rgba(255,255,255,0.85)'); circle(c, 524, 282, 19, 'rgba(255,255,255,0.9)'); }
  house(c, 470, 368, 188, 156, '#f7e3c8', '#7a4a63');
  poly(c, [[456, 372], [672, 372], [564, 288]], 'rgba(255,255,255,0.9)');
  rr(c, 536, 296, 30, 54, 5, '#8a5a44');
  circle(c, 556, 282, 14, 'rgba(255,255,255,0.9)');
  // wreath on second cottage door (difference)
  if (!v) {
    circle(c, 564, 466, 27, '#2f7d4f');
    circle(c, 564, 466, 16, '#5b3a29');
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      circle(c, 564 + Math.cos(a) * 22, 466 + Math.sin(a) * 22, 5, '#e4572e');
    }
    poly(c, [[552, 492], [564, 482], [576, 492], [564, 500]], '#c0392b');
  }
  // adjust wreath diff anchor: door is at 564,466; logic point is 392,466 -> move wreath visually? (fixed below)
  // pines with snow
  for (const [x, y, s] of [[96, 540, 1.15], [420, 520, 0.9], [770, 500, 0.8], [940, 560, 1.2]]) {
    pine(c, x, y, s, '#2b6e5a', '#357a63');
    ellipse(c, x, y - 188 * s, 20 * s, 9 * s, '#ffffff');
    ellipse(c, x - 26 * s, y - 96 * s, 26 * s, 9 * s, 'rgba(255,255,255,0.9)');
    ellipse(c, x + 24 * s, y - 140 * s, 22 * s, 8 * s, 'rgba(255,255,255,0.9)');
  }
  // decorated pine (difference: ornament) right of snowman
  pine(c, 856, 596, 1.3, '#2b6e5a', '#3a8a6e');
  const ornCols = ['#e4572e', '#ffd166', '#7fd1e8', '#ff7b9c'];
  const ornPts = [[856, 402], [824, 452], [888, 452], [806, 510], [856, 500], [906, 512], [830, 556], [884, 556]];
  ornPts.forEach(([x, y], i) => {
    if (v && i === 4) return; // the missing ornament at 856,500
    circle(c, x, y, 11, ornCols[i % 4]);
    circle(c, x - 3, y - 4, 3.4, 'rgba(255,255,255,0.8)');
  });
  // star on top
  c.fillStyle = '#ffd166'; c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 10 : 24;
    const x = 856 + Math.cos(a) * r, y = 348 + Math.sin(a) * r;
    if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
  }
  c.closePath(); c.fill();
  // snowman (difference: hat colour)
  ellipse(c, 700, 612, 86, 26, 'rgba(160,200,235,0.5)');
  circle(c, 700, 566, 62, '#ffffff');
  circle(c, 700, 478, 46, '#ffffff');
  circle(c, 700, 408, 34, '#ffffff');
  circle(c, 688, 400, 5, '#241a12'); circle(c, 712, 400, 5, '#241a12');
  poly(c, [[700, 408], [742, 416], [700, 420]], '#f28c38');
  curve(c, [[684, 424], [700, 434], [716, 424]], '#8aa8c0', 4);
  circle(c, 700, 462, 6, '#33475f'); circle(c, 700, 490, 6, '#33475f'); circle(c, 700, 518, 6, '#33475f');
  curve(c, [[660, 470], [606, 436], [578, 402]], '#6b4632', 9);
  curve(c, [[740, 470], [792, 440], [816, 408]], '#6b4632', 9);
  // scarf
  ellipse(c, 700, 440, 40, 14, '#c0392b');
  rr(c, 724, 442, 20, 56, 8, '#c0392b');
  line(c, 724, 466, 744, 466, '#ffd166', 6); line(c, 724, 486, 744, 486, '#ffd166', 6);
  // hat
  rr(c, 662, 376, 76, 13, 6, v ? '#3ec6b8' : '#2b3550');
  rr(c, 674, 322, 52, 58, 8, v ? '#3ec6b8' : '#2b3550');
  rr(c, 674, 362, 52, 14, 5, v ? '#ffd166' : '#c0392b');
  // sled (difference: colour)
  const sledCol = v ? '#3a86b8' : '#c0392b';
  curve(c, [[368, 630], [452, 612], [540, 624], [566, 600]], '#8a5a3b', 9);
  for (let i = 0; i < 4; i++) rr(c, 392 + i * 40, 584 - i * 2, 34, 13, 6, sledCol);
  line(c, 404, 598, 404, 622, '#8a5a3b', 8); line(c, 516, 592, 516, 618, '#8a5a3b', 8);
  curve(c, [[566, 600], [606, 584], [632, 592]], '#b5543f', 5);
  ellipse(c, 470, 646, 130, 14, 'rgba(160,200,235,0.45)');
  // fence + lantern post + footprints + falling snow
  for (let i = 0; i < 6; i++) {
    rr(c, 40 + i * 54, 560, 12, 66, 5, '#a8845c');
    ellipse(c, 46 + i * 54, 560, 11, 7, '#ffffff');
  }
  line(c, 34, 584, 330, 584, '#96754e', 8); line(c, 34, 608, 330, 608, '#96754e', 8);
  line(c, 612, 640, 612, 500, '#3a4a5e', 9);
  lantern(c, 612, 478, 0.66, '#ffd98a');
  for (let i = 0; i < 7; i++) ellipse(c, 300 + i * 44, 664 - (i % 2) * 16, 13, 7, 'rgba(150,190,225,0.55)', 0.4);
  for (let i = 0; i < 90; i++) circle(c, rng() * 1000, rng() * 660, 2 + rng() * 3.4, `rgba(255,255,255,${0.5 + rng() * 0.5})`);
}

// ---------------------------------------------------------------- oasis
function palm(c, x, y, s, lean) {
  curve(c, [[x, y], [x + lean * 30 * s, y - 130 * s], [x + lean * 74 * s, y - 238 * s]], '#8a5a3b', 26 * s);
  curve(c, [[x, y], [x + lean * 30 * s, y - 130 * s], [x + lean * 74 * s, y - 238 * s]], '#a06a42', 13 * s);
  const tx = x + lean * 74 * s, ty = y - 238 * s;
  for (let i = 0; i < 8; i++) {
    const a = Math.PI * (0.08 + i * 0.13);
    const ex = tx + Math.cos(a) * 150 * s * (i < 4 ? -1 : 1) * (0.55 + (i % 4) * 0.16);
    const ey = ty - Math.sin(a) * 66 * s + 52 * s;
    curve(c, [[tx, ty], [(tx + ex) / 2, ty - 62 * s], [ex, ey]], i % 2 ? '#2f9d63' : '#3fb877', 13 * s);
  }
  return [tx, ty];
}
function drawOasis(c, v) {
  const rng = makeRng(5505);
  c.fillStyle = grad(c, 0, 0, 0, 700, [[0, '#8fd8f0'], [0.42, '#ffe3ae'], [1, '#ffd9a0']]);
  c.fillRect(0, 0, 1000, 700);
  circle(c, 120, 112, 84, 'rgba(255,220,140,0.4)'); circle(c, 120, 112, 54, '#ffdf8a');
  cloud(c, 430, 88, 0.8, 'rgba(255,255,255,0.9)');
  if (v) cloud(c, 716, 116, 1.0, 'rgba(255,255,255,0.95)'); // difference: cloud appears
  bird(c, 560, 170, 0.8, '#8a5a3b'); bird(c, 640, 140, 0.6, '#8a5a3b');
  // dunes
  ellipse(c, 120, 560, 520, 220, '#f2c078');
  ellipse(c, 880, 540, 520, 240, '#eeb26a');
  ellipse(c, 500, 760, 760, 240, '#f7cd8d');
  curve(c, [[-20, 470], [260, 400], [520, 452]], 'rgba(255,255,255,0.5)', 8);
  curve(c, [[520, 430], [760, 368], [1020, 424]], 'rgba(255,255,255,0.45)', 8);
  for (let i = 0; i < 26; i++) ellipse(c, rng() * 1000, 470 + rng() * 210, 22 + rng() * 30, 5, 'rgba(190,120,60,0.22)');
  // pond
  ellipse(c, 380, 612, 268, 66, '#2a9d8f');
  ellipse(c, 380, 602, 244, 54, '#35b8a6');
  ellipse(c, 320, 592, 120, 20, 'rgba(255,255,255,0.35)');
  for (let i = 0; i < 7; i++) curve(c, [[190 + rng() * 380, 590 + rng() * 40], [230 + rng() * 380, 584 + rng() * 40]], 'rgba(255,255,255,0.5)', 4);
  // lily pads
  for (const [x, y] of [[258, 624], [470, 634], [540, 600]]) {
    ellipse(c, x, y, 34, 13, '#2f9d63');
    poly(c, [[x, y], [x + 34, y - 4], [x + 30, y + 8]], '#35b8a6');
  }
  circle(c, 470, 626, 10, '#ff7b9c'); circle(c, 258, 616, 9, '#ffd166');
  // duck (difference)
  if (!v) {
    ellipse(c, 356, 592, 42, 24, '#fdf6ec');
    circle(c, 392, 568, 19, '#fdf6ec');
    poly(c, [[406, 566], [432, 574], [406, 582]], '#f2a65a');
    circle(c, 396, 564, 4.4, '#241a12');
    ellipse(c, 348, 588, 24, 13, '#e8dcc4', -0.2);
    curve(c, [[316, 606], [356, 618], [404, 606]], 'rgba(255,255,255,0.6)', 4);
  }
  // palms; left palm coconuts (difference: one falls)
  const [tx, ty] = palm(c, 196, 560, 1.28, 0.55);
  circle(c, tx - 22, ty + 26, 17, '#6b8f3e'); circle(c, tx + 20, ty + 30, 16, '#7ba34a');
  if (!v) circle(c, tx - 2, ty + 44, 16, '#5f7f36');
  palm(c, 852, 540, 1.05, -0.7);
  palm(c, 96, 600, 0.8, 0.9);
  // tent with flag (difference)
  poly(c, [[330, 520], [452, 372], [574, 520]], '#c96f4a');
  poly(c, [[452, 372], [574, 520], [506, 520]], '#b85c38');
  poly(c, [[330, 520], [452, 372], [398, 520]], '#d97f55');
  for (let i = 0; i < 4; i++) line(c, 372 + i * 8, 470 - i * 24, 532 - i * 8, 470 - i * 24, 'rgba(255,230,190,0.55)', 7);
  poly(c, [[416, 520], [452, 446], [488, 520]], '#4a2c20');
  line(c, 452, 372, 452, 316, '#6b4632', 6);
  if (!v) poly(c, [[452, 316], [452, 346], [498, 331]], '#2a9d8f');
  // rug, jars (difference: one jar), fire stones
  poly(c, [[430, 548], [560, 536], [592, 572], [452, 586]], '#8e3b5e');
  poly(c, [[452, 550], [552, 540], [566, 558], [464, 568]], '#ffd166');
  function jar(x, y, s, col) {
    ellipse(c, x, y, 26 * s, 34 * s, col);
    rr(c, x - 12 * s, y - 46 * s, 24 * s, 18 * s, 6 * s, col);
    ellipse(c, x, y - 46 * s, 13 * s, 6 * s, '#5b3a29');
    curve(c, [[x - 24 * s, y - 6 * s], [x, y + 4 * s], [x + 24 * s, y - 6 * s]], 'rgba(255,240,210,0.7)', 5 * s);
  }
  jar(632, 618, 1, '#b85c38');
  if (!v) jar(582, 626, 0.9, '#2a9d8f');
  for (let i = 0; i < 6; i++) circle(c, 660 + Math.cos(i) * 34, 636 + Math.sin(i * 2.1) * 10, 11, '#9b8578');
  poly(c, [[660, 636], [646, 600], [674, 600]], '#f28c38');
  poly(c, [[660, 636], [652, 612], [668, 612]], '#ffd166');
  // camel (difference: saddle colour)
  ellipse(c, 668, 486, 104, 52, '#d9a05b');
  ellipse(c, 622, 448, 44, 40, '#d9a05b');
  ellipse(c, 712, 446, 42, 38, '#d9a05b');
  curve(c, [[756, 466], [800, 420], [812, 372]], '#d9a05b', 34);
  ellipse(c, 826, 360, 34, 22, '#d9a05b', 0.35);
  ellipse(c, 852, 374, 20, 13, '#e8b877', 0.35);
  circle(c, 822, 350, 5.5, '#241a12');
  poly(c, [[800, 344], [794, 318], [814, 334]], '#c98f4a');
  curve(c, [[846, 384], [830, 410], [812, 424]], '#b5543f', 6);
  line(c, 600, 526, 592, 618, '#c98f4a', 20); line(c, 646, 530, 650, 618, '#d9a05b', 20);
  line(c, 716, 528, 708, 618, '#c98f4a', 20); line(c, 754, 520, 762, 614, '#d9a05b', 20);
  ellipse(c, 590, 624, 20, 9, '#b57f42'); ellipse(c, 652, 624, 20, 9, '#b57f42');
  ellipse(c, 706, 624, 20, 9, '#b57f42'); ellipse(c, 764, 620, 20, 9, '#b57f42');
  curve(c, [[570, 478], [540, 520], [544, 562]], '#c98f4a', 13);
  circle(c, 546, 572, 12, '#8a5a3b');
  // saddle blanket between the humps
  poly(c, [[622, 420], [712, 420], [726, 486], [608, 486]], v ? '#3a86b8' : '#c0392b');
  poly(c, [[622, 420], [712, 420], [716, 446], [618, 446]], '#ffd166');
  for (let i = 0; i < 5; i++) poly(c, [[622 + i * 20, 486], [632 + i * 20, 486], [627 + i * 20, 504]], v ? '#3a86b8' : '#c0392b');
  // cactus (difference: flower blooms in changed)
  rr(c, 856, 452, 34, 150, 17, '#2f9d63');
  rr(c, 812, 496, 26, 74, 13, '#35a86b'); rr(c, 812, 496, 52, 24, 12, '#35a86b');
  rr(c, 908, 478, 26, 84, 13, '#35a86b'); rr(c, 882, 538, 52, 24, 12, '#35a86b');
  for (let i = 0; i < 10; i++) circle(c, 864 + rng() * 18, 470 + rng() * 116, 3, '#d8f3dc');
  if (v) {
    for (let p = 0; p < 6; p++) {
      const a = p / 6 * Math.PI * 2;
      circle(c, 873 + Math.cos(a) * 17, 438 + Math.sin(a) * 17, 13, '#ff7b9c');
    }
    circle(c, 873, 438, 11, '#ffd166');
  } else {
    circle(c, 873, 444, 9, '#57b877');
  }
  // rocks, grass at pond edge, footprints in sand
  ellipse(c, 120, 652, 52, 24, '#b09a86'); ellipse(c, 160, 636, 34, 18, '#c2ab94');
  grassTufts(c, rng, 560, 26, '#2f9d63');
  for (let i = 0; i < 6; i++) ellipse(c, 180 + i * 40, 540 + (i % 2) * 14, 12, 6, 'rgba(170,110,55,0.4)', 0.5);
}

// ---------------------------------------------------------------- reef
function fishShape(c, x, y, s, body, stripe, flip = 1) {
  ellipse(c, x, y, 52 * s, 30 * s, body);
  poly(c, [[x - flip * 46 * s, y], [x - flip * 86 * s, y - 30 * s], [x - flip * 86 * s, y + 30 * s]], stripe);
  ellipse(c, x + flip * 8 * s, y, 13 * s, 28 * s, stripe);
  ellipse(c, x - flip * 20 * s, y, 10 * s, 25 * s, stripe);
  poly(c, [[x - flip * 4 * s, y - 26 * s], [x + flip * 22 * s, y - 44 * s], [x + flip * 26 * s, y - 22 * s]], stripe);
  circle(c, x + flip * 34 * s, y - 7 * s, 6 * s, '#0b2b44');
  circle(c, x + flip * 36 * s, y - 9 * s, 2.2 * s, '#ffffff');
}
function coralBranch(c, x, y, s, col) {
  curve(c, [[x, y], [x - 8 * s, y - 60 * s], [x - 30 * s, y - 104 * s]], col, 17 * s);
  curve(c, [[x, y], [x + 6 * s, y - 74 * s], [x + 4 * s, y - 128 * s]], col, 19 * s);
  curve(c, [[x, y], [x + 22 * s, y - 52 * s], [x + 44 * s, y - 88 * s]], col, 15 * s);
  circle(c, x - 30 * s, y - 104 * s, 13 * s, col);
  circle(c, x + 4 * s, y - 128 * s, 14 * s, col);
  circle(c, x + 44 * s, y - 88 * s, 12 * s, col);
}
function drawReef(c, v) {
  const rng = makeRng(6606);
  c.fillStyle = grad(c, 0, 0, 0, 700, [[0, '#19b5c9'], [0.45, '#0e7fa8'], [1, '#0b3d66']]);
  c.fillRect(0, 0, 1000, 700);
  // god rays
  for (let i = 0; i < 6; i++) {
    poly(c, [[90 + i * 160, -10], [170 + i * 160, -10], [90 + i * 160, 520], [-30 + i * 160, 520]], 'rgba(255,255,220,0.10)');
  }
  ellipse(c, 500, 26, 560, 40, 'rgba(255,255,255,0.35)');
  // distant rocks and kelp silhouettes
  poly(c, [[0, 700], [0, 470], [120, 540], [210, 700]], '#0a4a72');
  poly(c, [[1000, 700], [1000, 440], [880, 540], [800, 700]], '#0a4a72');
  for (let i = 0; i < 9; i++) {
    const x = 40 + i * 116 + rng() * 30;
    curve(c, [[x, 700], [x + 26, 560], [x - 14, 430]], 'rgba(16,120,110,0.55)', 15);
  }
  // sandy floor
  ellipse(c, 500, 760, 640, 150, '#e8d8a8');
  ellipse(c, 500, 736, 560, 110, '#f2e4ba');
  for (let i = 0; i < 30; i++) ellipse(c, rng() * 1000, 640 + rng() * 52, 16 + rng() * 22, 5, 'rgba(190,160,100,0.35)');
  // jellyfish (difference: appears in changed)
  if (v) {
    c.fillStyle = 'rgba(255,155,200,0.85)';
    c.beginPath(); c.ellipse(128, 182, 52, 42, 0, Math.PI, 0); c.fill();
    ellipse(c, 128, 182, 52, 14, 'rgba(255,155,200,0.85)');
    circle(c, 108, 158, 9, 'rgba(255,255,255,0.6)'); circle(c, 142, 148, 7, 'rgba(255,255,255,0.5)');
    for (let i = 0; i < 5; i++) {
      const x = 92 + i * 18;
      curve(c, [[x, 192], [x - 12, 238], [x + 10, 282]], 'rgba(255,155,200,0.75)', 7);
    }
  }
  // small fish school
  for (let i = 0; i < 7; i++) fishShape(c, 120 + i * 54 + rng() * 18, 96 + (i % 3) * 34, 0.42, '#ffd166', '#f28c38');
  fishShape(c, 850, 150, 0.7, '#7fd1e8', '#3a86b8', -1);
  fishShape(c, 770, 392, 0.62, '#a8e063', '#4d9d4d');
  fishShape(c, 180, 420, 0.66, '#c86dd7', '#8e44ad');
  // hero fish (difference: stripe colour)
  fishShape(c, 700, 250, 1.25, '#ffb35c', v ? '#3ec6b8' : '#e4572e');
  // turtle (difference: shell spot)
  ellipse(c, 238, 392, 44, 20, '#4d9d7a', 0.7);
  ellipse(c, 420, 392, 44, 20, '#4d9d7a', -0.7);
  ellipse(c, 252, 272, 40, 18, '#57b086', -0.6);
  ellipse(c, 412, 268, 40, 18, '#57b086', 0.6);
  ellipse(c, 330, 330, 118, 88, '#2f7d5a');
  ellipse(c, 330, 322, 102, 74, '#3f9d6e');
  ellipse(c, 330, 318, 66, 48, '#57b877');
  const spots = [[282, 292], [378, 292], [330, 352], [268, 344], [392, 344]];
  spots.forEach(([x, y], i) => {
    if (v && i === 0) return; // missing spot
    ellipse(c, x, y, 24, 18, '#2b6e4a');
    ellipse(c, x, y, 14, 10, '#8fd0a4');
  });
  circle(c, 462, 306, 34, '#57b086');
  circle(c, 474, 296, 6, '#0b2b44'); circle(c, 476, 294, 2.2, '#ffffff');
  curve(c, [[478, 320], [488, 326], [496, 318]], '#2b6e4a', 4);
  circle(c, 452, 322, 9, 'rgba(255,155,170,0.7)');
  // bubbles (difference: column)
  function bubbles(x, y, n) {
    for (let i = 0; i < n; i++) {
      const bx = x + Math.sin(i * 1.7) * 16, by = y - i * 44, r = 8 + (i % 3) * 5;
      circle(c, bx, by, r, 'rgba(220,245,255,0.28)');
      c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 2.6;
      c.beginPath(); c.arc(bx, by, r, 0, Math.PI * 2); c.stroke();
      circle(c, bx - r * 0.35, by - r * 0.35, r * 0.24, 'rgba(255,255,255,0.9)');
    }
  }
  if (!v) bubbles(560, 300, 4);
  bubbles(884, 330, 3);
  bubbles(96, 560, 3);
  // corals (difference: right coral colour), anemones, seaweed
  coralBranch(c, 120, 668, 1.05, '#ff7b9c');
  coralBranch(c, 850, 668, 1.2, v ? '#3ec6b8' : '#ff8c5a');
  coralBranch(c, 716, 680, 0.72, '#c86dd7');
  for (const [x, y, col] of [[262, 652, '#ff9eb5'], [640, 660, '#ffd166'], [940, 640, '#ff7b9c']]) {
    for (let i = 0; i < 9; i++) {
      const a = Math.PI + i * Math.PI / 8;
      curve(c, [[x, y], [x + Math.cos(a) * 30, y + Math.sin(a) * 34]], col, 9);
      circle(c, x + Math.cos(a) * 32, y + Math.sin(a) * 36, 7, col);
    }
    ellipse(c, x, y + 4, 30, 13, col);
  }
  for (let i = 0; i < 12; i++) {
    const x = 60 + rng() * 880;
    curve(c, [[x, 700], [x + 20, 628], [x - 12, 566]], i % 2 ? '#2f9d63' : '#3fb877', 11);
  }
  // treasure chest (difference: gem)
  rr(c, 428, 584, 148, 82, 12, '#8a5a3b');
  c.fillStyle = '#a06a42'; c.beginPath(); c.ellipse(502, 588, 76, 40, 0, Math.PI, 0); c.fill();
  rr(c, 428, 580, 148, 16, 7, '#6f4527');
  rr(c, 488, 548, 28, 118, 8, '#ffd166');
  circle(c, 502, 612, 15, '#e8a13a'); circle(c, 502, 612, 7, '#8a5a2b');
  for (let i = 0; i < 9; i++) circle(c, 446 + rng() * 112, 566 + rng() * 16, 10, '#ffd166');
  if (!v) {
    poly(c, [[500, 560], [524, 584], [500, 620], [476, 584]], '#3ec6b8');
    poly(c, [[500, 560], [524, 584], [476, 584]], '#8ff0e2');
    line(c, 476, 584, 524, 584, '#1f8a7d', 3);
  }
  // starfish (difference), shells, crab
  if (!v) {
    c.fillStyle = '#f28c38'; c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 20 : 46;
      const x = 150 + Math.cos(a) * r, y = 606 + Math.sin(a) * r;
      if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.closePath(); c.fill();
    circle(c, 150, 606, 9, '#ffb35c');
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + i * Math.PI * 2 / 5;
      circle(c, 150 + Math.cos(a) * 28, 606 + Math.sin(a) * 28, 4.6, '#ffd9a0');
    }
  }
  ellipse(c, 330, 656, 30, 19, '#ffd9e8');
  curve(c, [[306, 656], [330, 638], [354, 656]], '#ff9eb5', 5);
  ellipse(c, 796, 622, 34, 22, '#e4572e');
  circle(c, 782, 596, 9, '#e4572e'); circle(c, 810, 596, 9, '#e4572e');
  circle(c, 782, 594, 4, '#0b2b44'); circle(c, 810, 594, 4, '#0b2b44');
  circle(c, 748, 606, 19, '#f0704a'); circle(c, 844, 606, 19, '#f0704a');
  for (let i = 0; i < 3; i++) {
    curve(c, [[766, 636], [736, 650], [716, 642 + i * 14]], '#c94a30', 8);
    curve(c, [[826, 636], [856, 650], [876, 642 + i * 14]], '#c94a30', 8);
  }
  // plankton sparkle
  for (let i = 0; i < 46; i++) circle(c, rng() * 1000, rng() * 640, 1.8 + rng() * 2.4, `rgba(255,255,255,${0.18 + rng() * 0.4})`);
}

export const PAINTERS = {
  harbor: drawHarbor,
  grove: drawGrove,
  market: drawMarket,
  snow: drawSnow,
  oasis: drawOasis,
  reef: drawReef,
};

/**
 * Draw one picture into the rectangle (x, y, w, h), clipped with rounded
 * corners. variant 0 is the original, 1 is the changed picture.
 */
export function drawScene(c, levelId, variant, x, y, w, h, radius = 18) {
  c.save();
  c.beginPath(); c.roundRect(x, y, w, h, radius); c.clip();
  c.translate(x, y);
  c.scale(w / 1000, h / 700);
  PAINTERS[levelId](c, variant);
  c.restore();
}
