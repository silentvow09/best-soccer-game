// match.js — the match itself: the state machine (title, kickoff, play, goal
// celebration, full time), the clock and score, the human's controls, trapping,
// keeper saves, goals and restarts. ai.js decides where players want to go; this
// file moves everyone, moves the ball, and says what just happened.

import { DISPLAY_MINUTES, GOAL_WIDTH, MATCH_SECONDS, PITCH, TEAMS } from './config.js';
import { Ball } from './ball.js';
import { makeSquads, resetToFormation } from './players.js';
import { bestPass, coachTeam, playPass, playShot } from './ai.js';

export const HUMAN_TEAM = 0;

export class Match {
  constructor(rng, sound, input) {
    this.rng = rng;
    this.sound = sound;
    this.input = input;
    this.ball = new Ball();
    this.squads = makeSquads(rng);
    this.state = 'title';
    this.demo = true; // on the title screen both teams are AI-run
    this.frozen = false; // staged screenshot scenes set this
    this.score = [0, 0];
    this.elapsed = 0; // seconds of play so far
    this.stateTime = 0; // seconds in the current state
    this.freeze = 0; // brief hold after a restart
    this.banner = '';
    this.lastScorer = null;
    this.particles = []; // goal confetti
    this.excitement = 0.25;
    this.shootHeld = false;
    this.shootCharge = 0;
    this.setControlled(this.nearestHumanOutfielder());
    this.placeKickoff(1);
  }

  // ---- helpers -----------------------------------------------------------

  allPlayers() {
    return [...this.squads[0], ...this.squads[1]];
  }

