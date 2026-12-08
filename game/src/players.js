// players.js — the footballers: one class for all twenty-two legs on
// the pitch. A player knows his team, his role, his formation spot and
// his stamina; ai.js and match.js tell him where to run.

import { PITCH, FORMATION, PHYSICS } from './config.js';

let nextNumber = 1;

export class Player {
  constructor(team, role, formationIndex) {
    this.team = team;
    this.role = role;                    // 'keeper' or 'outfield'
    this.formationIndex = formationIndex;
    this.number = nextNumber++;
    this.skin = team.skin[formationIndex % team.skin.length];
    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.faceX = team.side;
    this.faceY = 0;
    this.stamina = 100;                  // only the human's player spends it visibly
    this.stunned = 0;                    // seconds left wobbling after a tackle
    this.tackleCooldown = 0;
    this.holdTimer = 0;                  // keepers hold the ball before punting
    this.resetToFormation();
  }

  // Where this player stands when play is set: the keeper on his line,
  // outfielders on the formation fractions, mirrored for each team.
  formationSpot() {
    if (this.role === 'keeper') {
      return {
        x: this.team.side === 1 ? PITCH.left + 26 : PITCH.right - 26,
        y: PITCH.midY,
      };
    }
    const f = FORMATION[this.formationIndex];
    const x = this.team.side === 1
      ? PITCH.left + f.x * PITCH.width
      : PITCH.right - f.x * PITCH.width;
    return { x, y: PITCH.top + f.y * PITCH.height };
  }

  resetToFormation() {
    const spot = this.formationSpot();
    this.x = spot.x;
    this.y = spot.y;
    this.vx = 0;
    this.vy = 0;
    this.faceX = this.team.side;
    this.faceY = 0;
    this.stunned = 0;
  }

  // Run toward a point at a capped speed, arriving softly.
  moveToward(tx, ty, maxSpeed, dt) {
    const dx = tx - this.x, dy = ty - this.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 2) { this.vx = 0; this.vy = 0; return; }
    const speed = Math.min(maxSpeed, dist / Math.max(dt, 0.001));
    this.vx = (dx / dist) * speed;
    this.vy = (dy / dist) * speed;
    this.faceX = dx / dist;
    this.faceY = dy / dist;
  }

  update(dt) {
    if (this.stunned > 0) {
      this.stunned -= dt;
      this.vx *= 0.8;
      this.vy *= 0.8;
    }
    if (this.tackleCooldown > 0) this.tackleCooldown -= dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    // Players stay on the pitch.
    const r = PHYSICS.playerRadius;
    this.x = Math.max(PITCH.left + r, Math.min(PITCH.right - r, this.x));
    this.y = Math.max(PITCH.top + r, Math.min(PITCH.bottom - r, this.y));
    if (Math.hypot(this.vx, this.vy) > 12 && this.stunned <= 0) {
      const len = Math.hypot(this.vx, this.vy);
      this.faceX = this.vx / len;
      this.faceY = this.vy / len;
    }
  }

  draw(ctx, isControlled, time) {
    const r = PHYSICS.playerRadius;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(this.x, this.y + r * 0.75, r * 0.95, r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    // The controlled player's marker: a pulsing ring at his feet.
    if (isControlled) {
      ctx.strokeStyle = `rgba(255,235,120,${0.75 + Math.sin(time * 6) * 0.25})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(this.x, this.y + r * 0.75, r + 6, (r + 6) * 0.45, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Legs: two dark boots striding when he runs.
    const stride = Math.sin(time * 11 + this.number * 2.1) * (Math.hypot(this.vx, this.vy) > 20 ? 1 : 0.25);
    ctx.fillStyle = this.team.shorts;
    for (const s of [-1, 1]) {
      const lx = this.x + this.faceY * s * 6 + this.faceX * stride * 5;
      const ly = this.y - this.faceX * s * 6 + this.faceY * stride * 5 + 6;
      ctx.beginPath();
      ctx.arc(lx, ly, 4.6, 0, Math.PI * 2);
      ctx.fill();
    }
    // Shirt.
    ctx.fillStyle = this.role === 'keeper' ? this.team.keeperShirt : this.team.shirt;
    ctx.beginPath();
    ctx.arc(this.x, this.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // Head.
    ctx.fillStyle = this.skin;
    ctx.beginPath();
    ctx.arc(this.x + this.faceX * 3, this.y + this.faceY * 3, 6.4, 0, Math.PI * 2);
    ctx.fill();
    // Shirt number.
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(this.number), this.x, this.y + 1);
  }
}

// Build both squads: a keeper and four outfielders per team.
export function buildSquads(teams) {
  nextNumber = 1;
  const squads = teams.map((team) => {
    const keeper = new Player(team, 'keeper', 0);
    const outfield = [0, 1, 2, 3].map((i) => new Player(team, 'outfield', i));
    // Numbers run 1..5 and 7..11 style: keepers wear 1, forwards 9/10.
    return { team, keeper, outfield, all: [keeper, ...outfield] };
  });
  return squads;
}
