// ai.js — the two team brains. Every frame each squad is coached: players are
// given a point to run to (and whether to sprint), the player on the ball decides
// whether to dribble, pass or shoot, the nearest defenders press it, and the
// keeper minds his line. The human's selected player is skipped here — input.js
// and match.js drive that one — but his team-mates are coached like anyone else.

import { GOAL_WIDTH, PITCH } from './config.js';

const PASS_SPEED = 470;
const SHOT_RANGE = 330;

export function goalMouth(teamDef) {
  return {
    x: teamDef.attacks > 0 ? PITCH.right : PITCH.x,
    y: PITCH.cy,
  };
}

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function nearestFoe(player, foes) {
  let best = null;
  let bestDist = Infinity;
  for (const foe of foes) {
    const d = dist(player, foe);
    if (d < bestDist) {
      bestDist = d;
      best = foe;
    }
  }
  return { foe: best, dist: bestDist };
}

/** How much clear grass a player stands in: distance to the nearest opponent. */
function openness(player, foes) {
  return nearestFoe(player, foes).dist;
}

/** Pick the team-mate a pass should go to, and the point to play it into. */
export function bestPass(owner, mates, foes, rng) {
  const goal = goalMouth(owner.def);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    if (mate === owner || mate.isKeeper) continue;
    const d = dist(owner, mate);
    if (d < 30 || d > 560) continue;
    const forward = (goal.x - mate.x) * owner.def.attacks; // smaller = closer to their goal... sign care below
    const progress = -forward * owner.def.attacks; // how far up the pitch the mate is
    const score = openness(mate, foes) * 1.4 + progress * 0.55 - d * 0.25 + rng.range(0, 26);
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  if (!best) return null;
  const flight = dist(owner, best) / PASS_SPEED;
  return {
    player: best,
    x: best.x + best.vx * flight * 0.85,
    y: best.y + best.vy * flight * 0.85,
  };
}

/** Play a pass: firm along the ground, a little lifted if it is a long one. */
export function playPass(ball, owner, target, sound) {
  const d = Math.hypot(target.x - ball.x, target.y - ball.y);
  ball.kickToward(target.x, target.y, Math.min(640, 330 + d * 0.75), d > 300 ? 0.12 : 0);
  ball.lastTouch = owner.team;
  owner.kickCooldown = 0.35;
  sound?.kick(0.35);
}

/** Shoot at the far corner of the goal the owner attacks; far shots get lift. */
export function playShot(ball, owner, rng, sound) {
  const goal = goalMouth(owner.def);
  const corner = rng.pick([-1, 1]);
  const ty = goal.y + corner * (GOAL_WIDTH / 2 - 14) * rng.range(0.4, 1);
  const d = Math.hypot(goal.x - ball.x, ty - ball.y);
  const power = Math.min(880, 560 + d * 0.55);
  ball.kickToward(goal.x, ty, power, d > 240 ? 0.3 : 0.08);
  ball.lastTouch = owner.team;
  owner.kickCooldown = 0.5;
  sound?.kick(0.95);
}

function coachKeeper(world, keeper, dt) {
  const { ball } = world;
  const lineX = keeper.def.attacks > 0 ? PITCH.x + 16 : PITCH.right - 16;
  const goalY = PITCH.cy;
  let tx = lineX;
  let ty = goalY + (ball.y - goalY) * 0.62;
  ty = Math.max(goalY - GOAL_WIDTH / 2 - 26, Math.min(goalY + GOAL_WIDTH / 2 + 26, ty));
  // Rush a loose ball that is about to reach the box; otherwise hold the line.
  if (!ball.owner && ball.z < 30 && Math.abs(ball.x - lineX) < 95 && Math.abs(ball.y - goalY) < 120) {
    tx = ball.x;
    ty = ball.y;
  }
  keeper.wantX = tx;
  keeper.wantY = ty;
  keeper.wantSprint = Math.abs(ball.x - lineX) < 130;
  keeper.sprinting = keeper.wantSprint;
  // With the ball in his hands the keeper waits a beat, then launches it long.
  if (ball.owner === keeper) {
    keeper.holdTime = (keeper.holdTime ?? 0) + dt;
    keeper.wantX = keeper.x;
    keeper.wantY = keeper.y;
    if (keeper.holdTime > 0.8) {
      keeper.holdTime = 0;
      const mates = world.squads[keeper.team].filter((p) => !p.isKeeper);
      const target = mates.reduce((a, b) => (Math.abs(b.x - PITCH.cx) < Math.abs(a.x - PITCH.cx) ? b : a));
      ball.kickToward(target.x + keeper.def.attacks * 120, target.y, 700, 0.5);
      ball.lastTouch = keeper.team;
      keeper.kickCooldown = 0.6;
      world.sound?.kick(0.8);
    }
  } else {
    keeper.holdTime = 0;
  }
}

