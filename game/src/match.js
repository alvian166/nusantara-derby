// match.js — the referee and the rulebook in one: the state machine
// that runs kickoff, open play, goal celebrations and full time, keeps
// the score and the clock, and resolves shots, passes, tackles, keeper
// catches and punts. Rendering and sound hang off the state kept here.

import { TEAMS, MATCH, PHYSICS, PITCH } from './config.js';
import { Ball } from './ball.js';
import { buildSquads } from './players.js';
import { steerPlayer, bestPassTarget } from './ai.js';

export class Match {
  constructor(sound) {
    this.sound = sound;
    this.squads = buildSquads(TEAMS);
    this.ball = new Ball();
    this.home = this.squads[0];   // the human plays Garuda Red
    this.away = this.squads[1];
    this.controlled = this.home.outfield[0];
    this.shotCharge = 0;
    this.announce = 'Kick off.';
    this.resetMatch();
  }

  squadOf(playerOrTeam) {
    const team = playerOrTeam.team ?? playerOrTeam;
    return this.squads.find((s) => s.team === team);
  }

  resetMatch() {
    this.score = [0, 0];
    this.clock = MATCH.durationSeconds;
    this.lastScorer = null;
    this.resetKickoff(this.home.team);
  }

  // Everyone back to formation, ball on the centre spot with the
  // kicking-off team's centre forward standing over it.
  resetKickoff(kickoffTeam) {
    for (const squad of this.squads) for (const p of squad.all) p.resetToFormation();
    this.ball.reset(PITCH.midX, PITCH.midY);
    const squad = this.squadOf(kickoffTeam);
    const forward = squad.outfield[0];
    forward.x = PITCH.midX - kickoffTeam.side * 16;
    forward.y = PITCH.midY;
    this.ball.owner = forward;
    this.ball.lastTouch = forward;
    this.state = 'kickoff';
    this.stateTimer = MATCH.kickoffCountdownSeconds;
    this.pickControlled();
  }

  // The human steers the home outfielder who has the ball, or the one
  // nearest to it when nobody does.
  pickControlled() {
    if (this.ball.owner && this.ball.owner.team === this.home.team && this.ball.owner.role === 'outfield') {
      this.controlled = this.ball.owner;
      return;
    }
    let best = null, bestD = Infinity;
    for (const p of this.home.outfield) {
      const d = Math.hypot(p.x - this.ball.x, p.y - this.ball.y);
      if (d < bestD) { bestD = d; best = p; }
    }
    this.controlled = best;
  }

  // Both computer sides tire a little late in the match, which rewards
  // the human for keeping something in the tank.
  fatigueFactor() {
    const progress = 1 - this.clock / MATCH.durationSeconds;
    return 1 - 0.14 * Math.max(0, (progress - 0.6) / 0.4);
  }

  shootBall(player, dirX, dirY, power) {
    const speed = 430 + (PHYSICS.shotMaxSpeed - 430) * power;
    const loft = power > 0.55 ? (power - 0.55) * 640 : 0;
    this.ball.strike(dirX, dirY, speed, loft);
    this.ball.lastTouch = player;
    this.ball.freeTimer = 0.22;
    this.sound.kick(power);
  }

  passBall(player, mate) {
    const lead = 0.35;
    const tx = mate.x + mate.vx * lead, ty = mate.y + mate.vy * lead;
    const dist = Math.hypot(tx - player.x, ty - player.y);
    const speed = Math.max(330, Math.min(660, dist * 2.4));
    this.ball.strike(tx - player.x, ty - player.y, speed, 0);
    this.ball.lastTouch = player;
    this.ball.intendedReceiver = mate;
    this.ball.freeTimer = 0.18;
    this.sound.kick(0.3);
  }

  onLooseBall() {
    this.ball.intendedReceiver = null;
    this.shotCharge = 0;
  }

