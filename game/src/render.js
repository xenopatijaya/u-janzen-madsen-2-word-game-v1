// Everything the player sees: the newsroom backdrop, the masthead, the proof sheet with its
// sentence, the editor's red pencil, the FIXED stamp, and the three front pages (title, shift
// end, game over). Drawing only — the rules live in game.js. Each frame rebuilds `layout`, the
// hit boxes input.js clicks against, so what is drawn is exactly what can be clicked.

import { CLOCK_DANGER_FRACTION, FEEDBACK_TIME, FIELD, FONTS, LIVES, PAGES_PER_SHIFT, PALETTE } from './config.js';
import {
  SCREEN_FEEDBACK,
  SCREEN_GAME_OVER,
  SCREEN_PLAY,
  SCREEN_SHIFT_END,
  SCREEN_TITLE,
  gradeFor,
  streakMultiplier,
} from './game.js';
import { createRandom } from './random.js';

/** Hit boxes for the frame just drawn: words, correction buttons, and the big action buttons. */
export const layout = { words: [], options: [], action: null };

const SHEET = { x: 120, y: 176, w: 1040, h: 316 };
const SENTENCE_FONT = `44px ${FONTS.serif}`;
const SENTENCE_LINE = 62;

let paperPattern = null;

/** A faint newsprint grain, rendered once from a fixed seed so every frame matches. */
function makePaperPattern(ctx) {
  const tile = document.createElement('canvas');
  tile.width = 160;
  tile.height = 160;
  const tctx = tile.getContext('2d');
  const random = createRandom(7);
  tctx.fillStyle = PALETTE.paper;
  tctx.fillRect(0, 0, 160, 160);
  for (let i = 0; i < 900; i += 1) {
    tctx.fillStyle = random() > 0.5 ? 'rgba(29,37,49,0.05)' : 'rgba(217,164,65,0.06)';
    tctx.fillRect(random() * 160, random() * 160, 1.6, 1.6);
  }
  return ctx.createPattern(tile, 'repeat');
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

function text(ctx, value, x, y, font, color, align = 'left') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(value, x, y);
}

/** The editor's pencil circle: a slightly wobbly ellipse, wobble seeded by the word's place. */
function pencilCircle(ctx, x, y, w, h, seed) {
  const random = createRandom(1000 + seed * 37);
  ctx.save();
  ctx.strokeStyle = PALETTE.pencil;
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  const steps = 26;
  for (let i = 0; i <= steps; i += 1) {
    const a = (i / steps) * Math.PI * 2;
    const wobble = 1 + (random() - 0.5) * 0.07;
    const px = x + w / 2 + Math.cos(a) * (w / 2 + 3) * wobble;
    const py = y + h / 2 + Math.sin(a) * (h / 2 + 3) * wobble;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();
}

/** A rubber stamp: rotated bordered word, scaled in over its first moments. */
function stamp(ctx, value, x, y, color, scale, angle = -0.14) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  ctx.font = `bold 44px ${FONTS.sans}`;
  const w = ctx.measureText(value).width + 44;
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  roundRect(ctx, -w / 2, -34, w, 62, 8);
  ctx.stroke();
  ctx.globalAlpha = 0.92;
  text(ctx, value, 0, 14, `bold 44px ${FONTS.sans}`, color, 'center');
  ctx.restore();
}

/** Lay the sentence's words out in wrapped lines inside the sheet; returns the line count. */
function layoutSentence(ctx, tokens, maxWidth) {
  ctx.font = SENTENCE_FONT;
  const space = ctx.measureText(' ').width;
  let x = 0;
  let line = 0;
  for (const token of tokens) {
    token.w = ctx.measureText(token.text).width;
    token.h = 46;
    if (x > 0 && x + token.w > maxWidth) {
      line += 1;
      x = 0;
    }
    token.line = line;
    token.x = x;
    token.y = line * SENTENCE_LINE;
    x += token.w + space;
  }
  return line + 1;
}