function coachOwner(world, owner, dt) {
  const { ball, squads, rng, sound } = world;
  const foes = squads[1 - owner.team];
  const mates = squads[owner.team];
  const goal = goalMouth(owner.def);
  const distGoal = Math.hypot(goal.x - owner.x, goal.y - owner.y);
  const pressure = nearestFoe(owner, foes);

  owner.decisionCooldown -= dt;
  // Dribble: head for goal, bending away from the nearest marker.
  let tx = goal.x;
  let ty = goal.y + Math.sin(owner.x * 0.01) * 30;
  if (pressure.foe && pressure.dist < 95) {
    ty = owner.y + (owner.y < pressure.foe.y ? -70 : 70);
    tx = owner.x + owner.def.attacks * 120;
  }
  owner.wantX = tx;
  owner.wantY = ty;
  owner.wantSprint = distGoal > 190 && pressure.dist > 60;
  owner.sprinting = owner.wantSprint && owner.stamina > 0.25;

  if (owner.kickCooldown > 0 || owner.decisionCooldown > 0) return;
  owner.decisionCooldown = 0.22;

  if (distGoal < SHOT_RANGE && rng.chance(0.55)) {
    playShot(ball, owner, rng, sound);
    return;
  }
  const pressed = pressure.dist < 62;
  const pass = bestPass(owner, mates, foes, rng);
  if (pass && (pressed || rng.chance(0.4))) {
    playPass(ball, owner, pass, sound);
    return;
  }
  if (pressed && rng.chance(0.5)) {
    // No pass on and a man on his back: knock it long towards the corner.
    ball.kickToward(goal.x, owner.y < PITCH.cy ? PITCH.y + 60 : PITCH.bottom - 60, 640, 0.35);
    ball.lastTouch = owner.team;
    owner.kickCooldown = 0.5;
    sound?.kick(0.7);
  }
}

function coachChaser(world, chaser) {
  const { ball } = world;
  // Run at the ball, aiming a step ahead of where it is rolling.
  const lead = ball.predict(0.25);
  chaser.wantX = ball.owner ? ball.x : lead.x;
  chaser.wantY = ball.owner ? ball.y : lead.y;
  chaser.wantSprint = dist(chaser, ball) > 60;
  chaser.sprinting = chaser.wantSprint;
}

function tryTackle(world, tackler, owner) {
  const { rng, sound } = world;
  if (tackler.kickCooldown > 0 || tackler.stumble > 0) return;
  if (dist(tackler, owner) > 27) return;
  tackler.decisionCooldown -= 1; // evaluated by caller cadence; cheap guard
  if (!rng.chance(0.4)) return;
  tackler.kickCooldown = 0.7;
  if (rng.chance(0.52)) {
    world.ball.owner = tackler;
    world.ball.lastTouch = tackler.team;
    tackler.facing = Math.atan2(owner.y - tackler.y, owner.x - tackler.x);
    sound?.thud();
  } else {
    tackler.stumble = 0.55;
    sound?.thud();
  }
}

/**
 * Coach one squad for this frame. `world` carries ball, squads, rng, sound and
 * humanIndex (the team the human plays, or -1 when both teams are AI in demo).
 */
export function coachTeam(world, teamIndex, dt) {
  const { ball, squads } = world;
  const squad = squads[teamIndex];
  const foes = squads[1 - teamIndex];
  const owner = ball.owner;
  const weHaveBall = owner && owner.team === teamIndex;
  const theyHaveBall = owner && owner.team !== teamIndex;

  // Rank our outfielders by distance to the ball: the first presses, the second
  // covers, the rest hold a shape shifted towards the ball.
  const outfield = squad.filter((p) => !p.isKeeper);
  const byBall = [...outfield].sort((a, b) => dist(a, ball) - dist(b, ball));

  for (const player of squad) {
    if (player.isKeeper) {
      coachKeeper(world, player, dt);
      continue;
    }
    if (player === owner) {
      coachOwner(world, player, dt);
      continue;
    }
    if (player.controlled) continue; // the human drives this one

    const rank = byBall.indexOf(player);
    if (!owner && rank === 0) {
      coachChaser(world, player); // loose ball: nearest man goes to it
    } else if (theyHaveBall && rank === 0) {
      coachChaser(world, player); // press the carrier
      player.decisionCooldown -= dt;
      if (player.decisionCooldown <= 0) {
        player.decisionCooldown = 0.3;
        tryTackle(world, player, owner);
      }
    } else if (theyHaveBall && rank === 1) {
      // Cover: goal-side of the ball, between it and our goal.
      const gx = player.def.attacks > 0 ? PITCH.x : PITCH.right;
      player.wantX = ball.x + (gx - ball.x) * 0.22;
      player.wantY = ball.y + (PITCH.cy - ball.y) * 0.22;
      player.wantSprint = dist(player, ball) > 150;
      player.sprinting = player.wantSprint;
    } else if (weHaveBall) {
      // Support: push up past home, spread wide, offer an angle.
      const push = 0.16 * player.def.attacks;
      player.wantX = player.home.x + push * PITCH.width * 0.4 + (ball.x - PITCH.cx) * 0.12;
      player.wantY = player.home.y + (ball.y - player.home.y) * 0.25;
      player.wantSprint = false;
      player.sprinting = false;
    } else {
      // Defensive shape: home pulled a little towards the ball.
      player.wantX = player.home.x + (ball.x - player.home.x) * 0.18;
      player.wantY = player.home.y + (ball.y - player.home.y) * 0.22;
      player.wantSprint = false;
      player.sprinting = false;
    }
  }
}
