// The night desk itself: shifts, proof pages, the press clock, strikes, streaks and score.
// Pure state and rules — no drawing, no sound. render.js reads this state, input.js calls the
// verbs (accuse, chooseFix, advance), and every interesting moment is announced through the
// `emit` callback so main.js can play the matching pencil scratch or stamp thud.

import {
  CLEAN_SHIFT_BONUS,
  CLOCK_DANGER_FRACTION,
  FEEDBACK_TIME,
  FIX_POINTS,
  KIND_UNLOCK_SHIFT,
  LIVES,
  PAGE_TIME,
  PAGES_PER_SHIFT,
  STREAK_TIERS,
  TIME_BONUS_PER_SECOND,
  WRONG_ACCUSE_PENALTY,
} from './config.js';
import { PAGES } from './sentences.js';
import { shuffled } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_FEEDBACK = 'feedback';
export const SCREEN_SHIFT_END = 'shiftend';
export const SCREEN_GAME_OVER = 'gameover';

/** The editor grades, best first: [score needed, title stamped on the front page]. */
export const GRADES = [
  [11000, 'EDITOR-IN-CHIEF'],
  [7000, 'MANAGING EDITOR'],
  [3500, 'SECTION EDITOR'],
  [1500, 'COPY EDITOR'],
  [0, 'CUB REPORTER'],
];

/** Strip the punctuation a token carries at its edges so it can be matched to an item's bare
 * `wrong` word. Internal apostrophes stay: "it's" and "don't" are words of their own. */
export function bareWord(token) {
  return token.replace(/^[.,!?;:"()]+|[.,!?;:"()]+$/g, '');
}

/** Seconds on the press clock for one page of this shift. */
export function pageSeconds(shift) {
  return Math.max(PAGE_TIME.min, PAGE_TIME.first + PAGE_TIME.perShift * (shift - 1));
}

/** The score multiplier a streak of corrections has earned. */
export function streakMultiplier(streak) {
  let multiplier = 1;
  for (const [needed, value] of STREAK_TIERS) if (streak >= needed) multiplier = value;
  return multiplier;
}

/** The grade a final score earns on the front page. */
export function gradeFor(score) {
  for (const [needed, title] of GRADES) if (score >= needed) return title;
  return GRADES[GRADES.length - 1][1];
}

export class NightDesk {
  constructor(random, emit) {
    this.random = random;
    this.emit = emit ?? (() => {});
    this.screen = SCREEN_TITLE;
    this.best = 0;
    this.resetRun();
  }

  /** Clear everything a fresh run starts from, keeping the title screen up. */
  resetRun() {
    this.shift = 1;
    this.score = 0;
    this.lives = LIVES;
    this.streak = 0;
    this.bestStreak = 0;
    this.fixes = 0;
    this.wrongAccuses = 0;
    this.wrongFixes = 0;
    this.pagesFixed = 0;
    this.pagesPrinted = 0;
    this.shiftsDone = 0;
    this.usedItems = new Set();
    this.deck = [];
    this.pageIndex = 0;
    this.page = null;
    this.feedback = null;
    this.floaters = [];
    this.shake = null;
    this.pendingGameOver = false;
  }

  /** Start a run from the title screen (or restart from the front page). */
  startRun() {
    this.resetRun();
    this.dealShift();
    this.emit('start');
  }