function drawBackdrop(ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  grad.addColorStop(0, PALETTE.backdrop);
  grad.addColorStop(1, PALETTE.backdropDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const random = createRandom(41);
  ctx.fillStyle = 'rgba(247,241,224,0.05)';
  for (let i = 0; i < 260; i += 1) ctx.fillRect(random() * FIELD.width, random() * FIELD.height, 2, 2);
}

function drawMasthead(ctx, game) {
  ctx.fillStyle = PALETTE.paper;
  ctx.fillRect(0, 0, FIELD.width, 96);
  ctx.fillStyle = PALETTE.ink;
  ctx.fillRect(0, 96, FIELD.width, 3);
  ctx.fillRect(0, 103, FIELD.width, 1.5);
  text(ctx, 'THE DAILY DEADLINE', 36, 58, `bold 40px ${FONTS.masthead}`, PALETTE.ink);
  text(ctx, 'NIGHT EDITION · ALL THE NEWS THAT FITS THE FACTS', 38, 82, `bold 13px ${FONTS.sans}`, PALETTE.inkSoft);
  text(ctx, `SHIFT ${game.shift}`, 806, 44, `bold 20px ${FONTS.sans}`, PALETTE.ink, 'right');
  text(ctx, `PAGE ${Math.min(game.pageIndex + 1, PAGES_PER_SHIFT)} OF ${PAGES_PER_SHIFT}`, 806, 72, `bold 15px ${FONTS.sans}`, PALETTE.inkSoft, 'right');
  text(ctx, 'SCORE', 1080, 34, `bold 13px ${FONTS.sans}`, PALETTE.inkSoft, 'right');
  text(ctx, String(game.score), 1080, 68, `bold 34px ${FONTS.sans}`, PALETTE.ink, 'right');
  text(ctx, 'BEST', 1244, 34, `bold 13px ${FONTS.sans}`, PALETTE.inkSoft, 'right');
  text(ctx, String(Math.max(game.best, game.score)), 1244, 68, `bold 34px ${FONTS.sans}`, PALETTE.inkSoft, 'right');
}

function drawClockAndHud(ctx, game) {
  const page = game.page;
  const fraction = Math.max(0, page.timeLeft / page.timeTotal);
  const danger = fraction < CLOCK_DANGER_FRACTION;
  text(ctx, 'PRESS CLOCK', 36, 136, `bold 13px ${FONTS.sans}`, PALETTE.muted);
  ctx.fillStyle = 'rgba(247,241,224,0.14)';
  roundRect(ctx, 150, 122, 820, 16, 8);
  ctx.fill();
  ctx.fillStyle = danger ? PALETTE.pencilSoft : PALETTE.gold;
  if (fraction > 0) {
    roundRect(ctx, 150, 122, Math.max(16, 820 * fraction), 16, 8);
    ctx.fill();
  }
  text(ctx, `${Math.ceil(Math.max(0, page.timeLeft))}s`, 990, 136, `bold 18px ${FONTS.sans}`, danger ? PALETTE.pencilSoft : PALETTE.paper);
  // Strikes: three pencil nubs, spent ones crossed out.
  text(ctx, 'STRIKES', 1060, 136, `bold 13px ${FONTS.sans}`, PALETTE.muted);
  for (let i = 0; i < LIVES; i += 1) {
    const x = 1140 + i * 34;
    ctx.save();
    ctx.translate(x, 130);
    ctx.rotate(-0.5);
    ctx.fillStyle = i < game.lives ? PALETTE.gold : 'rgba(247,241,224,0.18)';
    ctx.fillRect(-4, -13, 8, 26);
    ctx.fillStyle = i < game.lives ? PALETTE.pencil : 'rgba(247,241,224,0.18)';
    ctx.beginPath();
    ctx.moveTo(-4, -13);
    ctx.lineTo(0, -20);
    ctx.lineTo(4, -13);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    if (i >= game.lives) {
      ctx.strokeStyle = PALETTE.pencilSoft;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x - 9, 120);
      ctx.lineTo(x + 9, 140);
      ctx.stroke();
    }
  }
  // Streak meter and page dots.
  const multiplier = streakMultiplier(game.streak);
  text(ctx, `STREAK ${game.streak}`, 36, 166, `bold 15px ${FONTS.sans}`, PALETTE.paper);
  text(ctx, `x${multiplier}`, 150, 166, `bold 20px ${FONTS.sans}`, multiplier > 1 ? PALETTE.goldSoft : PALETTE.muted);
  for (let i = 0; i < PAGES_PER_SHIFT; i += 1) {
    ctx.beginPath();
    ctx.arc(1120 + i * 17, 160, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = i < game.pageIndex ? PALETTE.good : i === game.pageIndex ? PALETTE.gold : 'rgba(247,241,224,0.22)';
    ctx.fill();
  }
}

function drawSheet(ctx, game, view) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = paperPattern;
  roundRect(ctx, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 6);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(29,37,49,0.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 6);
  ctx.stroke();
  const doubles = game.page.errors.length > 1;
  text(ctx, `PROOF · SHIFT ${game.shift} · PAGE ${game.pageIndex + 1}`, SHEET.x + 34, SHEET.y + 40, `bold 14px ${FONTS.sans}`, PALETTE.inkSoft);
  text(
    ctx,
    doubles ? 'TWO ERRORS HIDE ON THIS PAGE' : 'ONE ERROR HIDES ON THIS PAGE',
    SHEET.x + SHEET.w - 34,
    SHEET.y + 40,
    `bold 14px ${FONTS.sans}`,
    PALETTE.pencil,
    'right',
  );
  ctx.fillStyle = 'rgba(29,37,49,0.35)';
  ctx.fillRect(SHEET.x + 34, SHEET.y + 52, SHEET.w - 68, 1.5);

  const tokens = game.page.tokens;
  const lines = layoutSentence(ctx, tokens, SHEET.w - 120);
  const originX = SHEET.x + 60;
  const blockTop = SHEET.y + 66;
  const blockHeight = SHEET.h - 66 - 52;
  const originY = blockTop + (blockHeight - lines * SENTENCE_LINE) / 2 + 44;
  layout.words = [];
  tokens.forEach((token, index) => {
    const error = game.errorAt(index);
    let dx = 0;
    if (game.shake !== null && game.shake.tokenIndex === index) dx = Math.sin(game.shake.t * 42) * 4;
    const x = originX + token.x + dx;
    const y = originY + token.y;
    token.drawX = x;
    token.drawY = y;
    layout.words.push({ tokenIndex: index, x: x - 4, y: y - 40, w: token.w + 8, h: 52 });
    const hovered = view.hoverToken === index;
    const cursored = view.cursorToken === index;
    if (hovered && game.screen === SCREEN_PLAY && game.page.activeError === null) {
      ctx.fillStyle = 'rgba(217,164,65,0.30)';
      roundRect(ctx, x - 5, y - 40, token.w + 10, 50, 6);
      ctx.fill();
    }
    if (cursored && game.screen === SCREEN_PLAY && !(error !== null && error.state === 'accused')) {
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 2.4;
      roundRect(ctx, x - 6, y - 41, token.w + 12, 52, 6);
      ctx.stroke();
    }
    let color = PALETTE.ink;
    if (error !== null && error.state === 'accused') color = PALETTE.pencil;
    if (error !== null && error.state === 'revealed') color = PALETTE.pencil;
    if (error !== null && error.state === 'fixed') color = PALETTE.inkSoft;
    text(ctx, token.text, x, y, SENTENCE_FONT, color);
    if (error !== null && (error.state === 'accused' || error.state === 'revealed' || error.state === 'fixed')) {
      pencilCircle(ctx, x - 4, y - 40, token.w + 8, 50, index);
    }
    if (error !== null && (error.state === 'fixed' || error.state === 'revealed')) {
      ctx.strokeStyle = PALETTE.pencil;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - 3, y - 12);
      ctx.lineTo(x + token.w + 3, y - 16);
      ctx.stroke();
      text(ctx, error.fix, x + token.w / 2, y - 52, `italic bold 27px ${FONTS.serif}`, PALETTE.pencil, 'center');
    }
  });
  const hint =
    game.screen === SCREEN_FEEDBACK
      ? game.feedback.kind === 'fixed'
        ? 'Clean copy. The page goes to press.'
        : 'Printed with the error showing. A strike for the desk.'
      : game.page.activeError !== null
        ? 'Now pick the correction.'
        : doubles
          ? 'Click a wrong word to circle it. Fix both before the clock dies.'
          : 'Click the one wrong word to circle it.';
  text(ctx, hint, SHEET.x + SHEET.w / 2, SHEET.y + SHEET.h - 24, `italic 19px ${FONTS.serif}`, PALETTE.inkSoft, 'center');
}

