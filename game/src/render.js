// render.js — everything the eye sees, drawn on one canvas: the striped pitch
// with its marked areas, the two goals with nets, a crowd that bounces harder
// the tenser it gets, the players and the ball (with a shadow that betrays its
// height), the scoreboard and clock, and the title / goal / full-time banners.
// Nothing here decides anything; it only reads the match and draws it.

import { GOAL_DEPTH, GOAL_WIDTH, PITCH, TEAMS, VIEW } from './config.js';
import { makeRandom } from './random.js';

// The crowd is generated once: rows of supporters in the stand above the pitch
// and along the boards below it, each with a shirt colour and a bounce phase.
const crowd = (() => {
  const rng = makeRandom(20261207);
  const palette = ['#ffd23e', '#f2762e', '#1fa8a0', '#e8e4da', '#3e6fb0', '#c94f6d', '#7a4fa3'];
  const people = [];
  for (let row = 0; row < 4; row++) {
    for (let x = 26; x < VIEW.width - 20; x += 15) {
      people.push({
        x: x + rng.range(-3, 3),
        y: 74 + row * 11 + rng.range(-2, 2),
        color: rng.pick(palette),
        phase: rng.range(0, Math.PI * 2),
        speed: rng.range(1.4, 2.6),
      });
    }
  }
  for (let x = 30; x < VIEW.width - 20; x += 17) {
    people.push({
      x: x + rng.range(-3, 3),
      y: 700 + rng.range(-2, 2),
      color: rng.pick(palette),
      phase: rng.range(0, Math.PI * 2),
      speed: rng.range(1.4, 2.6),
    });
  }
  return people;
})();

const BOARDS = ['SENJA COLA', 'PIALA KAMPUNG', 'ARUS BANK', 'MAKE.FUN', 'SATE PADANG FC', 'KOPI SENJA'];

export function drawScene(ctx, match, time) {
  drawSurround(ctx, match, time);
  drawPitch(ctx);
  drawGoals(ctx);
  drawBallShadow(ctx, match.ball);
  // Players sorted by y so lower ones overlap higher ones, then the ball on top.
  const players = [...match.allPlayers()].sort((a, b) => a.y - b.y);
  for (const player of players) drawPlayer(ctx, player, time);
  drawBall(ctx, match.ball);
  drawConfetti(ctx, match);
  drawHud(ctx, match);
  if (match.state === 'title') drawTitle(ctx, match);
  if (match.banner) drawBanner(ctx, match);
  if (match.state === 'fulltime') drawFullTime(ctx, match);
}

