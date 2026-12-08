// render.js — everything the eye sees, in draw order: the stands and
// their crowd, the pitch, the players, the ball, and the furniture of a
// broadcast — scoreboard, clock, stamina and charge bars, the aim arrow,
// and the banners for kickoff, goals and full time.

import { WORLD, PITCH, TEAMS } from './config.js';
import { drawPitch } from './pitch.js';

// The crowd is generated once: thousands of dots in the stands around
// the pitch, each with its own colour and bobbing phase.
const CROWD_COLORS = ['#d7263d', '#1d6fd1', '#f2f2f2', '#f4b41a', '#8d5524', '#c68642', '#33424f', '#e0ac69'];
const CROWD = buildCrowd();

function buildCrowd() {
  const dots = [];
  let seed = 7;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const bands = [
    { x: 60, y: 26, w: WORLD.width - 120, h: 62 },          // top stand
    { x: 60, y: WORLD.height - 88, w: WORLD.width - 120, h: 62 }, // bottom stand
    { x: 26, y: 110, w: 96, h: PITCH.height },              // left stand
    { x: WORLD.width - 122, y: 110, w: 96, h: PITCH.height },     // right stand
  ];
  for (const band of bands) {
    for (let x = band.x + 4; x < band.x + band.w - 4; x += 11) {
      for (let y = band.y + 5; y < band.y + band.h - 4; y += 11) {
        dots.push({
          x: x + rand() * 5, y: y + rand() * 5,
          color: CROWD_COLORS[Math.floor(rand() * CROWD_COLORS.length)],
          phase: rand() * Math.PI * 2,
        });
      }
    }
  }
  return dots;
}

let confetti = [];
let lastState = null;

export function drawScene(ctx, match, input, time, dt) {
  // Spawn confetti the moment a goal celebration begins.
  if (match.state === 'goal' && lastState !== 'goal') {
    confetti = Array.from({ length: 150 }, () => ({
      x: Math.random() * WORLD.width,
      y: -20 - Math.random() * 160,
      vx: (Math.random() - 0.5) * 40,
      vy: 90 + Math.random() * 130,
      size: 4 + Math.random() * 5,
      color: CROWD_COLORS[Math.floor(Math.random() * CROWD_COLORS.length)],
      spin: Math.random() * Math.PI,
    }));
  }
  lastState = match.state;

  ctx.fillStyle = '#274b32';
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  drawCrowd(ctx, match, time);
  drawPitch(ctx);

  // Players in y order so lower ones overlap higher ones naturally.
  const everyone = [...match.squads[0].all, ...match.squads[1].all].sort((a, b) => a.y - b.y);
  match.ball.draw(ctx);
  for (const p of everyone) p.draw(ctx, p === match.controlled && match.state === 'play', time);

  drawAim(ctx, match, input);
  drawScoreboard(ctx, match);
  drawStamina(ctx, match);
  drawConfetti(ctx, dt);

  if (match.state === 'kickoff') drawKickoffBanner(ctx);
  if (match.state === 'goal') drawGoalBanner(ctx, match);
  if (match.state === 'fulltime') drawFulltimePanel(ctx, match);
}

function drawCrowd(ctx, match, time) {
  const excited = match.state === 'goal';
  for (const dot of CROWD) {
    const bob = Math.sin(time * (excited ? 13 : 2.2) + dot.phase) * (excited ? 3.4 : 1.1);
    ctx.fillStyle = dot.color;
    ctx.fillRect(dot.x, dot.y + bob, 6.5, 6.5);
  }
}

function drawAim(ctx, match, input) {
  const p = match.controlled;
  if (match.state !== 'play' || match.ball.owner !== p) return;
  const dx = input.mouseX - p.x, dy = input.mouseY - p.y;
  const len = Math.hypot(dx, dy) || 1;
  const reach = 44 + match.shotCharge * 66;
  ctx.strokeStyle = match.shotCharge > 0.02 ? '#ffd23e' : 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 3;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.moveTo(p.x + (dx / len) * 20, p.y + (dy / len) * 20);
  ctx.lineTo(p.x + (dx / len) * reach, p.y + (dy / len) * reach);
  ctx.stroke();
  ctx.setLineDash([]);
  // Charge bar above the shooter's head.
  if (match.shotCharge > 0.02) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(p.x - 22, p.y - 34, 44, 6);
    ctx.fillStyle = match.shotCharge > 0.8 ? '#ff5340' : '#ffd23e';
    ctx.fillRect(p.x - 22, p.y - 34, 44 * match.shotCharge, 6);
  }
}