function drawOptions(ctx, game, view) {
  layout.options = [];
  const error = game.page.activeError;
  if (error === null || game.screen !== SCREEN_PLAY) return;
  const w = 238;
  const gap = 18;
  const total = w * 4 + gap * 3;
  const startX = (FIELD.width - total) / 2;
  const y = 520;
  error.options.forEach((option, index) => {
    const x = startX + index * (w + gap);
    const pickedWrong = error.wrongPicks.has(index);
    const hovered = view.hoverOption === index && !pickedWrong;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = pickedWrong ? '#e8c9c2' : PALETTE.button;
    roundRect(ctx, x, y + (hovered ? -3 : 0), w, 62, 10);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = hovered ? PALETTE.gold : PALETTE.buttonEdge;
    ctx.lineWidth = hovered ? 3.4 : 2.2;
    roundRect(ctx, x, y + (hovered ? -3 : 0), w, 62, 10);
    ctx.stroke();
    ctx.fillStyle = pickedWrong ? PALETTE.pencil : PALETTE.ink;
    ctx.beginPath();
    ctx.arc(x + 30, y + 31 + (hovered ? -3 : 0), 15, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, String(index + 1), x + 30, y + 38 + (hovered ? -3 : 0), `bold 17px ${FONTS.sans}`, PALETTE.paper, 'center');
    text(ctx, option.text, x + w / 2 + 14, y + 41 + (hovered ? -3 : 0), `bold 25px ${FONTS.serif}`, pickedWrong ? PALETTE.pencil : PALETTE.ink, 'center');
    if (pickedWrong) {
      ctx.strokeStyle = PALETTE.pencil;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + w - 34, y + 14);
      ctx.lineTo(x + w - 16, y + 32);
      ctx.moveTo(x + w - 16, y + 14);
      ctx.lineTo(x + w - 34, y + 32);
      ctx.stroke();
    }
    layout.options.push({ optionIndex: index, x, y, w, h: 62 });
  });
}

