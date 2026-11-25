// Luật học: hàm thuần, không đọc đồng hồ, không đụng trình duyệt.
export const BANDS = ["3.0-3.5", "4.0-4.5", "5.0", "6.0-6.5", "7.0+", "7.5", "8.0+"];
export const INTERVALS = [1, 3, 6, 10, 15, 25, 40];
export const KNOWN_STEP = 2; // "Tôi đã biết từ này" bắt đầu ở mốc 6 ngày
export const POINTS_TO_PASS = 5;
export const LEARNED = 5;
export const MIN_GAP = 3; // số câu tối thiểu giữa 2 lần hỏi cùng một từ

// ---------- Ngày ----------
export function dayKey(date) {
  const p = (n) => String(n).padStart(2, "0");
  return date.getFullYear() + "-" + p(date.getMonth() + 1) + "-" + p(date.getDate());
}
export function addDays(key, n) {
  const [y, m, d] = key.split("-").map(Number);
  return dayKey(new Date(y, m - 1, d + n, 12));
}

// ---------- Dữ liệu ----------
export function normalizeItems(words, phrases) {
  const toItem = (x, deck) => ({
    id: x.id, deck, text: deck === "words" ? x.word : x.phrase, ipa: x.ipa || "",
    pos: deck === "words" ? x.part_of_speech : x.kind,
    vi: x.meaning_vi, en: x.example_en, exVi: x.example_vi, note: x.note || "",
    band: x.band, topic: x.topic,
  });
  return [
    ...words.filter((x) => x.approved).map((x) => toItem(x, "words")),
    ...phrases.filter((x) => x.approved).map((x) => toItem(x, "phrases")),
  ];
}

// Chủ đề dưới 15 mục gộp vào "mixed"; trên 60 mục tách thành phần 1, 2, 3…
export function buildTopics(items) {
  const groups = new Map();
  for (const it of items) {
    if (!groups.has(it.topic)) groups.set(it.topic, []);
    groups.get(it.topic).push(it.id);
  }
  const topics = [], mixed = [];
  const push = (name, ids) => {
    const parts = Math.ceil(ids.length / 60);
    for (let i = 0; i < parts; i++) {
      const from = Math.floor(ids.length * i / parts), to = Math.floor(ids.length * (i + 1) / parts);
      topics.push({ name: parts > 1 ? name + " " + (i + 1) : name, ids: ids.slice(from, to) });
    }
  };
  for (const [name, ids] of groups) {
    if (ids.length < 15) mixed.push(...ids); else push(name, ids);
  }
  if (mixed.length) push("mixed", mixed);
  return topics;
}

export function topicStates(topics, progress) {
  let open = true;
  return topics.map((t) => {
    const st = t.ids.map((id) => (progress[id] ? progress[id].s : 0));
    const seen = st.filter((s) => s >= 1).length;
    const total = t.ids.length;
    const stars = seen < total ? 0 : st.every((s) => s === LEARNED) ? 3 : st.every((s) => s >= 4) ? 2 : 1;
    const status = seen === total ? "done" : open ? "current" : "locked";
    if (seen < total) open = false;
    return { name: t.name, ids: t.ids, total, seen, stars, status };
  });
}

// ---------- Tiến độ một mục: { s: stage, p: điểm, st: mốc, due: ngày ôn } ----------
// Nhóm lọc trong Kho từ: mỗi mục thuộc đúng một nhóm.
export const groupOf = (stage) => (!stage ? "new" : stage <= 3 ? "active" : stage === 4 ? "review" : "done");
export const startItem = () => ({ s: 1, p: 0 });
export const finishIntro = () => ({ s: 2, p: 0 });
export const markKnown = (today) => ({ s: 4, p: 0, st: KNOWN_STEP, due: addDays(today, INTERVALS[KNOWN_STEP]) });
export const markLearned = () => ({ s: LEARNED, p: 0 });