  update(dt, input) {
    if (this.ball.freeTimer > 0) this.ball.freeTimer -= dt;

    if (this.state === 'kickoff') {
      this.stateTimer -= dt;
      for (const s of this.squads) for (const p of s.all) p.update(dt);
      if (this.stateTimer <= 0) {
        this.state = 'play';
        this.sound.whistle(1);
        this.announce = 'Play is under way.';
      }
      return;
    }

    if (this.state === 'goal') {
      this.stateTimer -= dt;
      this.ball.vx = 0; this.ball.vy = 0;
      for (const s of this.squads) for (const p of s.all) p.update(dt);
      if (this.stateTimer <= 0) {
        const conceding = this.lastScorer === this.home.team ? this.away.team : this.home.team;
        this.resetKickoff(conceding);
      }
      return;
    }

    if (this.state === 'fulltime') {
      for (const s of this.squads) for (const p of s.all) { p.vx = 0; p.vy = 0; p.update(dt); }
      if (input.restartPressed || input.clicked) this.resetMatch();
      return;
    }

    // Open play.
    this.clock -= dt;
    if (this.clock <= 0) {
      this.clock = 0;
      this.state = 'fulltime';
      this.ball.owner = null;
      this.sound.whistle(3);
      this.announce = `Full time. Garuda Red ${this.score[0]}, Nusa Blue ${this.score[1]}.`;
      return;
    }

    this.pickControlled();
    this.steerHuman(input, dt);
    for (const s of this.squads) {
      for (const p of s.all) {
        if (p !== this.controlled) steerPlayer(p, this, dt);
      }
    }
    for (const s of this.squads) for (const p of s.all) p.update(dt);
    this.resolvePossession(dt);
    this.ball.update(dt);
    this.checkGoal();
  }

  steerHuman(input, dt) {
    const p = this.controlled;
    const move = input.moveVector();
    const hasBall = this.ball.owner === p;
    const sprinting = input.sprinting && p.stamina > 12 && (move.x !== 0 || move.y !== 0);
    const maxSpeed = (sprinting ? PHYSICS.sprintSpeed : PHYSICS.walkSpeed) * (hasBall ? 0.94 : 1);
    p.vx = move.x * maxSpeed;
    p.vy = move.y * maxSpeed;
    if (move.x !== 0 || move.y !== 0) {
      p.faceX = move.x;
      p.faceY = move.y;
    }
    // Sprinting on the ball burns the tank far faster than sprinting
    // without it: nobody dribbles the length of the pitch at full pace.
    const drain = sprinting ? (hasBall ? -48 : -30) : 15;
    p.stamina = Math.max(0, Math.min(100, p.stamina + drain * dt));

    if (!hasBall) {
      this.shotCharge = 0;
      // A click while defending is a lunge: poke the ball off a carrier.
      if (input.clicked) this.humanTackle(p);
      return;
    }

    // Aim at the mouse; charge the shot while the button is held.
    const aimX = input.mouseX - p.x, aimY = input.mouseY - p.y;
    if (input.mouseDown) {
      this.shotCharge = Math.min(1, this.shotCharge + dt / 0.65);
    } else if (this.shotCharge > 0.03) {
      this.shootBall(p, aimX, aimY, 0.25 + this.shotCharge * 0.75);
      this.shotCharge = 0;
    } else {
      this.shotCharge = 0;
    }
    if (input.passPressed) {
      const mate = this.pickPassTarget(p, aimX, aimY);
      if (mate) this.passBall(p, mate);
    }
  }

  pickPassTarget(player, aimX, aimY) {
    const aimLen = Math.hypot(aimX, aimY) || 1;
    let best = null, bestScore = -Infinity;
    for (const mate of this.home.outfield) {
      if (mate === player) continue;
      const dx = mate.x - player.x, dy = mate.y - player.y;
      const dist = Math.hypot(dx, dy) || 1;
      const alignment = (dx * aimX + dy * aimY) / (dist * aimLen);
      const score = alignment * 2 - dist * 0.0012;
      if (score > bestScore) { bestScore = score; best = mate; }
    }
    return best;
  }