function drawFloaters(ctx, game) {
  for (const floater of game.floaters) {
    const token = game.page.tokens[floater.tokenIndex];
    if (!token || token.drawX === undefined) continue;
    const rise = floater.t * 46;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - floater.t / floater.life);
    text(
      ctx,
      floater.text,
      token.drawX + token.w / 2,
      token.drawY - 94 - rise,
      `bold 24px ${FONTS.sans}`,
      floater.tone === 'good' ? PALETTE.good : PALETTE.pencil,
      'center',
    );
    ctx.restore();
  }
}

function drawFeedbackStamp(ctx, game) {
  if (game.screen !== SCREEN_FEEDBACK) return;
  const total = game.feedback.kind === 'fixed' ? FEEDBACK_TIME : FEEDBACK_TIME + 0.45;
  const pop = Math.min(1, Math.max(0, (total - game.feedback.timer) * 7));
  const s = 1.25 - 0.25 * pop;
  if (game.feedback.kind === 'fixed') {
    stamp(ctx, `FIXED +${game.feedback.points}`, FIELD.width / 2, 598, PALETTE.good, s);
    const bonusLine = game.feedback.bonus > 0 ? ` · +${game.feedback.bonus} time bonus` : '';
    text(ctx, `${game.feedback.kindLabel}: ${game.feedback.pair}${bonusLine}`, FIELD.width / 2, 656, `bold 16px ${FONTS.sans}`, PALETTE.muted, 'center');
  } else {
    stamp(ctx, 'PRINTED WITH ERROR', FIELD.width / 2, 598, PALETTE.pencil, s);
    text(ctx, `${game.feedback.kindLabel}: ${game.feedback.pair} — written in red`, FIELD.width / 2, 656, `bold 16px ${FONTS.sans}`, PALETTE.muted, 'center');
  }
}