// ---------- Cấp độ người học tự chọn ----------
// Mức của một mục: 0 chưa học, 1–3 vào Stage tương ứng, 4 biết rõ (ôn sau 6 ngày), 5 đã thuộc.
export function setLevel(level, today) {
  if (level === 4) return markKnown(today);
  if (level === LEARNED) return markLearned();
  return { s: level, p: 0 };
}
// Các band thấp hơn hoặc bằng band đã học của một loại nội dung.
export function knownBands(upTo) {
  const i = BANDS.indexOf(upTo);
  return i < 0 ? [] : BANDS.slice(0, i + 1);
}
// Tiến độ thực dùng: band đã đánh dấu coi là học xong, trừ mục người học tự chọn mức (x).
// Không sửa tiến độ gốc, nên bỏ đánh dấu là trở lại như cũ.
export function effectiveProgress(progress, knownIds) {
  const out = { ...progress };
  for (const id of knownIds) if (!(progress[id] && progress[id].x)) out[id] = { s: LEARNED, p: 0, known: true };
  return out;
}
// Đánh dấu lại band thì bỏ cờ tự chọn của các mục trong band đó.
export function clearOverrides(progress, ids) {
  const out = { ...progress };
  for (const id of ids) if (out[id] && out[id].x) { const { x, ...rest } = out[id]; if (rest.s === 0) delete out[id]; else out[id] = rest; }
  return out;
}

export function applyAnswer(pr, ok, today) {
  if (pr.s === 2 || pr.s === 3) {
    const p = Math.max(0, pr.p + (ok ? 1 : -1));
    if (p < POINTS_TO_PASS) return { s: pr.s, p };
    return pr.s === 2 ? { s: 3, p: 0 } : { s: 4, p: 0, st: 0, due: addDays(today, INTERVALS[0]) };
  }
  if (pr.s === 4) {
    if (ok && pr.st >= INTERVALS.length - 1) return markLearned();
    const st = ok ? pr.st + 1 : Math.max(0, pr.st - 2);
    return { s: 4, p: 0, st, due: addDays(today, INTERVALS[st]) };
  }
  return pr;
}

export function dueIds(progress, today) {
  return Object.keys(progress).filter((id) => progress[id].s === 4 && progress[id].due <= today)
    .sort((a, b) => (progress[a].due < progress[b].due ? -1 : progress[a].due > progress[b].due ? 1 : 0));
}

export function streak(days, today) {
  let cur = 0, d = days[today] ? today : addDays(today, -1);
  while (days[d]) { cur++; d = addDays(d, -1); }
  let best = 0, run = 0, prev = null;
  for (const k of Object.keys(days).sort()) {
    run = prev && addDays(prev, 1) === k ? run + 1 : 1;
    best = Math.max(best, run); prev = k;
  }
  return { current: cur, best };
}

export const minutesPerDay = (newPerDay) => Math.max(1, Math.round(newPerDay * 2.4));