  /** Deal one shift: eight pages from the kinds this shift has unlocked, never repeating a page. */
  dealShift() {
    const unlocked = PAGES.filter((item) => KIND_UNLOCK_SHIFT[item.kind] <= this.shift);
    const singles = unlocked.filter((item) => item.kind !== 'Double error');
    const doubles = unlocked.filter((item) => item.kind === 'Double error');
    let pool = shuffled(this.random, singles.filter((item) => !this.usedItems.has(item)));
    if (pool.length < PAGES_PER_SHIFT) {
      this.usedItems.clear();
      pool = shuffled(this.random, singles);
    }
    const deck = pool.slice(0, PAGES_PER_SHIFT);
    if (doubles.length > 0) {
      const fresh = shuffled(this.random, doubles.filter((item) => !this.usedItems.has(item)));
      const count = Math.min(2, fresh.length);
      for (let i = 0; i < count; i += 1) deck[PAGES_PER_SHIFT - 1 - i] = fresh[i];
    }
    deck.forEach((item) => this.usedItems.add(item));
    this.deck = deck;
    this.pageIndex = 0;
    this.strikesThisShift = 0;
    this.dealPage();
  }

  /** Put the next proof page on the desk: tokens laid out, errors armed, clock wound. */
  dealPage() {
    const item = this.deck[this.pageIndex];
    const tokens = item.text.split(' ').map((text) => ({ text, bare: bareWord(text), x: 0, y: 0, w: 0, h: 0 }));
    const rawErrors = item.errors ?? [{ wrong: item.wrong, fix: item.fix, decoys: item.decoys }];
    const errors = rawErrors.map((raw) => {
      const tokenIndex = tokens.findIndex((token) => token.bare === raw.wrong);
      const options = shuffled(this.random, [
        { text: raw.fix, correct: true },
        ...raw.decoys.map((text) => ({ text, correct: false })),
      ]);
      return { tokenIndex, wrong: raw.wrong, fix: raw.fix, options, state: 'open', wrongPicks: new Set() };
    });
    this.page = {
      item,
      tokens,
      errors,
      activeError: null,
      timeLeft: pageSeconds(this.shift),
      timeTotal: pageSeconds(this.shift),
      lastTickSecond: -1,
      points: 0,
    };
    this.screen = SCREEN_PLAY;
    this.emit('page');
  }

  /** The error a token carries, or null when the token is clean copy. */
  errorAt(tokenIndex) {
    return this.page.errors.find((error) => error.tokenIndex === tokenIndex) ?? null;
  }

  /** Accuse a word of being the error. A right accusation circles it and opens the corrections. */
  accuse(tokenIndex) {
    if (this.screen !== SCREEN_PLAY || this.page.activeError !== null) return;
    const error = this.errorAt(tokenIndex);
    if (error !== null && error.state === 'open') {
      error.state = 'accused';
      this.page.activeError = error;
      this.emit('circle');
      return;
    }
    this.wrongAccuses += 1;
    this.streak = 0;
    this.page.timeLeft = Math.max(0, this.page.timeLeft - WRONG_ACCUSE_PENALTY);
    this.shake = { tokenIndex, t: 0.35 };
    this.addFloater(tokenIndex, `-${WRONG_ACCUSE_PENALTY}s`, 'pencil');
    this.emit('wrong');
    if (this.page.timeLeft <= 0) this.printPage();
  }

  /** Pick one of the corrections offered for the circled word. */
  chooseFix(optionIndex) {
    if (this.screen !== SCREEN_PLAY || this.page.activeError === null) return;
    const error = this.page.activeError;
    const option = error.options[optionIndex];
    if (!option || error.wrongPicks.has(optionIndex)) return;
    if (!option.correct) {
      error.wrongPicks.add(optionIndex);
      this.wrongFixes += 1;
      this.streak = 0;
      this.lives -= 1;
      this.strikesThisShift += 1;
      this.addFloater(error.tokenIndex, 'STRIKE', 'pencil');
      this.emit('strike');
      if (this.lives <= 0) this.finishRun();
      return;
    }
    error.state = 'fixed';
    this.page.activeError = null;
    this.fixes += 1;
    this.streak += 1;
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    const points = FIX_POINTS * streakMultiplier(this.streak);
    this.page.points += points;
    this.score += points;
    this.addFloater(error.tokenIndex, `+${points}`, 'good');
    this.emit('stamp');
    if (this.page.errors.every((entry) => entry.state === 'fixed')) this.completePage();
  }