function drawActionButton(ctx, label, y, view) {
  const w = 340;
  const h = 64;
  const x = (FIELD.width - w) / 2;
  const hovered = view.hoverAction === true;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 5;
  ctx.fillStyle = hovered ? PALETTE.goldSoft : PALETTE.gold;
  roundRect(ctx, x, y + (hovered ? -2 : 0), w, h, 12);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.6;
  roundRect(ctx, x, y + (hovered ? -2 : 0), w, h, 12);
  ctx.stroke();
  text(ctx, label, FIELD.width / 2, y + 42 + (hovered ? -2 : 0), `bold 26px ${FONTS.sans}`, PALETTE.ink, 'center');
  layout.action = { x, y, w, h };
}

function drawTitle(ctx, game, view) {
  text(ctx, 'DEADLINE', FIELD.width / 2, 148, `bold 118px ${FONTS.masthead}`, PALETTE.paper, 'center');
  text(ctx, 'T H E   N I G H T   E D I T O R', FIELD.width / 2, 192, `bold 24px ${FONTS.sans}`, PALETTE.goldSoft, 'center');
  text(ctx, 'Find the error. Fix it. Beat the presses.', FIELD.width / 2, 228, `italic 25px ${FONTS.serif}`, PALETTE.muted, 'center');
  // The example proof sheet: the whole game in one glance.
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = paperPattern;
  roundRect(ctx, 190, 258, 900, 222, 6);
  ctx.fill();
  ctx.restore();
  text(ctx, 'HOW TO PLAY', 230, 298, `bold 15px ${FONTS.sans}`, PALETTE.pencil);
  const example = 'The mayor recieved the keys to the city';
  ctx.font = `34px ${FONTS.serif}`;
  const words = example.split(' ');
  let x = 230;
  const y = 362;
  words.forEach((word, index) => {
    const w = ctx.measureText(word).width;
    if (word === 'recieved') {
      pencilCircle(ctx, x - 4, y - 30, w + 8, 40, index);
      text(ctx, word, x, y, `34px ${FONTS.serif}`, PALETTE.pencil);
      ctx.strokeStyle = PALETTE.pencil;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(x - 2, y - 9);
      ctx.lineTo(x + w + 2, y - 12);
      ctx.stroke();
      text(ctx, 'received', x + w / 2, y - 50, `italic bold 22px ${FONTS.serif}`, PALETTE.pencil, 'center');
    } else {
      text(ctx, word, x, y, `34px ${FONTS.serif}`, PALETTE.ink);
    }
    x += w + ctx.measureText(' ').width;
  });
  text(ctx, '1 · Click the one wrong word to circle it in red pencil', 230, 406, `19px ${FONTS.sans}`, PALETTE.ink);
  text(ctx, '2 · Pick its correction before the press clock runs out', 230, 434, `19px ${FONTS.sans}`, PALETTE.ink);
  // The four error kinds that hide in the copy, as little proof-room tags.
  const kinds = ['TYPO', 'SOUND-ALIKE', 'WORD SWAP', 'GRAMMAR'];
  let chipX = 230;
  ctx.font = `bold 13px ${FONTS.sans}`;
  for (const kind of kinds) {
    const w = ctx.measureText(kind).width + 22;
    ctx.strokeStyle = PALETTE.pencil;
    ctx.lineWidth = 1.8;
    roundRect(ctx, chipX, 448, w, 24, 12);
    ctx.stroke();
    text(ctx, kind, chipX + w / 2, 465, `bold 13px ${FONTS.sans}`, PALETTE.pencil, 'center');
    chipX += w + 12;
  }
  text(ctx, '142 proof pages on the wire. Three strikes and the presses roll without you.', FIELD.width / 2, 516, `19px ${FONTS.serif}`, PALETTE.paper, 'center');
  drawActionButton(ctx, 'START SHIFT', 552, view);
  text(ctx, 'Mouse or ← → + Enter to circle · 1–4 to correct · P pause · M mute', FIELD.width / 2, 664, `bold 15px ${FONTS.sans}`, PALETTE.muted, 'center');
  if (game.best > 0) text(ctx, `Best score ${game.best} · ${gradeFor(game.best)}`, FIELD.width / 2, 694, `bold 15px ${FONTS.sans}`, PALETTE.goldSoft, 'center');
}

