// pitch.js — the ground itself: geometry helpers the physics uses and
// the drawing of the grass, the line markings and the two goals.

import { PITCH, GOAL } from './config.js';

export function goalMouth() {
  return { top: PITCH.midY - GOAL.mouth / 2, bottom: PITCH.midY + GOAL.mouth / 2 };
}

// True when a point level with x is inside the mouth of either goal.
export function inMouth(y) {
  const m = goalMouth();
  return y > m.top && y < m.bottom;
}

export function drawPitch(ctx) {
  // Mowed stripes: alternating bands of green along the pitch length.
  const stripes = 12;
  const stripeWidth = PITCH.width / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3d9950' : '#359147';
    ctx.fillRect(PITCH.left + i * stripeWidth, PITCH.top, stripeWidth + 1, PITCH.height);
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;

  // Boundary, halfway line and the centre circle with its spot.
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.width, PITCH.height);
  line(ctx, PITCH.midX, PITCH.top, PITCH.midX, PITCH.bottom);
  circle(ctx, PITCH.midX, PITCH.midY, 62, false);
  circle(ctx, PITCH.midX, PITCH.midY, 4, true);

  drawBoxes(ctx, PITCH.left, 1);   // left-hand goal's boxes
  drawBoxes(ctx, PITCH.right, -1); // right-hand goal's boxes
  drawCornerArcs(ctx);
  drawGoals(ctx);
}

// Penalty box, six-yard box and penalty spot for one end of the pitch.
function drawBoxes(ctx, goalLineX, dir) {
  const boxW = 132, boxH = 300, smallW = 52, smallH = 168;
  ctx.strokeRect(
    dir === 1 ? goalLineX : goalLineX - boxW,
    PITCH.midY - boxH / 2, boxW, boxH,
  );
  ctx.strokeRect(
    dir === 1 ? goalLineX : goalLineX - smallW,
    PITCH.midY - smallH / 2, smallW, smallH,
  );
  circle(ctx, goalLineX + dir * 92, PITCH.midY, 4, true);
}

function drawCornerArcs(ctx) {
  const r = 14;
  const corners = [
    [PITCH.left, PITCH.top, 0],
    [PITCH.right, PITCH.top, Math.PI / 2],
    [PITCH.right, PITCH.bottom, Math.PI],
    [PITCH.left, PITCH.bottom, -Math.PI / 2],
  ];
  ctx.beginPath();
  for (const [x, y, start] of corners) ctx.arc(x, y, r, start, start + Math.PI / 2);
  ctx.stroke();
}

// The goal frames and their nets, drawn behind each goal line.
function drawGoals(ctx) {
  const m = goalMouth();
  for (const side of [-1, 1]) {
    const lineX = side === -1 ? PITCH.left : PITCH.right;
    const backX = lineX + side * GOAL.depth;
    // Net box with a woven pattern.
    ctx.fillStyle = 'rgba(240,244,248,0.85)';
    ctx.fillRect(Math.min(lineX, backX), m.top, GOAL.depth, GOAL.mouth);
    ctx.strokeStyle = 'rgba(120,135,150,0.55)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const x = lineX + side * (GOAL.depth * i / 4);
      line(ctx, x, m.top, x, m.bottom);
    }
    for (let i = 1; i < 6; i++) {
      const y = m.top + (GOAL.mouth * i / 6);
      line(ctx, Math.min(lineX, backX), y, Math.max(lineX, backX), y);
    }
    // Posts.
    ctx.fillStyle = '#ffffff';
    circle(ctx, lineX, m.top, GOAL.postRadius, true);
    circle(ctx, lineX, m.bottom, GOAL.postRadius, true);
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 3;
  }
}

export function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

export function circle(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) ctx.fill();
  else ctx.stroke();
}