// ---------- Chữ và câu ----------
export const isFrame = (it) => it.text.includes("...");
export function normalizeAnswer(s) {
  return s.toLowerCase().replace(/[’‘]/g, "'").replace(/\.\.\.|…/g, " ").replace(/[.,?!;:]/g, " ").replace(/\s+/g, " ").trim();
}
const IRREGULAR = { be: "am|is|are|was|were|been|being", break: "broke|broken", bring: "brought", build: "built", buy: "bought", catch: "caught", choose: "chose|chosen", come: "came", cut: "cutting", do: "did|done|does", draw: "drew|drawn", drive: "drove|driven", fall: "fell|fallen", feel: "felt", find: "found", fly: "flew|flown|flies", get: "got|gotten|getting", give: "gave|given", go: "went|gone|goes", grow: "grew|grown", have: "has|had|having", hold: "held", keep: "kept", know: "knew|known", lay: "laid", lead: "led", leave: "left", lend: "lent", lose: "lost", make: "made", meet: "met", pay: "paid", put: "putting", rise: "rose|risen", run: "ran|running", say: "said", see: "saw|seen", sell: "sold", send: "sent", set: "setting", sing: "sang|sung", speak: "spoke|spoken", spend: "spent", stand: "stood", steal: "stole|stolen", take: "took|taken", teach: "taught", tell: "told", think: "thought", throw: "threw|thrown", tooth: "teeth", win: "won|winning", write: "wrote|written", foot: "feet", child: "children", wear: "wore|worn", drink: "drank|drunk", eat: "ate|eaten", sleep: "slept", shake: "shook|shaken", strike: "struck", shine: "shone", sink: "sank|sunk", fight: "fought", seek: "sought", swim: "swam", hide: "hid|hidden", bear: "bore|borne" };
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function formsOf(w) {
  const l = w.toLowerCase(), f = [esc(l) + "(?:s|es|d|ed|ing)?"];
  if (/[^aeiou]y$/.test(l)) f.push(esc(l.slice(0, -1)) + "(?:ies|ied)");
  if (/e$/.test(l)) f.push(esc(l.slice(0, -1)) + "ing");
  if (/[^aeiou][aeiou][^aeiouwxy]$/.test(l)) f.push(esc(l) + l.slice(-1) + "(?:ed|ing)");
  if (Object.hasOwn(IRREGULAR, l)) f.push(IRREGULAR[l]);
  return "(?:" + f.join("|") + ")";
}
// Tìm đúng chỗ của từ trong câu ví dụ; null nếu không tìm thấy thì không ra bài điền câu.
export function cloze(it) {
  if (isFrame(it)) return null;
  const text = it.text.replace(/[.?!]+$/, "");
  const re = new RegExp("(?<![\\p{L}\\p{N}'-])" + text.split(/\s+/).map(formsOf).join("\\s+") + "(?![\\p{L}\\p{N}-])", "iu");
  const m = re.exec(it.en.replace(/[’‘]/g, "'"));
  if (!m) return null;
  const before = it.en.slice(0, m.index), after = it.en.slice(m.index + m[0].length);
  if (!/[\p{L}]/u.test(before + after)) return null; // ví dụ chỉ là chính cụm từ
  return { before, answer: m[0], after };
}
export function isCorrectTyped(it, value, surface) {
  const v = normalizeAnswer(value);
  return !!v && (v === normalizeAnswer(it.text) || (!!surface && v === normalizeAnswer(surface)));
}
// Đơn vị để sắp xếp: chữ cái (từ đơn) hoặc từng từ (cụm ≥ 3 từ). null nếu không hợp.
export function arrangeUnits(it) {
  const words = it.text.split(/\s+/);
  if (words.length >= 3) return words.length <= 12 ? { units: words, sep: " " } : null;
  if (words.length === 2) return null;
  const letters = [...it.text];
  return letters.length >= 3 && letters.length <= 14 && new Set(letters).size > 1 ? { units: letters, sep: "" } : null;
}
export function shuffle(list, rnd) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

const senses = (vi) => vi.toLowerCase().replace(/\(.*?\)/g, "").split(/[,;/]/).map((s) => s.trim()).filter(Boolean);
export function distractors(it, pool, rnd, n = 3) {
  const own = new Set(senses(it.vi)), texts = new Set([normalizeAnswer(it.text)]), used = new Set(own), out = [];
  const take = (cands) => {
    for (const c of shuffle(cands, rnd)) {
      if (out.length >= n) return;
      const s = senses(c.vi), t = normalizeAnswer(c.text);
      if (c.id === it.id || texts.has(t) || s.some((x) => used.has(x))) continue;
      texts.add(t); s.forEach((x) => used.add(x)); out.push(c);
    }
  };
  const same = pool.filter((c) => c.deck === it.deck && c.band === it.band);
  take(same.filter((c) => c.pos === it.pos));
  if (out.length < n) take(same);
  if (out.length < n) take(pool.filter((c) => c.deck === it.deck));
  return out;
}

// ---------- Dạng câu hỏi ----------
export function stageKinds(it, stage, { canListen }) {
  const cz = cloze(it);
  if (stage === 2) return ["w2m", "m2w", ...(canListen && !isFrame(it) ? ["listen"] : []), ...(cz ? ["blank"] : [])];
  const kinds = [...(arrangeUnits(it) ? ["arrange"] : []), ...(cz ? ["typeBlank"] : [])];
  if (!isFrame(it) || !kinds.length) kinds.push("typeMeaning");
  return kinds;
}
export function pickKind(it, pr, opts, rnd, avoid) {
  let kinds = pr.s === 4
    ? (pr.st < 2 ? stageKinds(it, 2, opts) : [...stageKinds(it, 2, opts), ...stageKinds(it, 3, opts)])
    : stageKinds(it, pr.s, opts);
  if (kinds.length > 1 && avoid) kinds = kinds.filter((k) => k !== avoid);
  return kinds[Math.floor(rnd() * kinds.length)];
}

