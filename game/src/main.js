// Boot: size the canvas to the window, deal the desk a seeded deck, and run the fixed-step
// loop. With ?shot=title|play|hard|end&seed=N the desk is staged by shots.js and the frame
// held still, which is how the entry's screenshots are taken; without it, the game plays.

import { BEST_KEY, FIELD, STEP } from './config.js';
import { NightDesk, SCREEN_GAME_OVER, SCREEN_PLAY, SCREEN_TITLE } from './game.js';
import { createRandom } from './random.js';
import { draw } from './render.js';
import { attachInput, fitTransform } from './input.js';
import { DeskAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') ?? 20261203) | 0;
const shot = params.get('shot');

const audio = new DeskAudio();
const game = new NightDesk(createRandom(seed), (event) => audio.play(event));
game.best = Number(window.localStorage.getItem(BEST_KEY) ?? 0) || 0;

let transform = fitTransform(window.innerWidth, window.innerHeight);
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  transform = fitTransform(window.innerWidth, window.innerHeight);
  ctx.setTransform(dpr * transform.scale, 0, 0, dpr * transform.scale, dpr * transform.offsetX, dpr * transform.offsetY);
}
window.addEventListener('resize', resize);
resize();

function toLogical(clientX, clientY) {
  return {
    x: (clientX - transform.offsetX) / transform.scale,
    y: (clientY - transform.offsetY) / transform.scale,
  };
}

const view = attachInput(canvas, game, audio, toLogical);

if (shot !== null) {
  stageShot(shot, game);
}

let lastStatus = '';
function announce() {
  let line = '';
  if (game.screen === SCREEN_TITLE) line = 'DEADLINE, the night editor. Press Enter to start the shift.';
  else if (game.screen === SCREEN_PLAY) {
    line =
      game.page.activeError !== null
        ? `Error circled: ${game.page.activeError.wrong}. Press 1 to 4 to pick the correction.`
        : `Page ${game.pageIndex + 1} of 8. ${game.page.item.text}. Click the wrong word.`;
  } else if (game.screen === SCREEN_GAME_OVER) line = `The presses have rolled. Final score ${game.score}, grade ${game.grade}.`;
  if (line !== '' && line !== lastStatus) {
    lastStatus = line;
    status.textContent = line;
  }
}

let last = performance.now();
let accumulator = 0;
let savedBest = game.best;
function frame(now) {
  const elapsed = Math.min(0.25, (now - last) / 1000);
  last = now;
  if (shot === null && !view.paused) {
    accumulator += elapsed;
    while (accumulator >= STEP) {
      game.update(STEP);
      accumulator -= STEP;
    }
  }
  if (game.best > savedBest) {
    savedBest = game.best;
    window.localStorage.setItem(BEST_KEY, String(game.best));
  }
  draw(ctx, game, view);
  announce();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