  nearestHumanOutfielder() {
    let best = null;
    let bestDist = Infinity;
    for (const p of this.squads[HUMAN_TEAM]) {
      if (p.isKeeper) continue;
      const d = Math.hypot(p.x - this.ball.x, p.y - this.ball.y);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best;
  }

  setControlled(player) {
    for (const p of this.squads[HUMAN_TEAM]) p.controlled = p === player;
    this.controlled = player;
  }

  displayClock() {
    const shown = Math.min(DISPLAY_MINUTES, (this.elapsed / MATCH_SECONDS) * DISPLAY_MINUTES);
    const minutes = Math.floor(shown);
    const seconds = Math.floor((shown - minutes) * 60);
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

  winner() {
    if (this.score[0] === this.score[1]) return -1;
    return this.score[0] > this.score[1] ? 0 : 1;
  }

  // ---- flow ---------------------------------------------------------------

  startMatch() {
    this.demo = false;
    this.score = [0, 0];
    this.elapsed = 0;
    this.placeKickoff(1); // ARUS kicks off the match
    this.state = 'kickoff';
    this.stateTime = 0;
    this.banner = 'KICK OFF';
  }

  placeKickoff(concededBy) {
    resetToFormation(this.squads);
    this.ball.reset(PITCH.cx, PITCH.cy);
    // The team that conceded takes the kickoff: a midfielder on the ball.
    const taker = this.squads[concededBy].find((p) => p.role === 'MF');
    taker.x = PITCH.cx - TEAMS[concededBy].attacks * 16;
    taker.y = PITCH.cy;
    taker.facing = TEAMS[concededBy].attacks > 0 ? 0 : Math.PI;
    this.ball.owner = taker;
    this.ball.lastTouch = concededBy;
    if (!this.demo) this.setControlled(this.nearestHumanOutfielder());
  }

  onGoal(scoringTeam) {
    this.score[scoringTeam] += 1;
    this.state = 'goal';
    this.stateTime = 0;
    this.banner = 'GOAL!';
    this.lastScorer = this.ball.lastTouch === scoringTeam ? this.ball.owner : null;
    const scorer = this.allPlayers().filter((p) => p.team === scoringTeam);
    for (const p of scorer) if (this.rng.chance(0.7)) p.celebrate = 2.4;
    this.spawnConfetti(scoringTeam);
    this.sound?.whistle();
    this.sound?.cheer();
    this.excitement = 1;
  }

  spawnConfetti(teamIndex) {
    const colors = [TEAMS[teamIndex].shirt, '#ffffff', '#ffd23e', TEAMS[1 - teamIndex].shirt];
    const gx = TEAMS[teamIndex].attacks > 0 ? PITCH.right : PITCH.x;
    for (let i = 0; i < 90; i++) {
      this.particles.push({
        x: gx + this.rng.range(-30, 30),
        y: PITCH.cy + this.rng.range(-90, 90),
        vx: this.rng.range(-160, 160) - TEAMS[teamIndex].attacks * 60,
        vy: this.rng.range(-260, -40),
        life: this.rng.range(0.8, 1.9),
        age: 0,
        color: this.rng.pick(colors),
        size: this.rng.range(3, 6),
      });
    }
  }

  restartAt(x, y, entitledTeam) {
    // Ball back in play at a spot, in the hands of the nearest entitled player.
    this.ball.reset(
      Math.min(PITCH.right - 14, Math.max(PITCH.x + 14, x)),
      Math.min(PITCH.bottom - 14, Math.max(PITCH.y + 14, y)),
    );
    let best = null;
    let bestDist = Infinity;
    for (const p of this.squads[entitledTeam]) {
      const d = Math.hypot(p.x - this.ball.x, p.y - this.ball.y);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    best.x = this.ball.x - TEAMS[entitledTeam].attacks * 4;
    best.y = this.ball.y;
    this.ball.owner = best;
    this.ball.lastTouch = entitledTeam;
    this.freeze = 0.7;
    if (!this.demo && entitledTeam !== HUMAN_TEAM) this.setControlled(this.nearestHumanOutfielder());
  }

  // ---- human controls -------------------------------------------------------

  driveHuman(dt) {
    const p = this.controlled;
    if (!p || this.demo) return;
    const input = this.input;
    const move = input.moveVector();
    const sprint = input.isDown('ShiftLeft', 'ShiftRight');
    p.sprinting = sprint;
    if (move.x !== 0 || move.y !== 0) {
      p.wantX = p.x + move.x * 60;
      p.wantY = p.y + move.y * 60;
      p.facing = Math.atan2(move.y, move.x);
    } else {
      p.wantX = p.x;
      p.wantY = p.y;
      if (this.ball.owner !== p) {
        p.facing = Math.atan2(this.ball.y - p.y, this.ball.x - p.x);
      }
    }

    if (input.wasTapped('KeyL', 'Tab')) {
      this.setControlled(this.nearestHumanOutfielder());
    }

    const ball = this.ball;
    if (ball.owner === p) {
      if (input.wasTapped('Space')) {
        const aim = input.aimPoint(performance.now());
        let target = null;
        if (aim) {
          let bestMate = null;
          let bestDist = Infinity;
          for (const mate of this.squads[HUMAN_TEAM]) {
            if (mate === p || mate.isKeeper) continue;
            const d = Math.hypot(mate.x - aim.x, mate.y - aim.y);
            if (d < bestDist) {
              bestDist = d;
              bestMate = mate;
            }
          }
          if (bestMate) {
            const flight = Math.hypot(bestMate.x - ball.x, bestMate.y - ball.y) / 470;
            target = { player: bestMate, x: bestMate.x + bestMate.vx * flight * 0.85, y: bestMate.y + bestMate.vy * flight * 0.85 };
          }
        }
        if (!target) target = bestPass(p, this.squads[HUMAN_TEAM], this.squads[1 - HUMAN_TEAM], this.rng);
        if (target) playPass(ball, p, target, this.sound);
      }
      const shooting = input.isDown('KeyK', 'KeyX');
      if (shooting) {
        this.shootCharge = Math.min(1, this.shootCharge + dt * 1.6);
      } else if (this.shootHeld) {
        // Released: strike it, harder and higher the longer it was charged.
        const aim = input.aimPoint(performance.now());
        const gx = TEAMS[HUMAN_TEAM].attacks > 0 ? PITCH.right : PITCH.x;
        const ty = aim ? aim.y : PITCH.cy + (p.y < PITCH.cy ? 26 : -26);
        const power = 540 + this.shootCharge * 340;
        ball.kickToward(gx, ty, power, this.shootCharge * 0.4);
        ball.lastTouch = HUMAN_TEAM;
        p.kickCooldown = 0.5;
        this.sound?.kick(0.4 + this.shootCharge * 0.6);
        this.shootCharge = 0;
      }
      this.shootHeld = shooting;
    } else {
      this.shootHeld = false;
      this.shootCharge = 0;
      // Tackle: lunge for the carrier when close.
      if (input.wasTapped('KeyJ') && ball.owner && ball.owner.team !== HUMAN_TEAM) {
        const foe = ball.owner;
        if (Math.hypot(p.x - foe.x, p.y - foe.y) < 30 && p.kickCooldown <= 0) {
          p.kickCooldown = 0.7;
          if (this.rng.chance(0.58)) {
            ball.owner = p;
            ball.lastTouch = HUMAN_TEAM;
            this.sound?.thud();
          } else {
            p.stumble = 0.6;
            this.sound?.thud();
          }
        }
      }
    }
  }

  // ---- the step -------------------------------------------------------------

  update(dt) {
    if (this.frozen) return;
    this.stateTime += dt;
    this.updateParticles(dt);

    if (this.state === 'title') {
      this.runPlay(dt, true);
      if (this.input.wasTapped('Enter') || (this.input.mouse.down && this.input.anyGesture)) {
        this.sound?.unlock();
        this.startMatch();
      }
      return;
    }
    if (this.state === 'kickoff') {
      this.runPlay(dt, true); // players may settle, the clock does not run
      if (this.stateTime > 1.4) {
        this.state = 'play';
        this.banner = '';
        this.sound?.whistle();
      }
      return;
    }
    if (this.state === 'goal') {
      this.runPlay(dt, true);
      if (this.stateTime > 2.6) {
        // The team that conceded takes the restart kickoff.
        this.placeKickoff(this.lastGoalTeam === 0 ? 1 : 0);
        this.state = 'kickoff';
        this.stateTime = 0;
        this.banner = 'KICK OFF';
      }
      return;
    }
    if (this.state === 'fulltime') {
      this.runPlay(dt, true);
      if (this.input.wasTapped('Enter')) {
        this.startMatch();
      }
      return;
    }
    // state === 'play'
    this.elapsed += dt;
    if (this.elapsed >= MATCH_SECONDS) {
      this.elapsed = MATCH_SECONDS;
      this.state = 'fulltime';
      this.stateTime = 0;
      this.sound?.whistle(true);
      return;
    }
    this.runPlay(dt, false);
  }

  /** One frame of football: coaching, movement, ball, contact, goals, bounds. */
  runPlay(dt, exhibition) {
    const world = { ball: this.ball, squads: this.squads, rng: this.rng, sound: this.sound };
    if (this.freeze > 0) {
      this.freeze -= dt;
    } else {
      coachTeam(world, 0, dt);
      coachTeam(world, 1, dt);
      this.driveHuman(dt);
    }
    for (const p of this.allPlayers()) {
      p.move(dt);
      p.clampToPitch();
    }
    this.separatePlayers();
    this.ball.update(dt);
    if (!exhibition) {
      this.resolveContact();
      this.resolveBoundsAndGoals();
    } else {
      this.keepBallInExhibition();
    }
    this.updateExcitement(dt);
    this.input.endFrame();
  }

  separatePlayers() {
    const players = this.allPlayers();
    for (let i = 0; i < players.length; i++) {
      for (let j = i + 1; j < players.length; j++) {
        const a = players[i];
        const b = players[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const min = a.radius + b.radius - 2;
        if (d > 0.01 && d < min) {
          const push = ((min - d) / 2) * 0.7;
          const ux = dx / d;
          const uy = dy / d;
          a.x -= ux * push;
          a.y -= uy * push;
          b.x += ux * push;
          b.y += uy * push;
        }
      }
    }
  }

  resolveContact() {
    const ball = this.ball;
    if (ball.owner) return;
    for (const p of this.allPlayers()) {
      const d = Math.hypot(p.x - ball.x, p.y - ball.y);
      if (d > p.radius + 9 || ball.z > 34) continue;
      if (p.kickCooldown > 0) continue;
      const speed = ball.speed();
      if (p.isKeeper) {
        const ourGoalX = p.def.attacks > 0 ? PITCH.x : PITCH.right;
        if (Math.abs(ball.x - ourGoalX) < 90) {
          if (speed < 560) {
            ball.owner = p; // caught
            ball.lastTouch = p.team;
          } else {
            // Parried: knocked back out and wide.
            ball.kickVector(-ball.vx * 0.32, ball.vy * 0.4 + (ball.y < PITCH.cy ? -160 : 160), 0.25);
            p.kickCooldown = 0.4;
            this.sound?.thud();
          }
          return;
        }
      }
      if (speed < 310) {
        ball.owner = p; // trapped and under control
        ball.lastTouch = p.team;
        if (!this.demo) {
          if (p.team === HUMAN_TEAM) this.setControlled(p);
          else this.setControlled(this.nearestHumanOutfielder());
        }
        return;
      }
      if (speed >= 310) {
        // A block: the ball ricochets off the player at reduced pace.
        const away = Math.atan2(ball.y - p.y, ball.x - p.x);
        ball.kickVector(Math.cos(away) * speed * 0.38, Math.sin(away) * speed * 0.38, 0.1);
        ball.lastTouch = p.team;
        p.kickCooldown = 0.3;
        this.sound?.thud();
        return;
      }
    }
  }

  resolveBoundsAndGoals() {
    const ball = this.ball;
    if (ball.owner) return;
    const inMouth = Math.abs(ball.y - PITCH.cy) < GOAL_WIDTH / 2;
    if (ball.x < PITCH.x && inMouth) {
      this.lastGoalTeam = 1; // ARUS attacks the left goal
      this.onGoal(1);
      return;
    }
    if (ball.x > PITCH.right && inMouth) {
      this.lastGoalTeam = 0; // SENJA attacks the right goal
      this.onGoal(0);
      return;
    }
    if (ball.x < PITCH.x - 30 || ball.x > PITCH.right + 30) {
      // Behind the goal line outside the mouth: restart from the nearest corner
      // area for the team that did not touch it last.
      const entitled = 1 - (ball.lastTouch ?? 0);
      this.restartAt(ball.x < PITCH.x ? PITCH.x + 60 : PITCH.right - 60, ball.y < PITCH.cy ? PITCH.y + 46 : PITCH.bottom - 46, entitled);
      return;
    }
    if (ball.y < PITCH.y || ball.y > PITCH.bottom) {
      const entitled = 1 - (ball.lastTouch ?? 0);
      this.restartAt(ball.x, ball.y < PITCH.y ? PITCH.y + 4 : PITCH.bottom - 4, entitled);
    }
  }

  /** In exhibition states the ball simply bounces back into play. */
  keepBallInExhibition() {
    const ball = this.ball;
    if (ball.owner) return;
    const inMouth = Math.abs(ball.y - PITCH.cy) < GOAL_WIDTH / 2;
    if ((ball.x < PITCH.x && inMouth) || (ball.x > PITCH.right && inMouth)) {
      // A goal in the demo: celebrate briefly, then reset to a kickoff shape.
      const team = ball.x < PITCH.x ? 1 : 0;
      this.lastGoalTeam = team;
      this.spawnConfetti(team);
      this.excitement = 1;
      this.placeKickoff(1 - team);
      return;
    }
    if (ball.x < PITCH.x + 4) ball.vx = Math.abs(ball.vx) * 0.7;
    if (ball.x > PITCH.right - 4) ball.vx = -Math.abs(ball.vx) * 0.7;
    if (ball.y < PITCH.y + 4) ball.vy = Math.abs(ball.vy) * 0.7;
    if (ball.y > PITCH.bottom - 4) ball.vy = -Math.abs(ball.vy) * 0.7;
    ball.x = Math.min(PITCH.right, Math.max(PITCH.x, ball.x));
    ball.y = Math.min(PITCH.bottom, Math.max(PITCH.y, ball.y));
  }

  updateExcitement(dt) {
    const ball = this.ball;
    const nearBox = Math.min(Math.abs(ball.x - PITCH.x), Math.abs(ball.x - PITCH.right)) < 240;
    const target = this.state === 'goal' ? 1 : nearBox ? 0.55 : 0.25;
    this.excitement += (target - this.excitement) * Math.min(1, dt * 1.5);
    this.sound?.setExcitement(this.excitement);
  }

  updateParticles(dt) {
    for (const pt of this.particles) {
      pt.age += dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 300 * dt;
      pt.vx *= 0.99;
    }
    this.particles = this.particles.filter((pt) => pt.age < pt.life);
  }

  // ---- staged scenes for the maker's screenshots ----------------------------

  /**
   * Pose a frozen tableau of the game for a screenshot: real game state, real
   * renderer, nothing drawn by hand. `main.js` calls this for ?shot=<name>.
   */
  stageScene(name) {
    this.frozen = true;
    this.demo = false;
    if (name === 'kickoff') {
      this.score = [0, 0];
      this.elapsed = 0;
      this.placeKickoff(1);
      this.state = 'kickoff';
      this.banner = 'KICK OFF';
      this.setControlled(this.squads[0].find((p) => p.role === 'MF'));
    } else if (name === 'play') {
      this.score = [1, 0];
      this.elapsed = (34.2 / DISPLAY_MINUTES) * MATCH_SECONDS;
      this.state = 'play';
      this.banner = '';
      const senja = this.squads[0];
      const arus = this.squads[1];
      const pose = (p, x, y, facing) => {
        p.x = x;
        p.y = y;
        p.wantX = x;
        p.wantY = y;
        p.facing = facing;
      };
      // SENJA in possession, midfield spraying a pass wide to the forward's run.
      const passer = senja.find((p) => p.role === 'MF');
      pose(passer, 560, 430, 0.5);
      const runner = senja.find((p) => p.role === 'FW');
      pose(runner, 905, 330, 0.15);
      pose(senja.find((p) => p.role === 'GK'), PITCH.x + 18, PITCH.cy, 0);
      pose(senja.filter((p) => p.role === 'MF')[1], 470, 560, 0.3);
      pose(senja.find((p) => p.role === 'DF'), 330, 470, 0.2);
      // ARUS pressing and covering.
      const presser = arus.filter((p) => p.role === 'MF')[0];
      pose(presser, 640, 415, Math.PI);
      pose(arus.filter((p) => p.role === 'MF')[1], 760, 520, Math.PI - 0.4);
      pose(arus.find((p) => p.role === 'FW'), 690, 300, Math.PI + 0.3);
      pose(arus.find((p) => p.role === 'DF'), 1010, 430, Math.PI);
      pose(arus.find((p) => p.role === 'GK'), PITCH.right - 18, 380, Math.PI);
      // The ball, mid-flight off the passer's boot towards the runner.
      this.ball.reset(660, 408);
      this.ball.kickToward(880, 338, 430, 0.06);
      this.ball.lastTouch = 0;
      this.setControlled(passer);
    } else if (name === 'goal') {
      this.score = [2, 1];
      this.elapsed = (67.7 / DISPLAY_MINUTES) * MATCH_SECONDS;
      this.state = 'goal';
      this.banner = 'GOAL!';
      const senja = this.squads[0];
      const arus = this.squads[1];
      const pose = (p, x, y, facing) => {
        p.x = x;
        p.y = y;
        p.wantX = x;
        p.wantY = y;
        p.facing = facing;
      };
      const scorer = senja.find((p) => p.role === 'FW');
      pose(scorer, 1128, 372, 0);
      scorer.celebrate = 2.4;
      pose(senja.filter((p) => p.role === 'MF')[0], 1010, 452, 0.4);
      senja.filter((p) => p.role === 'MF')[0].celebrate = 2.2;
      pose(senja.filter((p) => p.role === 'MF')[1], 880, 300, 0.2);
      pose(senja.find((p) => p.role === 'DF'), 420, 470, 0.1);
      pose(senja.find((p) => p.role === 'GK'), PITCH.x + 18, PITCH.cy, 0);
      pose(arus.find((p) => p.role === 'GK'), PITCH.right - 12, 452, Math.PI);
      pose(arus.find((p) => p.role === 'DF'), 1085, 300, Math.PI + 0.4);
      pose(arus.filter((p) => p.role === 'MF')[0], 950, 560, Math.PI);
      pose(arus.filter((p) => p.role === 'MF')[1], 700, 380, Math.PI);
      pose(arus.find((p) => p.role === 'FW'), 560, 250, Math.PI);
      // The ball resting in the net.
      this.ball.reset(PITCH.right + 14, 388);
      this.ball.lastTouch = 0;
      this.lastGoalTeam = 0;
      this.spawnConfetti(0);
      // Age the confetti a little so it fills the air in the still.
      for (let i = 0; i < 26; i++) this.updateParticles(1 / 30);
      this.excitement = 1;
      this.setControlled(scorer);
    } else if (name === 'fulltime') {
      this.score = [3, 2];
      this.elapsed = MATCH_SECONDS;
      this.state = 'fulltime';
      this.banner = '';
      const pose = (p, x, y, facing) => {
        p.x = x;
        p.y = y;
        p.wantX = x;
        p.wantY = y;
        p.facing = facing;
      };
      const spots = [
        [300, 300], [420, 520], [560, 350], [640, 470], [730, 280],
        [520, 430], [800, 520], [950, 330], [1050, 470], [880, 400],
      ];
      this.allPlayers().forEach((p, i) => pose(p, spots[i][0], spots[i][1], this.rng.range(0, Math.PI * 2)));
      for (const p of this.squads[0]) if (this.rng.chance(0.6)) p.celebrate = 2;
      this.ball.reset(700, 415);
      this.excitement = 0.8;
    }
  }
}