  humanTackle(p) {
    const carrier = this.ball.owner;
    if (!carrier || carrier.team === p.team) return;
    if (Math.hypot(carrier.x - p.x, carrier.y - p.y) > PHYSICS.tackleRange + 8) return;
    carrier.stunned = 0.55;
    this.ball.owner = null;
    this.ball.strike(p.faceX, p.faceY, 230);
    this.ball.lastTouch = p;
    this.ball.freeTimer = 0.25;
    this.onLooseBall();
  }

  // Who ends up with a loose ball: a catch for a keeper, a deflection
  // for a fast shot at him, and a clean take for anyone it rolls to.
  resolvePossession(dt) {
    const ball = this.ball;
    if (ball.owner) {
      const owner = ball.owner;
      if (owner.role !== 'keeper') {
        // A keeper who reaches a carrier who is not in full sprint
        // smothers the ball and takes it off his toes.
        const enemy = this.squads.find((s) => s.team !== owner.team).keeper;
        const carrierSpeed = Math.hypot(owner.vx, owner.vy);
        if (carrierSpeed <= 255 && Math.hypot(enemy.x - owner.x, enemy.y - owner.y) < 23) {
          ball.owner = enemy;
          enemy.holdTimer = 0;
          ball.vx = 0; ball.vy = 0;
        }
        return;
      }
      if (owner.role === 'keeper') {
        owner.holdTimer += dt;
        if (owner.holdTimer > 0.75) {
          owner.holdTimer = 0;
          const mate = bestPassTarget(owner, this) ?? owner;
          const dirY = (mate.y - owner.y) / 300;
          ball.strike(owner.team.side, dirY, 590, 330);
          ball.lastTouch = owner;
          ball.freeTimer = 0.3;
          this.sound.kick(0.55);
        }
      }
      return;
    }
    if (ball.z > 64) return;

    for (const squad of this.squads) {
      for (const p of squad.all) {
        if (p.stunned > 0) continue; // a tackled man cannot win the loose ball
        const d = Math.hypot(p.x - ball.x, p.y - ball.y);
        const reach = PHYSICS.playerRadius + PHYSICS.ballRadius + 3;
        if (d > reach) continue;
        if (p.role === 'keeper') {
          if (ball.freeTimer > 0) continue; // a parried ball cannot be parried again at once
          if (ball.speed < 340) {
            ball.owner = p; p.holdTimer = 0; ball.vx = 0; ball.vy = 0;
            return;
          }
          // Too hot to hold: parry it away from the goal.
          ball.strike(ball.x - (squad.team.side === 1 ? PITCH.left : PITCH.right), (Math.random() - 0.5), 380);
          ball.freeTimer = 0.3;
          this.sound.kick(0.7);
          return;
        }
        const isReceiver = ball.intendedReceiver === p;
        if (ball.speed < 300 || isReceiver) {
          if (ball.freeTimer > 0 && !isReceiver) continue;
          ball.owner = p;
          ball.intendedReceiver = null;
          return;
        }
      }
    }
  }

  checkGoal() {
    const side = this.ball.goalScored();
    if (side === 0 || this.state !== 'play') return;
    // The side whose goal was breached: right goal belongs to Nusa Blue.
    const scorer = side === 1 ? this.home.team : this.away.team;
    if (scorer === this.home.team) this.score[0]++;
    else this.score[1]++;
    this.lastScorer = scorer;
    this.state = 'goal';
    this.stateTimer = MATCH.goalCelebrationSeconds;
    this.ball.owner = null;
    this.sound.cheer();
    this.sound.whistle(1);
    this.announce = `Goal for ${scorer.name}. ${this.score[0]} to ${this.score[1]}.`;
  }
}