function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function drawScoreboard(ctx, match) {
  const w = 620, h = 52, x = WORLD.width / 2 - w / 2, y = 22;
  ctx.fillStyle = 'rgba(10,16,22,0.88)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();

  ctx.textBaseline = 'middle';
  // Home kit chip and name on the left, away on the right; the score
  // sits dead centre with the match clock tucked under its right edge.
  chip(ctx, x + 17, y + h / 2, TEAMS[0].shirt);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(TEAMS[0].name, x + 38, y + h / 2 + 1);
  ctx.textAlign = 'right';
  ctx.fillText(TEAMS[1].name, x + w - 38, y + h / 2 + 1);
  chip(ctx, x + w - 17, y + h / 2, TEAMS[1].shirt);

  ctx.textAlign = 'center';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`${match.score[0]} — ${match.score[1]}`, WORLD.width / 2 - 34, y + h / 2 + 1);
  ctx.font = 'bold 20px "Courier New", monospace';
  ctx.fillStyle = match.clock <= 10 && match.state === 'play' ? '#ff5340' : '#ffd23e';
  ctx.fillText(formatClock(match.clock), WORLD.width / 2 + 56, y + h / 2 + 1);
}

function chip(ctx, x, y, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawStamina(ctx, match) {
  const p = match.controlled;
  const x = 26, y = WORLD.height - 34, w = 170;
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('STAMINA', x, y - 6);
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  roundRect(ctx, x, y, w, 10, 5);
  ctx.fill();
  ctx.fillStyle = p.stamina < 25 ? '#ff5340' : '#57d977';
  roundRect(ctx, x, y, (w * p.stamina) / 100, 10, 5);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WASD move · Mouse aim · Click/Space shoot · E pass · Shift sprint', WORLD.width / 2, WORLD.height - 14);
}

function drawConfetti(ctx, dt) {
  if (confetti.length === 0) return;
  for (const c of confetti) {
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.spin += dt * 6;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.spin);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
    ctx.restore();
  }
  confetti = confetti.filter((c) => c.y < WORLD.height + 30);
}

function drawKickoffBanner(ctx) {
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText('NUSANTARA DERBY', WORLD.width / 2, 96);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillText('Garuda Red kick off — first to the final whistle wins the derby', WORLD.width / 2, PITCH.bottom + 62);
}

function drawGoalBanner(ctx, match) {
  const name = match.lastScorer ? match.lastScorer.name : '';
  ctx.fillStyle = 'rgba(8,12,16,0.55)';
  ctx.fillRect(0, WORLD.height / 2 - 88, WORLD.width, 150);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText('GOAL!', WORLD.width / 2, WORLD.height / 2 + 2);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(`${name} SCORE  ·  ${match.score[0]} — ${match.score[1]}`, WORLD.width / 2, WORLD.height / 2 + 46);
}

function drawFulltimePanel(ctx, match) {
  const w = 560, h = 250, x = WORLD.width / 2 - w / 2, y = WORLD.height / 2 - h / 2;
  ctx.fillStyle = 'rgba(8,13,18,0.92)';
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 2.5;
  roundRect(ctx, x, y, w, h, 16);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('FULL TIME', WORLD.width / 2, y + 52);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.fillText(`${match.score[0]} — ${match.score[1]}`, WORLD.width / 2, y + 116);
  ctx.font = 'bold 19px system-ui, sans-serif';
  const verdict = match.score[0] > match.score[1]
    ? 'GARUDA RED WIN THE DERBY!'
    : match.score[1] > match.score[0]
      ? 'NUSA BLUE TAKE THE DERBY!'
      : 'HONOURS EVEN — A DRAWN DERBY';
  ctx.fillText(verdict, WORLD.width / 2, y + 158);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('GARUDA RED  vs  NUSA BLUE', WORLD.width / 2, y + 188);
  ctx.fillText('Press R or click to play again', WORLD.width / 2, y + 220);
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
