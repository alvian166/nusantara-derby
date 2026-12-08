// ai.js — the brains of every footballer the human is not steering:
// keepers guard their line, defenders press and cover, attackers make
// support runs, and a computer ball-carrier dribbles, passes under
// pressure and shoots when the goal is close enough to smell.

import { PITCH, GOAL, PHYSICS } from './config.js';

// The goal line a team attacks: Garuda Red (side +1) shoot at the right.
export function attackedGoalX(team) {
  return team.side === 1 ? PITCH.right : PITCH.left;
}

export function ownGoalX(team) {
  return team.side === 1 ? PITCH.left : PITCH.right;
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function nearestOf(players, point, exclude = null) {
  let best = null, bestD = Infinity;
  for (const p of players) {
    if (p === exclude) continue;
    const d = distance(p, point);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

// One AI player's orders for this frame: run somewhere, or act on the ball.
// Returns nothing; it sets the player's velocity via moveToward and may
// strike the ball through the match's action helpers.
export function steerPlayer(player, match, dt) {
  const ball = match.ball;
  const squad = match.squadOf(player);
  const mates = squad.outfield;
  const carrier = ball.owner;
  const fatigue = match.fatigueFactor(player.team);

  if (player.role === 'keeper') return steerKeeper(player, match, dt, fatigue);

  const myTeamHasBall = carrier && carrier.team === player.team;
  const theirCarrier = carrier && carrier.team !== player.team;

  if (carrier === player) return carryBall(player, match, dt, fatigue);

  if (!carrier) {
    // Loose ball: the closest man on each side races to it.
    if (nearestOf(mates, ball) === player) {
      player.moveToward(ball.x, ball.y, PHYSICS.aiSpeed * fatigue, dt);
    } else {
      holdShape(player, match, 0.25, fatigue, dt);
    }
    return;
  }

  if (myTeamHasBall) {
    // Support: push up with the move, spread into passing lanes.
    holdShape(player, match, 0.45, fatigue, dt, true);
    return;
  }

  if (theirCarrier) {
    const presser = nearestOf(mates, carrier);
    const second = nearestOf(mates, carrier, presser);
    if (player === presser) {
      player.moveToward(carrier.x, carrier.y, PHYSICS.aiSpeed * 1.05 * fatigue, dt);
    } else if (player === second) {
      // Goal-side cover: stand between the carrier and our goal.
      const gx = ownGoalX(player.team);
      player.moveToward((carrier.x + gx) / 2, (carrier.y + PITCH.midY) / 2, PHYSICS.aiSpeed * fatigue, dt);
    } else {
      holdShape(player, match, -0.2, fatigue, dt);
    }
    // Whoever the carrier runs into may poke the ball off him.
    tryTackle(player, carrier, match);
  }
}

// Keep shape: drift toward the formation spot, leaned toward the ball's
// x by `lean` (positive leans upfield when attacking, negative drops back).
function holdShape(player, match, lean, fatigue, dt, attacking = false) {
  const spot = player.formationSpot();
  const shift = (match.ball.x - PITCH.midX) * lean * player.team.side * (attacking ? 1 : 0.6);
  player.moveToward(spot.x + shift, spot.y, PHYSICS.aiSpeed * 0.82 * fatigue, dt);
}

function steerKeeper(keeper, match, dt, fatigue) {
  const ball = match.ball;
  if (ball.owner === keeper) {
    keeper.vx = 0; keeper.vy = 0;
    return; // match.js times the punt
  }
  const lineX = ownGoalX(keeper.team) + (keeper.team.side === 1 ? 24 : -24);
  // Track the ball's height on the line, staying inside the posts' reach.
  const mTop = PITCH.midY - GOAL.mouth / 2 - 6;
  const mBottom = PITCH.midY + GOAL.mouth / 2 + 6;
  const targetY = Math.max(mTop, Math.min(mBottom, ball.y));
  // A carrier bearing down on the goal is rushed and smothered —
  // unless he is in full sprint, when the keeper holds his line instead.
  if (ball.owner && ball.owner.team !== keeper.team
      && Math.hypot(ball.owner.vx, ball.owner.vy) <= 255
      && distance(keeper, ball.owner) < 100) {
    keeper.moveToward(ball.owner.x, ball.owner.y, PHYSICS.keeperSpeed * fatigue, dt);
    return;
  }
  // A fast shot on its way: stay on the line and step to where the
  // ball will cross it — charging at the ball just opens the goal.
  const flyingAtGoal = !ball.owner && ball.speed > 300
    && ((keeper.team.side === 1 && ball.vx < 0) || (keeper.team.side === -1 && ball.vx > 0));
  if (flyingAtGoal) {
    const t = (lineX - ball.x) / ball.vx;
    const predictedY = Math.max(mTop, Math.min(mBottom, ball.y + ball.vy * t));
    keeper.moveToward(lineX, predictedY, PHYSICS.keeperSpeed * fatigue, dt);
    return;
  }
  // A slow loose ball near the goal is his to claim; otherwise he
  // holds the line and tracks the ball's height.
  const threat = Math.abs(ball.x - ownGoalX(keeper.team)) < 170 && !ball.owner && ball.speed < 260;
  if (threat && distance(keeper, ball) < 120) {
    keeper.moveToward(ball.x, ball.y, PHYSICS.keeperSpeed * fatigue, dt);
  } else {
    keeper.moveToward(lineX, targetY, PHYSICS.keeperSpeed * fatigue, dt);
  }
}

// A computer carrier: dribble at the goal, swerve away from the nearest
// marker, shoot inside range, and pass when a challenge closes in.
function carryBall(player, match, dt, fatigue) {
  const ball = match.ball;
  const goalX = attackedGoalX(player.team);
  const distGoal = Math.abs(goalX - player.x);
  const opponents = match.squadOf(player.team === match.squads[0].team ? match.squads[1].team : match.squads[0].team).all;
  const marker = nearestOf(opponents, player);
  const markerDist = marker ? distance(marker, player) : 999;

  if (distGoal < 270 && ball.z === 0) {
    const aimY = PITCH.midY + (Math.random() - 0.5) * GOAL.mouth * 0.7;
    match.shootBall(player, goalX - player.x, aimY - player.y, 0.55 + Math.random() * 0.35);
    return;
  }
  if (markerDist < 52) {
    const mate = bestPassTarget(player, match);
    if (mate && Math.random() < 0.8) {
      match.passBall(player, mate);
      return;
    }
  }
  // Dribble: at the goal, veering away from the marker's side.
  let ty = PITCH.midY + (player.formationSpot().y - PITCH.midY) * 0.35;
  if (marker && markerDist < 130) ty += (player.y < marker.y ? -1 : 1) * 60;
  player.moveToward(goalX, ty, PHYSICS.aiSpeed * 0.94 * fatigue, dt);
}

// The teammate most worth a pass: forward of the ball and in space.
export function bestPassTarget(player, match) {
  const squad = match.squadOf(player);
  const opponents = match.squads.find((s) => s.team !== player.team).all;
  let best = null, bestScore = -Infinity;
  for (const mate of squad.outfield) {
    if (mate === player) continue;
    const forward = (mate.x - player.x) * player.team.side;
    const marker = nearestOf(opponents, mate);
    const space = marker ? distance(marker, mate) : 200;
    const score = forward * 1.4 + space - distance(player, mate) * 0.35;
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best;
}

// A presser who arrives on the carrier's toes pokes the ball loose.
// A carrier in full sprint is past a man chasing him — but a defender
// standing goal-side of him, in his path, wins the ball at any speed.
function tryTackle(presser, carrier, match) {
  if (presser.tackleCooldown > 0 || carrier.stunned > 0) return;
  const goalSide = (presser.x - carrier.x) * carrier.team.side > -4;
  if (!goalSide && Math.hypot(carrier.vx, carrier.vy) > 255) return;
  if (distance(presser, carrier) > PHYSICS.tackleRange) return;
  presser.tackleCooldown = 1.1;
  carrier.stunned = 0.55;
  const ball = match.ball;
  ball.owner = null;
  ball.strike(presser.faceX, presser.faceY, 240);
  ball.lastTouch = presser;
  ball.freeTimer = 0.25; // the tackling side gets first run at the loose ball
  match.onLooseBall();
}