  /** Every error on the page is fixed: bank the time bonus and show the stamp. */
  completePage() {
    const bonus = Math.floor(this.page.timeLeft) * TIME_BONUS_PER_SECOND;
    this.score += bonus;
    this.page.points += bonus;
    this.pagesFixed += 1;
    this.feedback = {
      kind: 'fixed',
      timer: FEEDBACK_TIME,
      points: this.page.points,
      bonus,
      kindLabel: this.page.item.kind,
      pair: this.page.errors.map((error) => `${error.wrong} → ${error.fix}`).join('  ·  '),
    };
    this.screen = SCREEN_FEEDBACK;
    this.emit('pagefixed');
  }

  /** The clock ran out: the page prints with its error showing, and the desk takes a strike. */
  printPage() {
    for (const error of this.page.errors) if (error.state !== 'fixed') error.state = 'revealed';
    this.page.activeError = null;
    this.pagesPrinted += 1;
    this.streak = 0;
    this.lives -= 1;
    this.strikesThisShift += 1;
    this.feedback = {
      kind: 'printed',
      timer: FEEDBACK_TIME + 0.45,
      points: 0,
      bonus: 0,
      kindLabel: this.page.item.kind,
      pair: this.page.errors.map((error) => `${error.wrong} → ${error.fix}`).join('  ·  '),
    };
    this.screen = SCREEN_FEEDBACK;
    this.pendingGameOver = this.lives <= 0;
    this.emit('press');
  }

  /** Move on from the feedback stamp: next page, front page, or the end of the run. */
  advance() {
    if (this.screen === SCREEN_SHIFT_END) {
      this.shift += 1;
      this.dealShift();
      this.emit('start');
      return;
    }
    if (this.screen !== SCREEN_FEEDBACK) return;
    if (this.pendingGameOver) {
      this.finishRun();
      return;
    }
    this.pageIndex += 1;
    if (this.pageIndex >= PAGES_PER_SHIFT) {
      this.shiftsDone += 1;
      this.cleanShift = this.strikesThisShift === 0;
      if (this.cleanShift) this.score += CLEAN_SHIFT_BONUS;
      this.screen = SCREEN_SHIFT_END;
      this.emit('frontpage');
      return;
    }
    this.dealPage();
  }

  /** The presses roll without you: stamp the grade and close the run. */
  finishRun() {
    this.screen = SCREEN_GAME_OVER;
    this.grade = gradeFor(this.score);
    if (this.score > this.best) this.best = this.score;
    this.emit('gameover');
  }

  /** A score or penalty note that floats up from a word and fades. */
  addFloater(tokenIndex, text, tone) {
    this.floaters.push({ tokenIndex, text, tone, t: 0, life: 1.1 });
  }

  /** Advance clocks and animations by one fixed step. */
  update(dt) {
    if (this.shake !== null) {
      this.shake.t -= dt;
      if (this.shake.t <= 0) this.shake = null;
    }
    for (const floater of this.floaters) floater.t += dt;
    this.floaters = this.floaters.filter((floater) => floater.t < floater.life);
    if (this.screen === SCREEN_PLAY) {
      this.page.timeLeft -= dt;
      const second = Math.ceil(this.page.timeLeft);
      if (second !== this.page.lastTickSecond) {
        this.page.lastTickSecond = second;
        if (this.page.timeLeft / this.page.timeTotal < CLOCK_DANGER_FRACTION && second > 0) this.emit('tick');
      }
      if (this.page.timeLeft <= 0) this.printPage();
    } else if (this.screen === SCREEN_FEEDBACK) {
      this.feedback.timer -= dt;
      if (this.feedback.timer <= 0) this.advance();
    }
  }

  /** Accuracy across every accusation and correction the player has made. */
  accuracy() {
    const total = this.fixes + this.wrongAccuses + this.wrongFixes;
    return total === 0 ? 1 : this.fixes / total;
  }
}
