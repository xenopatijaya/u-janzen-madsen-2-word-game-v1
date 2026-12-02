// The screenshot scenes behind ?shot=title|play|hard|end. Each one plays the real rules
// forward with a scripted night editor — accusing the right words, picking the right
// corrections, taking real strikes — so every frame is a moment a short game truly reaches,
// and the same seed always stages the same frame.

import { STEP } from './config.js';
import { SCREEN_FEEDBACK, SCREEN_PLAY, SCREEN_SHIFT_END } from './game.js';

/** Run the simulation forward until the current feedback stamp clears. */
function settle(game) {
  let guard = 0;
  while (game.screen === SCREEN_FEEDBACK && guard < 600) {
    game.update(STEP);
    guard += 1;
  }
}

/** Let the press clock run for a while, as a thinking player would. */
function think(game, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps && game.screen === SCREEN_PLAY; i += 1) game.update(STEP);
}

/** Fix every error on the current page, the way a sharp editor does. */
function fixPage(game, thinkSeconds = 2.2) {
  think(game, thinkSeconds);
  for (const error of game.page.errors) {
    if (error.state !== 'open') continue;
    game.accuse(error.tokenIndex);
    const correct = error.options.findIndex((option) => option.correct);
    game.chooseFix(correct);
  }
  settle(game);
}

/** Fix whole pages until the desk reaches the wanted page of the current shift. */
function playToPage(game, pageIndex) {
  while (game.screen === SCREEN_PLAY && game.pageIndex < pageIndex) fixPage(game);
}

/** Play perfect shifts until the wanted shift is on the desk. */
function playToShift(game, shift) {
  while (game.shift < shift) {
    playToPage(game, 7);
    fixPage(game);
    if (game.screen === SCREEN_SHIFT_END) game.advance();
  }
}

/**
 * Stage the named scene on a fresh desk. `title` is the how-to front page, `play` a mid-shift
 * page with the error circled and its corrections offered, `hard` a late double-error page
 * with the clock dying, and `end` the final edition after three strikes.
 */
export function stageShot(name, game) {
  game.resetRun();
  if (name === 'play') {
    game.startRun();
    playToPage(game, 3);
    think(game, 4.5);
    const error = game.page.errors[0];
    game.accuse(error.tokenIndex);
    return;
  }
  if (name === 'hard') {
    game.startRun();
    playToShift(game, 3);
    playToPage(game, 6);
    think(game, 3.0);
    const [first, second] = game.page.errors;
    game.accuse(first.tokenIndex);
    game.chooseFix(first.options.findIndex((option) => option.correct));
    think(game, 5.5);
    game.accuse(second.tokenIndex);
    game.page.timeLeft = 3.4;
    return;
  }
  if (name === 'fixed') {
    game.startRun();
    playToPage(game, 2);
    fixPage(game);
    // fixPage settled the stamp; deal the moment again: fix page 3 and freeze mid-stamp.
    for (const error of game.page.errors) {
      game.accuse(error.tokenIndex);
      game.chooseFix(error.options.findIndex((option) => option.correct));
    }
    game.update(STEP * 6);
    return;
  }
  if (name === 'shiftend') {
    game.startRun();
    playToPage(game, 7);
    fixPage(game);
    return;
  }
  if (name === 'end') {
    game.startRun();
    playToPage(game, 4);
    think(game, 2.0);
    const error = game.page.errors[0];
    game.accuse(error.tokenIndex);
    for (const option of error.options) {
      if (!option.correct) game.chooseFix(error.options.indexOf(option));
    }
    return;
  }
  // title: the desk as a new editor first sees it.
  game.screen = 'title';
}