function drawStatsCard(ctx, game, title, subtitle) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = paperPattern;
  roundRect(ctx, 300, 150, 680, 380, 6);
  ctx.fill();
  ctx.restore();
  text(ctx, title, FIELD.width / 2, 216, `bold 44px ${FONTS.masthead}`, PALETTE.ink, 'center');
  text(ctx, subtitle, FIELD.width / 2, 252, `italic 20px ${FONTS.serif}`, PALETTE.inkSoft, 'center');
  ctx.fillStyle = 'rgba(29,37,49,0.35)';
  ctx.fillRect(360, 272, 560, 1.5);
  const rows = [
    ['Score', String(game.score)],
    ['Pages fixed', String(game.pagesFixed)],
    ['Pages printed with errors', String(game.pagesPrinted)],
    ['Accuracy', `${Math.round(game.accuracy() * 100)}%`],
    ['Best streak', String(game.bestStreak)],
    ['Shifts completed', String(game.shiftsDone)],
  ];
  rows.forEach(([label, value], index) => {
    const y = 310 + index * 31;
    text(ctx, label, 380, y, `19px ${FONTS.serif}`, PALETTE.inkSoft);
    text(ctx, value, 900, y, `bold 21px ${FONTS.sans}`, PALETTE.ink, 'right');
  });
}

function drawShiftEnd(ctx, game, view) {
  text(ctx, 'EXTRA! EXTRA!', FIELD.width / 2, 96, `bold 54px ${FONTS.masthead}`, PALETTE.paper, 'center');
  drawStatsCard(ctx, game, `SHIFT ${game.shift} COMPLETE`, game.cleanShift ? 'A clean shift — no strikes. Front-page bonus +400.' : 'The edition is out. The next shift runs faster.');
  stamp(ctx, gradeFor(game.score), 640, 502, PALETTE.good, 0.8, -0.12);
  drawActionButton(ctx, `START SHIFT ${game.shift + 1}`, 566, view);
  text(ctx, 'New error kinds join the wire as shifts rise. Press Enter to continue.', FIELD.width / 2, 676, `bold 15px ${FONTS.sans}`, PALETTE.muted, 'center');
}

function drawGameOver(ctx, game, view) {
  text(ctx, 'THE PRESSES HAVE ROLLED', FIELD.width / 2, 96, `bold 50px ${FONTS.masthead}`, PALETTE.paper, 'center');
  drawStatsCard(ctx, game, 'FINAL EDITION', 'Three strikes. The desk goes dark — this time.');
  stamp(ctx, game.grade ?? gradeFor(game.score), 640, 502, PALETTE.pencil, 0.8, -0.12);
  drawActionButton(ctx, 'PLAY AGAIN', 566, view);
  text(ctx, `Best score ${game.best} · Press Enter to play again`, FIELD.width / 2, 676, `bold 15px ${FONTS.sans}`, PALETTE.muted, 'center');
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(13,17,25,0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  text(ctx, 'PAUSED', FIELD.width / 2, 350, `bold 54px ${FONTS.masthead}`, PALETTE.paper, 'center');
  text(ctx, 'The presses wait. Press P to resume.', FIELD.width / 2, 392, `19px ${FONTS.serif}`, PALETTE.muted, 'center');
}

/** Draw one frame of the whole game and rebuild the hit boxes for input. */
export function draw(ctx, game, view) {
  if (paperPattern === null) paperPattern = makePaperPattern(ctx);
  layout.words = [];
  layout.options = [];
  layout.action = null;
  drawBackdrop(ctx);
  if (game.screen === SCREEN_TITLE) {
    drawTitle(ctx, game, view);
    return;
  }
  if (game.screen === SCREEN_SHIFT_END) {
    drawShiftEnd(ctx, game, view);
    return;
  }
  if (game.screen === SCREEN_GAME_OVER) {
    drawGameOver(ctx, game, view);
    return;
  }
  drawMasthead(ctx, game);
  drawClockAndHud(ctx, game);
  drawSheet(ctx, game, view);
  drawOptions(ctx, game, view);
  drawFloaters(ctx, game);
  drawFeedbackStamp(ctx, game);
  text(ctx, 'Click the wrong word · 1–4 correct it · ← → + Enter works too · P pause · M mute', FIELD.width / 2, 700, `bold 14px ${FONTS.sans}`, PALETTE.muted, 'center');
  if (view.paused) drawPaused(ctx);
}
