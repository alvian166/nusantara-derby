// ball.js — the ball: position, velocity and height. Shots can be
// lofted, so the ball carries a z height with its own gravity; it is
// drawn floating above its ground shadow so a rising shot reads clearly.

import { PITCH, GOAL, PHYSICS } from './config.js';
import { inMouth } from './pitch.js';

const GRAVITY = 620;      // px per second squared, pulls a lofted ball down
const WALL_BOUNCE = 0.55; // speed kept when the ball hits a wall or post

export class Ball {
  constructor() {
    this.reset(PITCH.midX, PITCH.midY);
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.z = 0;   // height above the grass
    this.vz = 0;
    this.owner = null; // the player dribbling it, when it is under control
    this.lastTouch = null;
    this.freeTimer = 0;        // brief window after a strike when nobody can claim it
    this.intendedReceiver = null; // the teammate a pass was aimed at
  }

  get speed() {
    return Math.hypot(this.vx, this.vy);
  }

  // Strike the ball in a direction with a pace and an optional loft.
  strike(dirX, dirY, speed, loft = 0) {
    const len = Math.hypot(dirX, dirY) || 1;
    this.vx = (dirX / len) * speed;
    this.vy = (dirY / len) * speed;
    this.vz = loft;
    this.owner = null;
  }

  update(dt) {
    if (this.owner) {
      // Carried just ahead of the dribbler's boots.
      const p = this.owner;
      this.x = p.x + p.faceX * (PHYSICS.playerRadius + PHYSICS.ballRadius - 2);
      this.y = p.y + p.faceY * (PHYSICS.playerRadius + PHYSICS.ballRadius - 2);
      this.vx = p.vx;
      this.vy = p.vy;
      this.z = 0;
      this.vz = 0;
      return;
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    if (this.z > 0 || this.vz > 0) {
      this.z += this.vz * dt;
      this.vz -= GRAVITY * dt;
      if (this.z <= 0) {
        this.z = 0;
        this.vz = -this.vz * 0.45; // a small bounce, then it rolls
        if (Math.abs(this.vz) < 40) this.vz = 0;
      }
    }

    const keep = Math.pow(PHYSICS.ballFriction, dt);
    this.vx *= keep;
    this.vy *= keep;
    if (this.speed < 4) { this.vx = 0; this.vy = 0; }

    this.bounceOffWalls();
  }

  // The touchlines are walls; the goal lines are walls too, except at
  // the mouth, where the ball may cross into the net (match.js scores it).
  bounceOffWalls() {
    const r = PHYSICS.ballRadius;
    if (this.y < PITCH.top + r) { this.y = PITCH.top + r; this.vy = Math.abs(this.vy) * WALL_BOUNCE; }
    if (this.y > PITCH.bottom - r) { this.y = PITCH.bottom - r; this.vy = -Math.abs(this.vy) * WALL_BOUNCE; }
    if (this.x < PITCH.left + r && !inMouth(this.y)) { this.x = PITCH.left + r; this.vx = Math.abs(this.vx) * WALL_BOUNCE; }
    if (this.x > PITCH.right - r && !inMouth(this.y)) { this.x = PITCH.right - r; this.vx = -Math.abs(this.vx) * WALL_BOUNCE; }
    // Goal posts: round, so the ball deflects off them.
    const m = { top: PITCH.midY - GOAL.mouth / 2, bottom: PITCH.midY + GOAL.mouth / 2 };
    for (const gx of [PITCH.left, PITCH.right]) {
      for (const gy of [m.top, m.bottom]) {
        const dx = this.x - gx, dy = this.y - gy;
        const d = Math.hypot(dx, dy);
        const min = r + GOAL.postRadius;
        if (d > 0 && d < min) {
          this.x = gx + (dx / d) * min;
          this.y = gy + (dy / d) * min;
          const dot = (this.vx * dx + this.vy * dy) / d;
          this.vx -= (1.6 * dot * dx) / d;
          this.vy -= (1.6 * dot * dy) / d;
        }
      }
    }
  }

  // Has the ball crossed a goal line inside the mouth? Returns the side
  // that was attacked (+1 right goal, -1 left goal) or 0 for no goal.
  goalScored() {
    // The whole ball must cross: a dribbler held up on the line has
    // not scored — he still has to finish the chance with a shot.
    const r = PHYSICS.ballRadius;
    if (this.x > PITCH.right + r && inMouth(this.y)) return 1;
    if (this.x < PITCH.left - r && inMouth(this.y)) return -1;
    return 0;
  }

  draw(ctx) {
    // Ground shadow first: it stays on the grass while the ball rises.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(this.x, this.y + 3, PHYSICS.ballRadius + 2, PHYSICS.ballRadius * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    const lift = this.z;
    const scale = 1 + lift / 260;
    const r = PHYSICS.ballRadius * scale;
    const bx = this.x, by = this.y - lift;
    ctx.fillStyle = '#fdfdfd';
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,24,28,0.65)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // Pentagons, turning with the ball's travel so it reads at speed.
    ctx.fillStyle = '#20242a';
    const spin = (this.x + this.y) / 22;
    for (let i = 0; i < 5; i++) {
      const a = spin + (i * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.arc(bx + Math.cos(a) * r * 0.58, by + Math.sin(a) * r * 0.58, r * 0.24, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(bx, by, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
}
