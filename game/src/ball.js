// ball.js — the ball: a ground position, a velocity, and a height above the pitch
// so a chipped shot visibly rises and drops. Whoever owns it dribbles it at their
// feet; when it is loose it rolls, bounces and slows until someone traps it.

import { BALL_RADIUS, PITCH } from './config.js';

const GRAVITY = 1500; // px/s^2 pulling a lifted ball back down
const GROUND_FRICTION = 0.55; // of speed kept per second while rolling... applied below
const BOUNCE_KEEP = 0.55; // of vertical speed kept on a bounce
const AIR_DRAG = 0.12;

export class Ball {
  constructor() {
    this.reset(PITCH.cx, PITCH.cy);
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.z = 0;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.owner = null; // a Player, or null while the ball is loose
    this.lastTouch = null; // team index that touched it last (for restarts)
    this.spin = 0; // visual rotation, radians
  }

  speed() {
    return Math.hypot(this.vx, this.vy);
  }

  /** Strike the ball towards a point; lift 0..1 raises it off the ground. */
  kickToward(tx, ty, speed, lift = 0) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const dist = Math.hypot(dx, dy) || 1;
    this.vx = (dx / dist) * speed;
    this.vy = (dy / dist) * speed;
    this.vz = lift * 620;
    this.owner = null;
  }

  kickVector(vx, vy, lift = 0) {
    this.vx = vx;
    this.vy = vy;
    this.vz = lift * 620;
    this.owner = null;
  }

  update(dt) {
    if (this.owner) {
      // Dribbled: carried just ahead of the owner's boots.
      const o = this.owner;
      const fx = Math.cos(o.facing);
      const fy = Math.sin(o.facing);
      this.x = o.x + fx * (BALL_RADIUS + 12);
      this.y = o.y + fy * (BALL_RADIUS + 12);
      this.z = 0;
      this.vx = o.vx;
      this.vy = o.vy;
      this.vz = 0;
      this.spin += dt * 4;
      return;
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.z > 0 || this.vz > 0) {
      this.vz -= GRAVITY * dt;
      this.z += this.vz * dt;
      if (this.z <= 0) {
        this.z = 0;
        this.vz = Math.abs(this.vz) > 140 ? -this.vz * BOUNCE_KEEP : 0;
      }
    }
    const drag = Math.max(0, 1 - AIR_DRAG * dt);
    const roll = Math.pow(GROUND_FRICTION, dt);
    const keep = this.z > 0 ? drag : roll;
    this.vx *= keep;
    this.vy *= keep;
    if (this.z === 0 && this.speed() < 6) {
      this.vx = 0;
      this.vy = 0;
    }
    this.spin += dt * this.speed() * 0.06;
  }

  /** Where the ball will be in `seconds` if nobody touches it (for lead passes). */
  predict(seconds) {
    const keep = Math.pow(GROUND_FRICTION, seconds);
    return {
      x: this.x + (this.vx * (1 - keep)) / -Math.log(GROUND_FRICTION) || this.x,
      y: this.y + (this.vy * (1 - keep)) / -Math.log(GROUND_FRICTION) || this.y,
    };
  }
}
