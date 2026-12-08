// main.js — the boot and the heartbeat: build the match, run it at a fixed
// 60 steps a second, and draw it. It also carries the maker's screenshot hooks:
// ?shot=kickoff|play|goal|fulltime&seed=N stages a frozen tableau of the real
// game (see match.stageScene) so the screenshots in the entry are true renders.

import { VIEW } from './config.js';
import { makeRandom } from './random.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { Match } from './match.js';
import { drawScene } from './render.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 1) || 1;

const input = new Input(canvas);
const sound = new Sound();
const match = new Match(makeRandom(seed * 7919 + 13), sound, input);

addEventListener('pointerdown', () => sound.unlock());
addEventListener('keydown', () => sound.unlock());

const shot = params.get('shot');
if (shot) {
  // A staged still: pose the scene, let the crowd and confetti settle through a
  // few drawn frames at a fixed time, then hold the picture.
  match.stageScene(shot);
  for (const t of [0.4, 0.9, 1.5]) drawScene(ctx, match, t);
  drawScene(ctx, match, 1.5);
  document.title = `Senja Kickoff — ${shot}`;
  window.__shotReady = true;
} else {
  const STEP = 1 / 60;
  let last = performance.now();
  let accumulator = 0;
  const frame = (now) => {
    accumulator += Math.min(0.1, (now - last) / 1000);
    last = now;
    while (accumulator >= STEP) {
      match.update(STEP);
      accumulator -= STEP;
    }
    drawScene(ctx, match, now / 1000);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
