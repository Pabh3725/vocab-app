// FSRS-6 rút gọn cho Stage 4: bộ lịch theo ngày, tham số mặc định, chỉ trả lời Sai (Again) hoặc Đúng (Good).
// Công thức theo Open Spaced Repetition (ts-fsrs 6, giấy phép MIT); tests/fsrs.test.js đối chiếu với thư viện đó.
export const RETENTION = 0.9; // còn nhớ 90% khi tới hạn
export const MAX_DAYS = 180;
export const AGAIN = 1, HARD = 2, GOOD = 3, EASY = 4;
const W = [0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796, 1.4835, 0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542];
const DECAY = -W[20], FACTOR = Math.pow(0.9, 1 / DECAY) - 1;

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const round8 = (x) => Math.round(x * 1e8) / 1e8;
const rawD0 = (g) => W[4] - Math.exp(W[5] * (g - 1)) + 1;
export const initStability = (g) => Math.max(W[g - 1], 0.1);
export const initDifficulty = (g) => clamp(round8(rawD0(g)), 1, 10);
export const retrievability = (days, s) => Math.pow(1 + FACTOR * days / s, DECAY);
const days = (s, max) => clamp(Math.round(s / FACTOR * (Math.pow(RETENTION, 1 / DECAY) - 1)), 1, max);

function nextDifficulty(d, g) {
  const moved = d - W[6] * (g - 3) * (10 - d) / 9;
  return clamp(round8(W[7] * rawD0(EASY) + (1 - W[7]) * moved), 1, 10);
}
function nextStability(d, s, r, g) {
  if (g === AGAIN) return round8(Math.min(s, W[11] * Math.pow(d, -W[12]) * (Math.pow(s + 1, W[13]) - 1) * Math.exp(W[14] * (1 - r))));
  return round8(s * (1 + Math.exp(W[8]) * (11 - d) * Math.pow(s, -W[9]) * (Math.exp(W[10] * (1 - r)) - 1) * (g === HARD ? W[15] : 1)));
}
// Khoảng cách của các mức luôn tăng dần Again < Hard < Good, như thư viện gốc.
function spread(sAgain, sHard, sGood, max) {
  const again = Math.min(days(sAgain, max), days(sHard, max));
  const hard = Math.max(days(sHard, max), again + 1);
  return { again, good: Math.min(max, Math.max(days(sGood, max), hard + 1)) };
}

// Vào Stage 4 lần đầu. Trả { s: độ bền, d: độ khó, days: ôn lại sau mấy ngày }. max: khoảng ôn tối đa (tests đối chiếu với 90).
export function first(g, max = MAX_DAYS) {
  const good = spread(initStability(AGAIN), initStability(HARD), initStability(GOOD), max).good;
  return { s: initStability(g), d: initDifficulty(g), days: g === EASY ? Math.max(days(initStability(EASY), max), good + 1) : good };
}
// Một lần ôn sau `elapsed` ngày kể từ lần trước.
export function review({ s, d }, ok, elapsed, max = MAX_DAYS) {
  const r = retrievability(Math.max(0, elapsed), s);
  const st = (g) => nextStability(d, s, r, g), g = ok ? GOOD : AGAIN;
  const gap = spread(st(AGAIN), st(HARD), st(GOOD), max);
  return { s: st(g), d: nextDifficulty(d, g), days: ok ? gap.good : gap.again };
}
