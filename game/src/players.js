// players.js — the footballers: one class for a player's body (position, pace,
// stamina, facing) and the factory that lays a five-a-side squad out on its
// formation spots. Brains live in ai.js; this file is only what a player IS.

import { FORMATION, PITCH, PLAYER_RADIUS, TEAMS } from './config.js';

export const WALK_SPEED = 150;
export const RUN_SPEED = 218;
export const SPRINT_SPEED = 272;

export class Player {
  constructor(teamIndex, spot, rng) {
    this.team = teamIndex;
    this.role = spot.role;
    this.def = TEAMS[teamIndex];
    // Home spot: formation fractions run from a team's own goal to the far one,
    // so a team attacking left has its fractions mirrored.
    const dir = this.def.attacks;
    const fx = dir > 0 ? spot.fx : 1 - spot.fx;
    this.home = {
      x: PITCH.x + fx * PITCH.width,
      y: PITCH.y + spot.fy * PITCH.height,
    };
    this.x = this.home.x;
    this.y = this.home.y;
    this.vx = 0;
    this.vy = 0;
    this.radius = PLAYER_RADIUS;
    this.facing = dir > 0 ? 0 : Math.PI;
    this.stamina = 1;
    this.sprinting = false;
    this.controlled = false; // the human's current player (SENJA only)
    this.celebrate = 0; // seconds of arms-up celebration left
    this.stumble = 0; // seconds of lost footing after a failed tackle
    this.kickCooldown = 0; // seconds until this player may strike the ball again
    this.decisionCooldown = rng.range(0, 0.4); // AI think-tick offset
    this.skin = this.def.skin[rng.int(0, this.def.skin.length - 1)];
    this.number = 0; // set by makeSquad
    this.wantX = this.x; // movement wish, set by ai.js or the human controls
    this.wantY = this.y;
    this.wantSprint = false;
  }

  get isKeeper() {
    return this.role === 'GK';
  }

  speedNow() {
    const base = this.sprintingNow ? SPRINT_SPEED : RUN_SPEED;
    return base * (0.72 + 0.28 * this.stamina);
  }

  get sprintingNow() {
    return this.sprinting && this.stamina > 0.08;
  }

  /** Move towards the wished point at the player's pace; returns distance left. */
  move(dt) {
    const dx = this.wantX - this.x;
    const dy = this.wantY - this.y;
    const dist = Math.hypot(dx, dy);
    if (this.stumble > 0) {
      this.stumble -= dt;
      this.vx *= 0.8;
      this.vy *= 0.8;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      return dist;
    }
    const speed = dist > 4 ? this.speedNow() : 0;
    if (dist > 1) {
      this.vx = (dx / dist) * Math.min(speed, dist / Math.max(dt, 0.001));
      this.vy = (dy / dist) * Math.min(speed, dist / Math.max(dt, 0.001));
      this.facing = Math.atan2(this.vy, this.vx);
    } else {
      this.vx = 0;
      this.vy = 0;
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    // Stamina: sprinting drains, everything else slowly restores.
    if (this.sprintingNow && dist > 4) this.stamina = Math.max(0, this.stamina - dt * 0.16);
    else this.stamina = Math.min(1, this.stamina + dt * 0.045);
    if (this.kickCooldown > 0) this.kickCooldown -= dt;
    if (this.celebrate > 0) this.celebrate -= dt;
    return dist;
  }

  /** Keep the player on the pitch (keepers may step a little beyond their line). */
  clampToPitch() {
    const m = this.isKeeper ? 6 : PLAYER_RADIUS;
    this.x = Math.min(PITCH.right - m + (this.isKeeper ? 22 : 0), Math.max(PITCH.x + m - (this.isKeeper ? 22 : 0), this.x));
    this.y = Math.min(PITCH.bottom - m, Math.max(PITCH.y + m, this.y));
  }
}

/** Build both squads; numbers run 1 (keeper) to 5 down the formation list. */
export function makeSquads(rng) {
  return TEAMS.map((def, teamIndex) =>
    FORMATION.map((spot, i) => {
      const player = new Player(teamIndex, spot, rng);
      player.number = i + 1;
      return player;
    }),
  );
}

/** Everyone back to formation spots, e.g. for a kickoff. */
export function resetToFormation(squads) {
  for (const squad of squads) {
    for (const player of squad) {
      player.x = player.home.x;
      player.y = player.home.y;
      player.vx = 0;
      player.vy = 0;
      player.wantX = player.home.x;
      player.wantY = player.home.y;
      player.stamina = Math.min(1, player.stamina + 0.25);
      player.celebrate = 0;
      player.stumble = 0;
    }
  }
}
