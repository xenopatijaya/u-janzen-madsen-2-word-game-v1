// Hands on the desk: mouse clicks and keys, translated into the game's verbs. Pointer
// positions arrive in client pixels and are mapped back through the renderer's letterbox
// transform, then tested against the hit boxes render.js rebuilt for the current frame.

import { FIELD } from './config.js';
import { layout } from './render.js';
import { SCREEN_FEEDBACK, SCREEN_GAME_OVER, SCREEN_PLAY, SCREEN_SHIFT_END, SCREEN_TITLE } from './game.js';

/** The view state render.js reads: what is hovered, where the keyboard cursor sits, paused. */
export function createView() {
  return { hoverToken: -1, hoverOption: -1, hoverAction: false, cursorToken: -1, paused: false };
}

function inside(box, x, y) {
  return box !== null && x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h;
}

/** Wire canvas pointer and keyboard events to the game. Returns the shared view state. */
export function attachInput(canvas, game, audio, toLogical) {
  const view = createView();

  function refreshHover(x, y) {
    view.hoverToken = -1;
    view.hoverOption = -1;
    view.hoverAction = inside(layout.action, x, y);
    for (const box of layout.words) if (inside(box, x, y)) view.hoverToken = box.tokenIndex;
    for (const box of layout.options) if (inside(box, x, y)) view.hoverOption = box.optionIndex;
  }

  canvas.addEventListener('pointermove', (event) => {
    const point = toLogical(event.clientX, event.clientY);
    refreshHover(point.x, point.y);
  });

  canvas.addEventListener('pointerdown', (event) => {
    audio.wake();
    const point = toLogical(event.clientX, event.clientY);
    refreshHover(point.x, point.y);
    if (view.paused) return;
    if (game.screen === SCREEN_TITLE) {
      if (view.hoverAction) game.startRun();
      return;
    }
    if (game.screen === SCREEN_SHIFT_END || game.screen === SCREEN_GAME_OVER) {
      if (view.hoverAction) {
        if (game.screen === SCREEN_SHIFT_END) game.advance();
        else game.startRun();
      }
      return;
    }
    if (game.screen === SCREEN_FEEDBACK) {
      game.advance();
      return;
    }
    if (game.screen !== SCREEN_PLAY) return;
    if (view.hoverOption >= 0) {
      game.chooseFix(view.hoverOption);
      return;
    }
    if (view.hoverToken >= 0) {
      view.cursorToken = view.hoverToken;
      game.accuse(view.hoverToken);
    }
  });

  window.addEventListener('keydown', (event) => {
    audio.wake();
    const key = event.key;
    if (key === 'm' || key === 'M') {
      audio.toggleMute();
      return;
    }
    if (key === 'p' || key === 'P' || key === 'Escape') {
      if (game.screen === SCREEN_PLAY || game.screen === SCREEN_FEEDBACK) view.paused = !view.paused;
      return;
    }
    if (view.paused) return;
    if (game.screen === SCREEN_TITLE) {
      if (key === 'Enter' || key === ' ') game.startRun();
      return;
    }
    if (game.screen === SCREEN_SHIFT_END) {
      if (key === 'Enter' || key === ' ') game.advance();
      return;
    }
    if (game.screen === SCREEN_GAME_OVER) {
      if (key === 'Enter' || key === ' ') game.startRun();
      return;
    }
    if (game.screen === SCREEN_FEEDBACK) {
      if (key === 'Enter' || key === ' ') game.advance();
      return;
    }
    if (game.screen !== SCREEN_PLAY) return;
    const count = game.page.tokens.length;
    if (key === 'ArrowRight' || key === 'ArrowDown') {
      view.cursorToken = view.cursorToken < 0 ? 0 : Math.min(count - 1, view.cursorToken + 1);
      event.preventDefault();
    } else if (key === 'ArrowLeft' || key === 'ArrowUp') {
      view.cursorToken = view.cursorToken < 0 ? count - 1 : Math.max(0, view.cursorToken - 1);
      event.preventDefault();
    } else if (key === 'Enter' || key === ' ') {
      if (view.cursorToken >= 0) game.accuse(view.cursorToken);
      event.preventDefault();
    } else if (key >= '1' && key <= '4') {
      game.chooseFix(Number(key) - 1);
    }
  });

  return view;
}

/** The letterbox transform: logical 1280x720 fitted into the window, centred. */
export function fitTransform(clientWidth, clientHeight) {
  const scale = Math.min(clientWidth / FIELD.width, clientHeight / FIELD.height);
  return {
    scale,
    offsetX: (clientWidth - FIELD.width * scale) / 2,
    offsetY: (clientHeight - FIELD.height * scale) / 2,
  };
}
