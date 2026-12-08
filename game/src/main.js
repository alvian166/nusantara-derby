// main.js — boots Nusantara Derby: sizes the canvas, wires the input
// and the sound to the match, and runs the frame loop. It also stages
// the frozen scenes the screenshots are taken from (?shot=start|play|
// goal|end), which simply arrange a real match state and stop the clock.

import { WORLD, PITCH } from './config.js';
import { Input } from './input.js';
import { SoundBox } from './audio.js';
import { Match } from './match.js';
import { drawScene } from './render.js';

const canvas = document.getElementById('game');
canvas.width = WORLD.width;
canvas.height = WORLD.height;
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const sound = new SoundBox();
const input = new Input(canvas);
const match = new Match(sound);

addEventListener('pointerdown', () => sound.unlock(), { once: false });
addEventListener('keydown', () => sound.unlock(), { once: false });

const shot = new URLSearchParams(location.search).get('shot');
if (shot) stageScene(shot);

// Arrange a real match into the moment a screenshot wants to show.
function stageScene(name) {
  const home = match.home, away = match.away;
  if (name === 'play') {
    match.state = 'play';
    match.clock = 83;
    match.score = [1, 0];
    const dribbler = home.outfield[1];
    dribbler.x = 830; dribbler.y = 372;
    dribbler.faceX = 1; dribbler.faceY = 0.1;
    match.ball.owner = dribbler;
    match.ball.lastTouch = dribbler;
    // The carried ball is placed at the dribbler's feet by hand here,
    // because the frozen scene never runs the physics that would do it.
    match.ball.x = dribbler.x + 20;
    match.ball.y = dribbler.y + 2;
    home.outfield[0].x = 700; home.outfield[0].y = 250;
    home.outfield[2].x = 760; home.outfield[2].y = 520;
    home.outfield[3].x = 560; home.outfield[3].y = 405;
    away.outfield[0].x = 905; away.outfield[0].y = 350;
    away.outfield[1].x = 950; away.outfield[1].y = 470;
    away.outfield[3].x = 1010; away.outfield[3].y = 405;
    away.keeper.x = 1104; away.keeper.y = 415;
    match.controlled = dribbler;
    input.mouseX = 1120;
    input.mouseY = 400;
    match.shotCharge = 0.45;
  }
  if (name === 'goal') {
    match.state = 'goal';
    match.stateTimer = 99;
    match.clock = 47;
    match.score = [2, 1];
    match.lastScorer = home.team;
    match.ball.owner = null;
    match.ball.x = PITCH.right + 14;
    match.ball.y = PITCH.midY - 8;
    const scorer = home.outfield[0];
    scorer.x = 1064; scorer.y = 356;
    scorer.faceX = 1; scorer.faceY = 0;
    home.outfield[1].x = 990; home.outfield[1].y = 300;
    home.outfield[2].x = 1005; home.outfield[2].y = 470;
    away.keeper.x = 1086; away.keeper.y = 452;
    away.outfield[0].x = 960; away.outfield[0].y = 540;
    match.controlled = scorer;
  }
  if (name === 'end') {
    match.state = 'fulltime';
    match.clock = 0;
    match.score = [3, 2];
    match.ball.owner = null;
    match.ball.x = PITCH.midX + 60;
    match.ball.y = PITCH.midY + 30;
  }
  // 'start' needs nothing: a fresh match already stands at kickoff.
}

let lastStamp = performance.now();
let lastAnnounce = '';

function frame(now) {
  const dt = Math.min(0.033, (now - lastStamp) / 1000);
  lastStamp = now;
  if (!shot) {
    match.update(dt, input);
    input.endFrame();
  }
  if (match.announce !== lastAnnounce) {
    status.textContent = match.announce;
    lastAnnounce = match.announce;
  }
  drawScene(ctx, match, input, now / 1000, dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
