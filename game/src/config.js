// Every tuning number, colour and font for DEADLINE in one place. The playfield is a fixed
// 1280x720 logical newsroom; the renderer scales it to the window, so no rule depends on the
// screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A shift is this many proof pages; finishing one prints the front page and starts a harder shift. */
export const PAGES_PER_SHIFT = 8;

/** Three strikes: a wrong correction, or a page that prints with its error, costs one. */
export const LIVES = 3;

/** Seconds on the press clock for a page, by shift: the first shift is generous, later ones squeeze. */
export const PAGE_TIME = { first: 22, perShift: -1.5, min: 10 };

/** Clicking a word that is not the error burns this many seconds off the press clock. */
export const WRONG_ACCUSE_PENALTY = 2;

/** Points for one correction before the streak multiplier and the time bonus. */
export const FIX_POINTS = 100;

/** Points per whole second left on the clock when a page is fully corrected. */
export const TIME_BONUS_PER_SECOND = 5;

/** Bonus for printing a clean front page (a whole shift with no strike lost in it). */
export const CLEAN_SHIFT_BONUS = 400;

/** Streak thresholds: [streak needed, multiplier]. The streak counts corrections in a row. */
export const STREAK_TIERS = [
  [0, 1],
  [3, 2],
  [5, 3],
  [8, 5],
];

/** How long the FIXED stamp and the revealed error stay on screen between pages, in seconds. */
export const FEEDBACK_TIME = 1.15;

/** The press clock turns red and starts ticking below this fraction of the page's time. */
export const CLOCK_DANGER_FRACTION = 0.28;

/** Shifts at which each error kind joins the wire: kind -> first shift it can appear in. */
export const KIND_UNLOCK_SHIFT = {
  Typo: 1,
  'Sound-alike': 1,
  'Word swap': 2,
  Grammar: 2,
  'Double error': 3,
};

export const PALETTE = {
  backdrop: '#141a24',
  backdropDeep: '#0d1119',
  paper: '#f7f1e0',
  paperShade: '#efe4c8',
  ink: '#1d2531',
  inkSoft: '#43506a',
  pencil: '#c8321e',
  pencilSoft: '#e0573f',
  gold: '#d9a441',
  goldSoft: '#f0cd7e',
  good: '#2e7d4f',
  muted: '#8b93a3',
  panel: '#fbf7ea',
  button: '#fffdf4',
  buttonEdge: '#1d2531',
};

export const FONTS = {
  masthead: '"Playfair Display", Georgia, "Times New Roman", serif',
  serif: 'Georgia, "Times New Roman", serif',
  hand: '"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive',
  sans: 'system-ui, -apple-system, "Segoe UI", sans-serif',
};

/** Where the best score and best grade are kept between visits (this browser only). */
export const BEST_KEY = 'deadline-night-editor.best';