// ---------- Buổi học ----------
export const SESSION = { reviews: 20, practice: 8, perPractice: 3, newItems: 5 };

export function newLeft(daily, newPerDay) { return Math.max(0, newPerDay - (daily ? daily.n || 0 : 0)); }

// Mục mới lấy từ chủ đề đang mở của band; hết chủ đề thì sang chủ đề kế.
export function nextNewIds(topics, progress, n) {
  const out = [];
  for (const t of topics) for (const id of t.ids) { if (out.length >= n) return out; if (!progress[id] || progress[id].s === 0) out.push(id); }
  return out;
}

export function buildSession({ progress, topics, today, daily, newPerDay, has }) {
  const tasks = [];
  for (const id of dueIds(progress, today).filter(has).slice(0, SESSION.reviews)) tasks.push({ id, type: "review" });
  const active = Object.keys(progress).filter((id) => has(id) && progress[id].s >= 1 && progress[id].s <= 3);
  const intro = active.filter((id) => progress[id].s === 1).slice(0, SESSION.newItems);
  const practice = active.filter((id) => progress[id].s > 1)
    .sort((a, b) => (progress[a].last || "") < (progress[b].last || "") ? -1 : (progress[a].last || "") > (progress[b].last || "") ? 1 : 0)
    .slice(0, SESSION.practice);
  for (let k = 0; k < SESSION.perPractice; k++) for (const id of practice) tasks.push({ id, type: "practice" });
  const fresh = nextNewIds(topics, progress, Math.min(SESSION.newItems - intro.length, newLeft(daily, newPerDay)));
  for (const id of [...intro, ...fresh]) tasks.push({ id, type: "intro" });
  for (const mode of ["w2m", "m2w"]) for (const id of [...intro, ...fresh]) tasks.push({ id, type: "stage1", mode });
  return tasks;
}

// Luyện riêng một danh sách: không đổi điểm và lịch ôn.
export const FREE = { items: 20 };
export function buildFreeSession(ids, rnd) {
  return shuffle(ids, rnd).slice(0, FREE.items).map((id) => ({ id, type: "free" }));
}
export function pickFreeKind(it, opts, rnd) {
  const kinds = [...stageKinds(it, 2, opts), ...stageKinds(it, 3, opts)];
  return kinds[Math.floor(rnd() * kinds.length)];
}

// Chọn câu kế: hỏi lại đến lượt trước, rồi theo thứ tự; cùng một mục cách ít nhất MIN_GAP câu khi còn mục khác.
// lastAsked[id] = vị trí lần hỏi gần nhất; notBefore = vị trí sớm nhất của câu hỏi lại.
export function nextTaskIndex(tasks, pos, lastAsked) {
  const ready = (t) => (t.notBefore === undefined || t.notBefore <= pos)
    && (lastAsked[t.id] === undefined || pos - lastAsked[t.id] > MIN_GAP);
  const first = {};
  tasks.forEach((t, i) => { if (first[t.id] === undefined) first[t.id] = i; });
  const ok = (t, i) => ready(t) && first[t.id] === i; // giữ thứ tự trong cùng một mục
  let i = tasks.findIndex((t, k) => t.notBefore !== undefined && ok(t, k));
  if (i < 0) i = tasks.findIndex(ok);
  if (i >= 0) return i;
  let best = -1, age = -Infinity; // không đủ mục để giãn: lấy mục lâu chưa hỏi nhất
  tasks.forEach((t, k) => {
    if (first[t.id] !== k) return;
    const a = lastAsked[t.id] === undefined ? Infinity : pos - lastAsked[t.id];
    if (a > age) { age = a; best = k; }
  });
  return best;
}
// Trả lời sai: hỏi lại sau 4 câu, đứng trước các câu khác của cùng mục.
export function addRetry(tasks, task, pos) {
  return [{ ...task, retry: true, notBefore: pos + MIN_GAP + 1 }, ...tasks];
}