function drawSurround(ctx, match, time) {
  // Evening sky band and the stand.
  const sky = ctx.createLinearGradient(0, 0, 0, PITCH.y);
  sky.addColorStop(0, '#171d38');
  sky.addColorStop(1, '#3a2b4d');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, PITCH.y);
  ctx.fillStyle = '#10142a';
  ctx.fillRect(0, PITCH.bottom, VIEW.width, VIEW.height - PITCH.bottom);
  // Crowd.
  const jump = 1 + match.excitement * 3.2;
  for (const person of crowd) {
    const bounce = Math.abs(Math.sin(time * person.speed + person.phase)) * jump;
    ctx.fillStyle = person.color;
    ctx.beginPath();
    ctx.arc(person.x, person.y - bounce, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Advertising boards along the bottom of the pitch.
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const boardW = VIEW.width / BOARDS.length;
  BOARDS.forEach((text, i) => {
    ctx.fillStyle = i % 2 ? '#e8e4da' : '#ffd23e';
    ctx.fillText(text, boardW * i + boardW / 2, 692);
  });
}

function drawPitch(ctx) {
  // Mowed stripes, alternating down the length of the pitch.
  const stripes = 14;
  const stripeW = PITCH.width / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 ? '#43a047' : '#4caf50';
    ctx.fillRect(PITCH.x + i * stripeW, PITCH.y, stripeW + 1, PITCH.height);
  }
  // A warm sunset wash from the left.
  const wash = ctx.createLinearGradient(PITCH.x, 0, PITCH.right, 0);
  wash.addColorStop(0, 'rgba(255,150,60,0.10)');
  wash.addColorStop(0.5, 'rgba(255,150,60,0)');
  wash.addColorStop(1, 'rgba(30,40,90,0.10)');
  ctx.fillStyle = wash;
  ctx.fillRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);

  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH.cx, PITCH.y);
  ctx.lineTo(PITCH.cx, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.cx, PITCH.cy, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(PITCH.cx, PITCH.cy, 4, 0, Math.PI * 2);
  ctx.fill();
  // Boxes, six-yard boxes, penalty spots and corner arcs, both ends.
  for (const side of [0, 1]) {
    const dir = side === 0 ? 1 : -1;
    const edge = side === 0 ? PITCH.x : PITCH.right;
    ctx.strokeRect(
      Math.min(edge, edge + dir * 128),
      PITCH.cy - 152,
      128,
      304,
    );
    ctx.strokeRect(
      Math.min(edge, edge + dir * 52),
      PITCH.cy - 88,
      52,
      176,
    );
    ctx.beginPath();
    ctx.arc(edge + dir * 88, PITCH.cy, 4, 0, Math.PI * 2);
    ctx.fill();
    // The penalty arc.
    ctx.beginPath();
    ctx.arc(edge + dir * 88, PITCH.cy, 62, dir > 0 ? -0.93 : Math.PI - 0.93, dir > 0 ? 0.93 : Math.PI + 0.93, dir < 0);
    ctx.stroke();
  }
  for (const [cx, cy, a0] of [
    [PITCH.x, PITCH.y, 0],
    [PITCH.right, PITCH.y, Math.PI / 2],
    [PITCH.right, PITCH.bottom, Math.PI],
    [PITCH.x, PITCH.bottom, -Math.PI / 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 14, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  for (const side of [0, 1]) {
    const dir = side === 0 ? -1 : 1;
    const edge = side === 0 ? PITCH.x : PITCH.right;
    const x0 = Math.min(edge, edge + dir * GOAL_DEPTH);
    const y0 = PITCH.cy - GOAL_WIDTH / 2;
    // Net: a pale box with a cross-hatch.
    ctx.fillStyle = 'rgba(240,244,255,0.20)';
    ctx.fillRect(x0, y0, GOAL_DEPTH, GOAL_WIDTH);
    ctx.strokeStyle = 'rgba(240,244,255,0.45)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(x0, y0 + (GOAL_WIDTH / 4) * i);
      ctx.lineTo(x0 + GOAL_DEPTH, y0 + (GOAL_WIDTH / 4) * i);
      ctx.stroke();
    }
    // Posts.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(edge, y0);
    ctx.lineTo(edge, y0 + GOAL_WIDTH);
    ctx.stroke();
  }
}

function drawBallShadow(ctx, ball) {
  const scale = Math.max(0.35, 1 - ball.z / 260);
  ctx.fillStyle = `rgba(10,30,10,${0.32 * scale})`;
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 5, 9 * scale + 3, 4 * scale + 1.5, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawBall(ctx, ball) {
  const y = ball.y - ball.z;
  ctx.fillStyle = '#fdfdf8';
  ctx.beginPath();
  ctx.arc(ball.x, y, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,20,20,0.55)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Pentagon spots that roll with the ball's spin.
  ctx.fillStyle = '#22242a';
  for (let i = 0; i < 3; i++) {
    const a = ball.spin + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * 3.6, y + Math.sin(a) * 3.6, 1.7, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, player, time) {
  const { x, y } = player;
  // Shadow.
  ctx.fillStyle = 'rgba(10,30,10,0.30)';
  ctx.beginPath();
  ctx.ellipse(x, y + 11, 12, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // The human's player wears a marker ring and a bobbing arrow.
  if (player.controlled) {
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(x, y + 3, 17, 8, 0, 0, Math.PI * 2);
    ctx.stroke();
    const bob = Math.sin(time * 5) * 2.5;
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(x, y - 26 + bob);
    ctx.lineTo(x - 6, y - 34 + bob);
    ctx.lineTo(x + 6, y - 34 + bob);
    ctx.closePath();
    ctx.fill();
  }
  const run = Math.min(1, Math.hypot(player.vx, player.vy) / 200);
  const bob = Math.sin(time * 11 + player.number * 1.7) * run * 1.6;
  // Legs (two dark studs trading places while running).
  ctx.fillStyle = player.def.shorts;
  const stride = Math.sin(time * 11 + player.number * 1.7) * run * 5;
  ctx.beginPath();
  ctx.arc(x - 5 + stride * Math.cos(player.facing), y + 8 + stride * Math.sin(player.facing), 3.4, 0, Math.PI * 2);
  ctx.arc(x + 5 - stride * Math.cos(player.facing), y + 8 - stride * Math.sin(player.facing), 3.4, 0, Math.PI * 2);
  ctx.fill();
  // Body: shirt with a darker shorts band.
  ctx.fillStyle = player.def.shirt;
  ctx.beginPath();
  ctx.arc(x, y + bob, player.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = player.def.shirtDark;
  ctx.beginPath();
  ctx.arc(x, y + bob, player.radius, 0.25 * Math.PI, 0.75 * Math.PI);
  ctx.lineTo(x, y + bob);
  ctx.closePath();
  ctx.fill();
  // Arms up in celebration.
  if (player.celebrate > 0) {
    ctx.strokeStyle = player.skin;
    ctx.lineWidth = 3.4;
    const wave = Math.sin(time * 9 + player.number) * 3;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x + s * 9, y - 2 + bob);
      ctx.lineTo(x + s * 15, y - 16 + bob + wave * s);
      ctx.stroke();
    }
  }
  // Head, nudged towards where the player faces.
  ctx.fillStyle = player.skin;
  ctx.beginPath();
  ctx.arc(x + Math.cos(player.facing) * 3, y - 2 + bob + Math.sin(player.facing) * 3, 5.6, 0, Math.PI * 2);
  ctx.fill();
  // Shirt number.
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.font = '700 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(player.number), x, y + 6 + bob);
  // A keeper's gloves read as pale hands.
  if (player.isKeeper) {
    ctx.fillStyle = '#ffe9a8';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(x + Math.cos(player.facing) * 12 + s * 4, y + Math.sin(player.facing) * 12, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawConfetti(ctx, match) {
  for (const pt of match.particles) {
    ctx.globalAlpha = Math.max(0, 1 - pt.age / pt.life);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x, pt.y, pt.size, pt.size * 0.62);
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, match) {
  // Scoreboard pill, top centre: SENJA  chip, score, clock,  ARUS chip.
  const w = 430;
  const x = VIEW.width / 2 - w / 2;
  const y = 12;
  ctx.fillStyle = 'rgba(10,13,26,0.88)';
  roundRect(ctx, x, y, w, 42, 10);
  ctx.fill();
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = TEAMS[0].shirt;
  ctx.fillText(TEAMS[0].name, x + 62, y + 28);
  ctx.fillStyle = TEAMS[1].shirt;
  ctx.fillText(TEAMS[1].name, x + w - 62, y + 28);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillText(`${match.score[0]} — ${match.score[1]}`, x + w / 2 - 34, y + 29);
  ctx.font = '700 19px ui-monospace, monospace';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText(match.displayClock(), x + w / 2 + 62, y + 28);
  // Stamina of the human's player, bottom left.
  if (!match.demo && match.controlled) {
    const p = match.controlled;
    ctx.fillStyle = 'rgba(10,13,26,0.75)';
    roundRect(ctx, 16, VIEW.height - 34, 188, 22, 6);
    ctx.fill();
    ctx.fillStyle = p.stamina > 0.3 ? '#7ed957' : '#ff5a4e';
    roundRect(ctx, 20, VIEW.height - 30, 118 * p.stamina, 14, 4);
    ctx.fill();
    ctx.fillStyle = '#e8e4da';
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('STAMINA', 146, VIEW.height - 19);
  }
  // Controls hint, bottom right, while a match is live.
  if (match.state === 'play' || match.state === 'kickoff') {
    ctx.fillStyle = 'rgba(232,228,218,0.66)';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('WASD move · SHIFT sprint · SPACE pass · hold K shoot · J tackle · L switch', VIEW.width - 16, VIEW.height - 19);
  }
  // Shot-charge arc over the human's player while K is held.
  if (match.shootCharge > 0 && match.controlled) {
    const p = match.controlled;
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 6, 22, -Math.PI / 2, -Math.PI / 2 + match.shootCharge * Math.PI * 2);
    ctx.stroke();
  }
}

function drawBanner(ctx, match) {
  const big = match.banner === 'GOAL!';
  ctx.font = `900 ${big ? 84 : 54}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  const y = PITCH.cy - 60;
  ctx.fillStyle = 'rgba(10,13,26,0.55)';
  const w = ctx.measureText(match.banner).width + 70;
  roundRect(ctx, VIEW.width / 2 - w / 2, y - (big ? 78 : 56), w, big ? 108 : 78, 16);
  ctx.fill();
  ctx.fillStyle = big ? '#ffd23e' : '#ffffff';
  ctx.fillText(match.banner, VIEW.width / 2, y);
  if (big && match.lastGoalTeam !== undefined && match.lastGoalTeam !== null) {
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillStyle = TEAMS[match.lastGoalTeam].shirt;
    ctx.fillText(`${TEAMS[match.lastGoalTeam].fullName} score!`, VIEW.width / 2, y + 34);
  }
}

function drawTitle(ctx, match) {
  ctx.fillStyle = 'rgba(8,10,22,0.52)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const x = 70;
  let y = 210;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd23e';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillText('SENJA KICKOFF', x, y);
  y += 40;
  ctx.fillStyle = '#e8e4da';
  ctx.font = '600 21px system-ui, sans-serif';
  ctx.fillText('Five-a-side sunset soccer. Senja FC in orange, Arus United in teal — you play Senja.', x, y);
  y += 52;
  ctx.font = '600 17px system-ui, sans-serif';
  const lines = [
    'WASD / arrows — move        SHIFT — sprint (mind the stamina)',
    'SPACE — pass to a team-mate (aim with the mouse if you like)',
    'Hold K, release — shoot, the longer the hold the higher it flies',
    'J — slide tackle            L — switch player',
    `First to the final whistle wins. The clock runs ${match ? 'three real minutes' : ''} for a full ninety.`,
  ];
  for (const line of lines) {
    ctx.fillText(line, x, y);
    y += 27;
  }
  y += 22;
  ctx.fillStyle = '#ffd23e';
  ctx.font = '800 22px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to kick off', x, y);
}

function drawFullTime(ctx, match) {
  ctx.fillStyle = 'rgba(8,10,22,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 520;
  const h = 250;
  const x = VIEW.width / 2 - w / 2;
  const y = PITCH.cy - h / 2;
  ctx.fillStyle = 'rgba(12,16,32,0.94)';
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 18);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillText('FULL TIME', VIEW.width / 2, y + 62);
  ctx.font = '900 58px system-ui, sans-serif';
  ctx.fillText(`${match.score[0]} — ${match.score[1]}`, VIEW.width / 2, y + 132);
  ctx.font = '700 20px system-ui, sans-serif';
  const winner = match.winner();
  ctx.fillStyle = winner === -1 ? '#e8e4da' : TEAMS[winner].shirt;
  ctx.fillText(
    winner === -1 ? 'Honours even at the whistle.' : `${TEAMS[winner].fullName} take the match!`,
    VIEW.width / 2,
    y + 172,
  );
  ctx.fillStyle = '#e8e4da';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText('Press ENTER for a rematch', VIEW.width / 2, y + 214);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
