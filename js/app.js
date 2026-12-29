import * as L from "./logic.js";
import * as store from "./store.js";
import { call } from "./api.js";
import { openAccount, dropAccount, undoKey } from "./sync.js";
import { Login, ImportPrompt, Message, AccountCard, SyncNotice } from "./account-ui.js";

const { useState, useEffect, useMemo, useRef } = React;
const html = htm.bind(React.createElement);

// ---------- Icons ----------
const ICONS = {
  home: [["path", { d: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" }]],
  learn: [["path", { d: "M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z" }], ["path", { d: "M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z" }]],
  progress: [["path", { d: "M5 20V11" }], ["path", { d: "M12 20V4" }], ["path", { d: "M19 20v-6" }]],
  settings: [["path", { d: "M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" }], ["circle", { cx: 15, cy: 6, r: 2 }], ["circle", { cx: 9, cy: 12, r: 2 }], ["circle", { cx: 17, cy: 18, r: 2 }]],
  speaker: [["path", { d: "M11 5 6 9H2v6h4l5 4z" }], ["path", { d: "M15.5 8.5a5 5 0 0 1 0 7" }], ["path", { d: "M19 5a10 10 0 0 1 0 14" }]],
  x: [["path", { d: "M18 6 6 18M6 6l12 12" }]],
  check: [["path", { d: "M20 6 9 17l-5-5" }]],
  flame: [["path", { d: "M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z" }]],
  search: [["circle", { cx: 11, cy: 11, r: 7 }], ["path", { d: "m20 20-3.5-3.5" }]],
  back: [["path", { d: "M19 12H5M12 19l-7-7 7-7" }]],
  chevron: [["path", { d: "m9 18 6-6-6-6" }]],
  star: [["polygon", { points: "12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26" }]],
  sun: [["circle", { cx: 12, cy: 12, r: 4 }], ["path", { d: "M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" }]],
  moon: [["path", { d: "M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z" }]],
  monitor: [["rect", { x: 3, y: 4, width: 18, height: 12, rx: 2 }], ["path", { d: "M8 20h8M12 16v4" }]],
  clock: [["circle", { cx: 12, cy: 12, r: 9 }], ["path", { d: "M12 7v5l3 2" }]],
  refresh: [["path", { d: "M3 12a9 9 0 1 0 3-6.7L3 8" }], ["path", { d: "M3 3v5h5" }]],
  arrowUp: [["path", { d: "M12 19V5M5 12l7-7 7 7" }]],
  lock: [["rect", { x: 5, y: 11, width: 14, height: 10, rx: 2 }], ["path", { d: "M8 11V7a4 4 0 0 1 8 0v4" }]],
  eye: [["path", { d: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" }], ["circle", { cx: 12, cy: 12, r: 3 }]],
};
function Icon({ name, size = 22, fill = "none", label }) {
  return html`<svg width=${size} height=${size} viewBox="0 0 24 24" fill=${fill} stroke="currentColor" strokeWidth="1.9"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden=${label ? undefined : "true"} role=${label ? "img" : undefined} aria-label=${label}>
    ${ICONS[name].map(([tag, attrs], i) => React.createElement(tag, { key: i, ...attrs }))}
  </svg>`;
}


// ---------- Tiện ích ----------
const canListen = "speechSynthesis" in window;
const SPEAK_FIRST = ["listen", "w2m"]; // dạng câu đã đọc từ ngay lúc hiện ra
let listenOff = false; // người học bấm "Không nghe được": bỏ dạng nghe tới khi tải lại trang
const listenOpts = () => ({ canListen: canListen && !listenOff });
const KIND_NAMES = { reply: "Chọn câu đáp", dialog: "Điền vào hội thoại", w2m: "Từ → nghĩa", m2w: "Nghĩa → từ", listen: "Nghe → chọn từ", blank: "Điền câu", typeBlank: "Gõ cụm vào câu", typeMeaning: "Nghĩa → gõ từ", frame: "Chọn khung", typeGap: "Gõ từ còn thiếu", arrange: "Xếp từ", form: "Dạng đúng của từ", typeForm: "Gõ dạng đúng của từ" };
let accent = "en-GB"; // Giao tiếp đọc giọng Mỹ
function speak(text, queue) {
  try {
    if (!queue) window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/\.\.\./g, ", "));
    u.lang = accent; u.rate = 0.9;
    window.speechSynthesis.speak(u);
  } catch (e) {}
}
const today = () => L.dayKey(new Date());
const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1);
const bandLabel = (b) => b.replace("-", "–");
const STAGE_NAMES = { 0: "Chưa học", 1: "Stage 1", 2: "Stage 2", 3: "Stage 3", 4: "Stage 4", 5: "Đã xong" };
const STAGE_COLORS = ["c-slate", "c-blue", "c-violet", "c-peach", "c-pink", "c-mint"];
const stageColorOf = (name) => STAGE_COLORS[Object.keys(STAGE_NAMES).find((k) => STAGE_NAMES[k] === name)] || "c-slate";
// Màu thẻ chủ đề xoay vòng theo vị trí, không mang nghĩa Stage.
const TOPIC_COLORS = ["c-peach", "c-mint", "c-violet", "c-blue", "c-pink"];
const DECKS = { words: "Từ vựng", phrases: "Cụm từ" }; // hai loại nội dung của lộ trình IELTS
const PATHS = { ...DECKS, talk: "Giao tiếp" }; // pk: khoá lộ trình (words / phrases / talk) cho band, số mục mới, ôn tối đa
const unit = (deck) => (deck === "words" ? "từ" : deck === "talk" ? "mục" : "cụm");
// Tên cấp theo thang của từng loại: Band 4.0–5.0 (từ vựng), Cấp A2 (cụm từ), Giao tiếp A2.
const scaleWord = (deck) => (deck === "words" ? "band" : "cấp");
const levelName = (deck, b) => (deck === "words" ? "Band " + bandLabel(b) : deck === "talk" ? "Giao tiếp " + b : "Cấp " + bandLabel(b));
const pathLabel = (pk, band) => (pk === "talk" ? "Giao tiếp · " + band : DECKS[pk] + " · " + levelName(pk, band));
const REGISTER_COLORS = { "thân mật": "c-peach", "trung tính": "c-slate", "lịch sự": "c-blue", "trang trọng": "c-violet" };
let SIT_NAMES = {}; // tên tình huống của Giao tiếp, nạp lúc khởi động
const nf = (n) => n.toLocaleString("vi");
const LEVELS = [
  [1, "Chưa biết", "Học từ đầu, Stage 1"],
  [2, "Biết sơ", "Luyện nghĩa, Stage 2"],
  [3, "Biết nghĩa, chưa viết được", "Luyện viết, Stage 3"],
  [4, "Biết rõ", "Vào Stage 4, ôn ngay hôm nay"],
  [5, "Đã thuộc", "Học xong, không cần ôn"],
];
const GROUPS = [["active", "Đang học", "c-violet"], ["review", "Đang ôn", "c-pink"], ["done", "Đã xong", "c-mint"], ["new", "Chưa học", "c-slate"], ["all", "Tất cả", "c-blue"]];
const GROUP_EMPTY = { new: "Bạn đã gặp hết các mục.", active: "Không có mục nào đang học.", review: "Chưa có mục nào vào ôn dài hạn.", done: "Chưa có mục nào đã xong." };
const TOPIC_VI = { family: "Gia đình", city: "Thành phố", nature: "Thiên nhiên", travel: "Du lịch", health: "Sức khoẻ", shopping: "Mua sắm", food: "Ăn uống", leisure: "Giải trí", education: "Giáo dục", work: "Công việc", technology: "Công nghệ", body: "Cơ thể", emotion: "Cảm xúc", home: "Nhà cửa", time: "Thời gian", transport: "Giao thông", sport: "Thể thao", animals: "Động vật", daily: "Hằng ngày", mixed: "Tổng hợp", environment: "Môi trường", society: "Xã hội", media: "Truyền thông", personality: "Tính cách", science: "Khoa học", general: "Từ thông dụng", linking: "Từ nối", economy: "Kinh tế", culture: "Văn hoá", academic: "Học thuật", government: "Nhà nước", opinion: "Quan điểm", abstract: "Khái niệm trừu tượng", "phrasal verbs": "Phrasal verb", urban: "Đô thị", arts: "Nghệ thuật", collocation: "Collocation", "sentence frames": "Mẫu câu", "functional expressions": "Câu giao tiếp", "prepositional phrases": "Cụm giới từ", "fixed expressions": "Cụm cố định", idioms: "Thành ngữ", "dependent prepositions": "Giới từ đi kèm", collocations: "Collocation", "word patterns": "Word pattern", "fixed phrases": "Cụm cố định & từ nối", frames: "Mẫu câu & câu giao tiếp" };
function topicLabel(name) {
  if (SIT_NAMES[name]) return SIT_NAMES[name];
  const m = /^(.*?)( \d+)?$/.exec(name);
  return (TOPIC_VI[m[1]] || cap(m[1])) + (m[2] || "");
}
const POS_VI = { noun: "danh từ", verb: "động từ", adjective: "tính từ", adverb: "trạng từ", preposition: "giới từ", conjunction: "liên từ", determiner: "từ hạn định", pronoun: "đại từ", phrase: "cụm từ", "prepositional phrase": "cụm giới từ", "functional expression": "câu giao tiếp", "sentence frame": "mẫu câu", linking: "từ nối", "fixed phrase": "cụm cố định", idiom: "thành ngữ", "dependent preposition": "giới từ đi kèm", pattern: "mẫu câu" };
const posLabel = (p) => POS_VI[p] || p;
const POS_SHORT = { noun: "n", verb: "v", adjective: "adj", adverb: "adv", "phrasal verb": "phr v" };

// us: cách hiện của lộ trình Giao tiếp (chính tả, IPA Mỹ). talk: cấp và tình huống (L.buildTalk).
function makeCatalog(items, families, talk, us) {
  const byId = {}, bands = {}, topics = {};
  for (const it of items) byId[it.id] = it;
  for (const deck of Object.keys(DECKS)) {
    bands[deck] = [];
    for (const band of L.scaleOf(deck)) {
      const list = items.filter((x) => x.deck === deck && x.band === band);
      if (!list.length) continue;
      bands[deck].push({ band, ids: list.map((x) => x.id), total: list.length });
      // Cụm từ: chủ đề là nhóm (phrasal verb, collocation...), chia phần khoảng 30 cụm rồi xen kẽ các nhóm.
      topics[deck + "|" + band] = L.buildTopics(list, deck === "phrases" ? { order: L.PHRASE_GROUPS, size: 30 } : undefined);
    }
  }
  bands.talk = talk.levels;
  for (const l of talk.levels) topics["talk|" + l.band] = talk.topics[l.band];
  const idsUpTo = (deck, upTo) => {
    const set = new Set(L.knownBands(upTo, deck)); // một mốc "đến band" hoặc danh sách band
    return bands[deck].filter((b) => set.has(b.band)).flatMap((b) => b.ids);
  };
  return { items, byId, bands, idsUpTo, topicsOf: (deck, band) => topics[deck + "|" + band], families, talk, us };
}

// Nơi của mục trong kho: band IELTS, cấp Giao tiếp, hoặc cả hai (mục dùng chung).
function placeOf(x) {
  const talk = x.talk ? "Giao tiếp " + x.talk.level + " · " + topicLabel(x.talk.sit) : "";
  if (x.deck === "talk") return talk;
  return levelName(x.deck, x.band) + (x.ownBand && x.ownBand !== x.band ? " (cùng họ, gốc band " + bandLabel(x.ownBand) + ")" : "") + (talk ? " · " + talk : "");
}

// Màn hình nằm ở #hash để nút Back của trình duyệt dùng được.
const SCREENS = ["home", "learn", "progress", "words", "settings", "session", "result"];
const readHash = () => { const h = location.hash.slice(1); return SCREENS.includes(h) ? h : "home"; };

// ---------- App ----------
function App({ cats, account, onSignOut, onDeleted }) {
  const [data, setData] = useState(() => account.load());
  const [tab, setTabState] = useState(() => { const h = readHash(); return h === "session" || h === "result" ? "home" : h; });
  const [theme, setTheme] = useState(() => store.getPref("va-theme", "system"));
  const [result, setResult] = useState(null);
  const [tasks, setTasks] = useState(null);
  const [toast, setToast] = useState(null); // chữ, hoặc { text, undo: true }
  const [undos, setUndos] = useState(() => store.getPref(undoKey(account.user.id), []));
  const [day, setDay] = useState(today);
  const { state, ok } = data;

  const setTab = (t, replace) => {
    if (replace) history.replaceState(null, "", "#" + t); else if (readHash() !== t) history.pushState(null, "", "#" + t);
    setTabState(t);
  };
  const running = useRef({ tasks: null, result: null });
  running.current = { tasks, result };
  useEffect(() => {
    if (readHash() !== tab) history.replaceState(null, "", "#" + tab);
    const on = () => {
      const h = readHash();
      // Không quay lại buổi học đã rời.
      if (h === "session" || (h === "result" && !running.current.result)) { history.replaceState(null, "", "#home"); setTabState("home"); } else setTabState(h);
    };
    window.addEventListener("popstate", on);
    return () => window.removeEventListener("popstate", on);
  }, []);

  // Luôn tính từ bản mới nhất rồi lưu ngay.
  const latest = useRef(state);
  const update = (fn) => {
    latest.current = fn(latest.current);
    const ok = account.save(latest.current); // có thể gộp với thay đổi của tab khác, onChange đã cập nhật latest
    setData({ state: latest.current, ok });
  };
  const effOf = (s) => L.effectiveProgress(s.progress, Object.keys(DECKS).flatMap((d) => cat.idsUpTo(d, s.settings.known[d])));
  const cache = useRef({});
  const getProgress = () => {
    const s = latest.current, c = cache.current;
    if (c.p !== s.progress || c.k !== s.settings.known) cache.current = { p: s.progress, k: s.settings.known, v: effOf(s) };
    return cache.current.v;
  };
  // Bản mới từ máy chủ hoặc từ tab khác.
  useEffect(() => account.onChange((next) => { latest.current = next; setData((d) => ({ ...d, state: next })); setUndos(store.getPref(undoKey(account.user.id), [])); }), []);
  useEffect(() => {
    const root = document.documentElement;
    if (theme === "system") root.removeAttribute("data-theme"); else root.setAttribute("data-theme", theme);
    store.setPref("va-theme", theme);
  }, [theme]);
  useEffect(() => { window.scrollTo(0, 0); }, [tab]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), toast.undo ? 7000 : 2800); return () => clearTimeout(t); }, [toast]);
  useEffect(() => {
    const check = () => setDay(today());
    document.addEventListener("visibilitychange", check);
    const t = setInterval(check, 60000);
    return () => { document.removeEventListener("visibilitychange", check); clearInterval(t); };
  }, []);

  // Lộ trình: IELTS (từ vựng / cụm từ, theo band) hoặc Giao tiếp (theo cấp). pk là khoá cài đặt của lộ trình đang học.
  const track = state.settings.track === "talk" ? "talk" : "ielts", cat = cats[track];
  accent = track === "talk" ? "en-US" : "en-GB";
  const progress = getProgress();
  const { deck, perDay, known } = state.settings, pk = track === "talk" ? "talk" : deck;
  const newPerDay = L.perDayOf(perDay[pk]), reviewMax = L.reviewCapOf(newPerDay, (state.settings.reviewMax || {})[pk]);
  const bands = cat.bands[pk];
  const band = bands.some((b) => b.band === state.settings.bands[pk]) ? state.settings.bands[pk] : bands[0].band;
  const topics = cat.topicsOf(pk, band);
  const tstates = useMemo(() => L.topicStates(topics, progress), [topics, progress]);
  const setSettings = (patch) => update((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
  const setBand = (b) => update((s) => ({ ...s, settings: { ...s.settings, bands: { ...s.settings.bands, [pk]: b } } }));
  const setTrack = (t) => setSettings({ track: t });
  // Một lần đánh dấu: ghi lại để hoàn tác được, kể cả sau khi tải lại trang.
  const saveUndos = (list) => { setUndos(list); store.setPref(undoKey(account.user.id), list); };
  const act = (text, fn, meta) => {
    let before, after; update((s) => (after = fn((before = s))));
    const e = L.undoEntry(before, after, { text, at: new Date().toISOString(), ...meta });
    const list = [...store.getPref(undoKey(account.user.id), []), e].slice(-10);
    while (list.length > 1 && JSON.stringify(list).length > 6e5) list.shift();
    saveUndos(list); setToast({ text, undo: true });
  };
  const undo = () => {
    const list = store.getPref(undoKey(account.user.id), undos), e = list[list.length - 1]; if (!e) return;
    let r; update((s) => (r = L.undoChange(s, e)).state);
    saveUndos(list.slice(0, -1));
    setToast("Đã hoàn tác" + (r.skipped ? ", " + nf(r.skipped) + " mục đã học tiếp nên giữ nguyên" : ""));
  };
  // Màn chào: đánh dấu đã học đến band nào.
  const setKnown = (d, upTo) => update((s) => {
    const all = L.markBands(s, { deck: d, bands: cat.bands[d], targets: L.scaleOf(d), action: "unmark", today: today() }).state;
    if (!upTo) return all;
    const scale = cat.bands[d].map((b) => b.band), upto = scale.slice(0, scale.indexOf(upTo) + 1); // đến cấp này
    return L.markBands(all, { deck: d, bands: cat.bands[d], targets: upto, action: "done", today: today() }).state;
  });
  const markBand = (d, targets, action) => {
    const name = DECKS[d] + " " + scaleWord(d) + " " + (targets.length > 1 ? bandLabel(targets[0]) + " đến " : "") + bandLabel(targets[targets.length - 1]);
    const run = (s) => L.markBands(s, { deck: d, bands: cat.bands[d], targets, action, today: today() });
    const { spread } = run(latest.current);
    const text = { done: "coi là đã xong", unmark: "bỏ đánh dấu, tiến độ cũ trở lại", reset: "về chưa học", review: spread && (spread.n ? "ôn " + nf(spread.n) + " mục, rải trong " + nf(L.daysBetween(today(), spread.last)) + " ngày" : "không còn mục nào cần đưa vào Stage 4") }[action];
    act(name + ": " + text, (s) => run(s).state, { deck: d, to: { review: 4, reset: 0 }[action] });
  };
  const bumpDay = (days, patch) => { const t = today(), d = days[t] || { n: 0, a: 0 }; return { ...days, [t]: { n: d.n + (patch.n || 0), a: d.a + (patch.a || 0) } }; };
  const logDay = (patch) => update((s) => ({ ...s, days: bumpDay(s.days, patch) }));
  const setItem = (id, fn, dayPatch) => update((s) => {
    const prev = s.progress[id], next = L.carry(prev, fn(prev), today());
    return {
      ...s,
      progress: { ...s.progress, [id]: dayPatch && dayPatch.n ? { ...next, nd: today() } : next },
      days: dayPatch ? bumpDay(s.days, dayPatch) : s.days,
    };
  });
  // Người học tự chọn mức cho một mục; mức này thắng cả band đã đánh dấu.
  const chooseLevel = (id, level, name, dayPatch, value) => act(cat.byId[id].text + ": " + name, (s) => ({
    ...s, progress: { ...s.progress, [id]: { ...L.carry(s.progress[id], value || L.setLevel(level, today()), today()), x: 1, ...(dayPatch && dayPatch.n ? { nd: today() } : {}) } }, days: dayPatch ? bumpDay(s.days, dayPatch) : s.days,
  }), { to: level });
  const onReset = () => { setUndos([]); setTab("home", true); setToast("Tài khoản đã về mặc định, chưa học gì"); };

  const counts = useMemo(() => {
    const c = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, known: 0 };
    for (const id in progress) if (cat.byId[id]) { c[progress[id].s]++; if (progress[id].known) c.known++; }
    return c;
  }, [progress]);
  const due = useMemo(() => L.dueIds(progress, day).filter((id) => cat.byId[id]).length, [progress, day]);
  const streak = useMemo(() => L.streak(state.days, day), [state.days, day]);
  const setSize = L.setSizeOf(state.settings.setSize);
  const pathIds = bands.find((b) => b.band === band).ids;
  const scope = pk === "talk" ? { inDeck: (id) => Object.hasOwn(cat.talk.levelOf, id), inBand: (id) => cat.talk.levelOf[id] === band } : {};
  const planNow = () => L.dayPlan({ progress: getProgress(), topics, today: today(), daily: { n: L.newToday(latest.current.progress, pathIds, today()) }, newPerDay, reviewMax, byId: cat.byId, opts: listenOpts(), deck: pk, band, ...scope });
  const work = useMemo(planNow, [progress, topics, day, state.days, newPerDay, reviewMax, listenOff]);
  const others = useMemo(() => L.otherPaths({ progress, byId: cat.byId, today: day, deck: pk, bands: { ...state.settings.bands, [pk]: band } }), [progress, day, pk, band, state.settings.bands]);
  const setPerDay = (d, n) => update((s) => ({ ...s, settings: { ...s.settings, perDay: { ...s.settings.perDay, [d]: n } } }));
  const setReviewMax = (d, n) => update((s) => ({ ...s, settings: { ...s.settings, reviewMax: { ...s.settings.reviewMax, [d]: n } } }));
  const setPath = (d, b) => update((s) => ({ ...s, settings: { ...s.settings, ...(d === "talk" ? { track: "talk" } : { track: "ielts", deck: d }), bands: { ...s.settings.bands, [d]: b } } }));
  const plan = { due: work.due.length, held: work.held, cut: work.cut, fresh: work.fresh.length, practice: work.started.length + work.practice.length, waiting: work.waiting, questions: work.questions, sets: L.setCount(work.questions, setSize) };
  plan.any = plan.questions > 0;

  const open = (list) => { setTasks(list); setTab("session", tab === "result"); };
  const startSession = () => {
    const list = L.buildSet(planNow(), setSize, Math.random);
    if (list.length) open(list); else setToast("Lộ trình này hôm nay đã xong. Muốn học thêm, chọn " + scaleWord(pk) + " khác hoặc tăng số mục mới.");
  };
  const startFree = (ids) => open(L.buildFreeSession(ids, Math.random));

  const props = { cat, account, onSignOut, onDeleted, state, progress, deck, pk, track, setTrack, band, bands, known, tstates, setSettings, setPerDay, setReviewMax, setBand, setKnown, markBand, undos, undo, onReset, chooseLevel, setItem, setTab, theme, setTheme, streak, counts, plan, others, setPath, perDay, setSize, startSession, startFree, setToast, day, saveOk: ok };
  if (!state.settings.welcomed) return html`<div className="app solo"><main><${Welcome} ...${props} /></main>${toast && html`<div className="toast" role="status">${toast.text || toast}</div>`}</div>`;
  let screen;
  if (tab === "home") screen = html`<${Home} ...${props} />`;
  else if (tab === "learn") screen = html`<${Learn} ...${props} />`;
  else if (tab === "progress") screen = html`<${Progress} ...${props} />`;
  else if (tab === "words") screen = html`<${Words} ...${props} />`;
  else if (tab === "settings") screen = html`<${Settings} ...${props} />`;
  else if (tab === "session") screen = html`<${Session} cat=${cat} initial=${tasks} getProgress=${getProgress} setItem=${setItem} chooseLevel=${chooseLevel} logDay=${logDay} setToast=${setToast} tail=${() => L.tailSet(planNow(), setSize, Math.random)}
    onExit=${() => setTab("home", true)} onFinish=${(r) => { setResult(r); setTab("result", true); }} />`;
  else screen = html`<${Result} ...${props} result=${result} />`;

  const solo = tab === "session" || tab === "result";
  return html`<div className=${"app" + (solo ? " solo" : "")}>
    ${!solo && html`<nav className="tabbar" aria-label="Điều hướng chính"><div className="tabs">
      <span className="brand" aria-hidden="true"><span className="logo">V</span>Vocab App</span>
      ${[["home", "Trang chủ", "home"], ["learn", "Học", "learn"], ["words", "Kho từ", "search"], ["progress", "Tiến độ", "progress"], ["settings", "Cài đặt", "settings"]].map(([k, label, ic]) => html`
        <button key=${k} className=${"tab" + (tab === k ? " active" : "")} aria-current=${tab === k ? "page" : undefined} onClick=${() => setTab(k)}>
          <${Icon} name=${ic} />${label}${k === "learn" && due > 0 && html`<span className="badge num" aria-label=${due + " mục cần ôn"}>${nf(due)}</span>`}
        </button>`)}
    </div></nav>`}
    <main key=${tab}>${screen}</main>
    ${toast && html`<div className="toast" role="status">${toast.text || toast}${toast.undo && html`<button onClick=${undo}>Hoàn tác</button>`}</div>`}
  </div>`;
}

// Dải chấm tiến độ: có tiến độ thì ít nhất 1 chấm, đủ chấm chỉ khi xong hẳn.
function Dots({ value, n = 14, color = "", ...rest }) {
  const on = value >= 1 ? n : value > 0 ? Math.max(1, Math.min(n - 1, Math.floor(value * n))) : 0;
  return html`<div className=${"dots " + color} role="img" aria-label=${Math.floor(value * 100) + "%"} ...${rest}>${Array.from({ length: n }, (_, i) => html`<i key=${i} className=${i < on ? "f" : ""}></i>`)}</div>`;
}
function StageTiles({ cat, counts }) {
  const started = [1, 2, 3, 4, 5].reduce((a, s) => a + counts[s], 0);
  return html`<div className="stages">
    ${[0, 1, 2, 3, 4, 5].map((s) => html`<div key=${s} className=${"tint " + STAGE_COLORS[s]}><b className="num">${nf(s ? counts[s] : cat.items.length - started)}</b><span>${STAGE_NAMES[s]}</span></div>`)}
  </div>`;
}
function SaveNotice({ saveOk }) {
  return saveOk ? null : html`<p className="notice" role="alert">Trình duyệt không cho lưu tiến độ (chế độ riêng tư hoặc hết bộ nhớ). Phần chưa gửi lên tài khoản sẽ mất khi đóng trang.</p>`;
}
function Seg({ value, onChange, options, label }) {
  return html`<div className="seg" style=${{ gridTemplateColumns: "repeat(" + options.length + ", 1fr)" }} role="group" aria-label=${label}>
    ${options.map(([k, text, ic]) => html`<button key=${k} aria-pressed=${value === k} className=${value === k ? "on" : ""} onClick=${() => onChange(k)}>${ic && html`<${Icon} name=${ic} size=${18} />`}${text}</button>`)}
  </div>`;
}
function DeckPicker({ deck, setSettings }) {
  return html`<${Seg} value=${deck} onChange=${(k) => setSettings({ deck: k })} options=${Object.entries(DECKS)} label="Loại nội dung" />`;
}
// IELTS (rồi chọn từ vựng / cụm từ) hoặc Giao tiếp
function PathPicker(p) {
  return html`<${Seg} value=${p.track} onChange=${p.setTrack} options=${[["ielts", "IELTS"], ["talk", "Giao tiếp"]]} label="Lộ trình" />${p.track === "ielts" && html`<${DeckPicker} ...${p} />`}`;
}
function BandPicker({ pk, band, bands, known, setBand }) {
  const marked = L.knownBands(known[pk], pk);
  return html`<div className="bandpick" role="group" aria-label=${pk === "words" ? "Band muốn học" : "Cấp muốn học"}>
    ${bands.map((b) => html`<button key=${b.band} aria-pressed=${band === b.band} className=${band === b.band ? "on" : ""} onClick=${() => setBand(b.band)}>
      <b>${bandLabel(b.band)}</b><span>${marked.includes(b.band) ? "✓ đã học" : nf(b.total) + " " + unit(pk)}</span></button>`)}
  </div>`;
}
// Màn chào: đã học đến band nào
function KnownPicker({ deck, cat, known, setKnown }) {
  const marked = L.knownBands(known[deck], deck), w = scaleWord(deck);
  return html`<label className="pickline"><span><b>${DECKS[deck]}</b></span>
    <select className="field" value=${marked[marked.length - 1] || ""} onChange=${(e) => setKnown(deck, e.target.value || null)} aria-label=${"Đã học " + DECKS[deck].toLowerCase() + " đến " + w}>
      <option value="">Chưa học ${w} nào</option>
      ${cat.bands[deck].map((b) => html`<option key=${b.band} value=${b.band}>Đã học đến ${bandLabel(b.band)}</option>`)}
    </select></label>`;
}
// Cài đặt: đánh dấu từng band đã học hay chưa
function BandManager({ cat, progress, known, deck: curDeck, markBand, undos, undo }) {
  const [deck, setDeck] = useState(curDeck);
  const [edit, setEdit] = useState(null);
  const marked = L.knownBands(known[deck], deck), w = scaleWord(deck);
  const rows = useMemo(() => cat.bands[deck].map((b) => {
    const n = { new: 0, active: 0, review: 0, done: 0 };
    for (const id of b.ids) n[L.groupOf(progress[id] ? progress[id].s : 0)]++;
    return { ...b, n };
  }), [deck, progress]);
  const text = (b) => (marked.includes(b.band) ? "Đánh dấu đã xong" : b.n.new === b.total ? "Chưa học" : b.n.done === b.total ? "Đã xong" : GROUPS.filter(([k]) => b.n[k]).map(([k, name]) => nf(b.n[k]) + " " + name.toLowerCase()).join(" · "));
  const last = undos[undos.length - 1];
  return html`<section className="card stack"><h2>Band, cấp đã học</h2>
    <p className="muted small">Chọn một ${w} để đánh dấu đã học, cho ôn ở Stage 4 hoặc đưa về chưa học.</p>
    <${Seg} value=${deck} onChange=${setDeck} options=${Object.entries(DECKS)} label="Loại nội dung để đánh dấu" />
    <div className="bandlist">${rows.map((b) => html`<button key=${b.band} className=${marked.includes(b.band) ? "on" : ""} onClick=${() => setEdit(b)}>
      <b>${bandLabel(b.band)}</b><span className="grow"><span className="num small">${nf(b.total)} ${unit(deck)}</span><span className="muted tiny num">${text(b)}</span></span><${Icon} name="chevron" size=${18} /></button>`)}</div>
    ${last && html`<div className="undoline"><p className="small"><span className="muted">Lần đánh dấu gần nhất</span><br />${last.text}</p><button className="btn btn-secondary mini" onClick=${undo}><${Icon} name="refresh" size=${16} /> Hoàn tác</button></div>`}
    ${edit && html`<${BandSheet} deck=${deck} b=${edit} rows=${rows} marked=${marked} onClose=${() => setEdit(null)} onPick=${(targets, action) => { markBand(deck, targets, action); setEdit(null); }} />`}
  </section>`;
}
function BandSheet({ deck, b, rows, marked, onPick, onClose }) {
  const [below, setBelow] = useState(false);
  const i = rows.findIndex((x) => x.band === b.band), list = below ? rows.slice(0, i + 1) : [b], targets = list.map((x) => x.band);
  const sum = (k) => list.reduce((a, x) => a + x.n[k], 0), u = unit(deck);
  const isMarked = targets.some((x) => marked.includes(x)), todo = list.reduce((a, x) => a + (marked.includes(x.band) ? x.total : x.n.new + x.n.active), 0);
  const touched = list.some((x) => marked.includes(x.band) || x.n.new < x.total);
  const acts = [
    targets.some((x) => !marked.includes(x)) && ["done", "c-mint", "Đã học xong, không ôn", "Không hỏi lại. Tiến độ cũ được giữ"],
    todo > 0 && ["review", "c-pink", "Đã học, ôn ở Stage 4", "Khoảng " + nf(todo) + " " + u + ", rải " + L.SPREAD + " mục mỗi ngày (" + nf(Math.ceil(todo / L.SPREAD)) + " ngày)"],
    isMarked && ["unmark", "c-violet", "Bỏ đánh dấu", "Trở lại tiến độ trước khi đánh dấu"],
    touched && ["reset", "c-slate", "Đưa về chưa học", "Xoá tiến độ của " + (below ? "các " + scaleWord(deck) + " này" : scaleWord(deck) + " này") + ", học lại từ đầu"],
  ].filter(Boolean);
  return html`<${Sheet} label=${levelName(deck, b.band)} title=${DECKS[deck] + " · " + levelName(deck, b.band).toLowerCase()} onClose=${onClose}>
    ${i > 0 && html`<${Seg} value=${below} onChange=${setBelow} options=${[[false, "Chỉ " + scaleWord(deck) + " này"], [true, "Cả " + scaleWord(deck) + " thấp hơn"]]} label="Áp dụng cho" />`}
    <p className="muted small num">${nf(list.reduce((a, x) => a + x.total, 0))} ${u}: ${nf(sum("done"))} đã xong · ${nf(sum("review"))} đang ôn · ${nf(sum("active"))} đang học · ${nf(sum("new"))} chưa học</p>
    <div className="levels">${acts.map(([k, c, name, desc]) => html`<button key=${k} className=${"level " + c} onClick=${() => onPick(targets, k)}><b>${name}</b><span>${desc}</span></button>`)}</div>
    <p className="muted tiny">Đánh dấu nhầm thì bấm Hoàn tác.</p>
  </${Sheet}>`;
}
function Stars({ n }) {
  return html`<span className="tstars" role="img" aria-label=${n + " trên 3 sao"}>${[0, 1, 2].map((i) => html`<span key=${i} className=${i < n ? "" : "off"}><${Icon} name="star" size=${18} fill="currentColor" /></span>`)}</span>`;
}
function TopicPath({ pk, cat, tstates, plan, startSession }) {
  const u = unit(pk), talk = pk === "talk";
  const [all, setAll] = useState(false);
  const [read, setRead] = useState(null); // tình huống đang xem hội thoại
  const ci = tstates.findIndex((t) => t.status === "current");
  const from = all || ci < 0 ? 0 : Math.max(0, ci - 1), to = all ? tstates.length : Math.min(tstates.length, from + 6);
  return html`<div className="stack"><ol className="path">
    ${tstates.slice(from, to).map((t, k) => { const i = from + k; return html`<li key=${t.name} className="topic frame">
      <div className=${"tint " + TOPIC_COLORS[i % TOPIC_COLORS.length]}>
        <div className="row between"><span className="pill">${{ done: "Đã xong", current: "Đang học", locked: "Chưa mở" }[t.status]}</span>
          ${t.status === "locked" ? html`<span className="tnode"><${Icon} name="lock" size=${16} /></span>` : html`<${Stars} n=${t.stars} />`}</div>
        <div><p className="small">${talk ? "Tình huống" : "Chủ đề"} ${i + 1}</p><h3>${topicLabel(t.name)}</h3></div>
        <${Dots} value=${t.seen / t.total} />
      </div>
      <div className="foot"><span className="small muted num">${t.status === "locked" ? t.total + " " + u + " · mở khi xong " + (talk ? "tình huống" : "chủ đề") + " trước" : t.seen + " / " + t.total + " " + u + " đã gặp"}</span>
        <span className="row" style=${{ gap: 8 }}>${talk && t.status !== "locked" && dialoguesOf(cat, t.name).length > 0 && html`<button className="btn btn-secondary mini" onClick=${() => setRead(t.name)}>Hội thoại</button>`}
        ${t.status === "current" && html`<button className="btn mini" disabled=${!plan.any} onClick=${startSession}>${plan.any ? "Học tiếp" : "Đã xong"}</button>`}</span></div>
    </li>`; })}
  </ol>
  ${read && html`<${DialogueSheet} sit=${read} cat=${cat} onClose=${() => setRead(null)} />`}
  ${tstates.length > 6 && html`<button className="btn btn-secondary" aria-expanded=${all} onClick=${() => setAll(!all)}>${all ? "Thu gọn" : "Xem cả " + tstates.length + (talk ? " tình huống" : " chủ đề")}</button>`}</div>`;
}
const dialoguesOf = (cat, sit) => { const s = cat.talk.situations.find((x) => x.id === sit); return s ? s.dialogues : []; };
// Hội thoại của một tình huống: bài đọc, nghe từng lượt hoặc cả bài; bản dịch ẩn, chạm để hiện.
function DialogueSheet({ sit, cat, onClose }) {
  const list = dialoguesOf(cat, sit), [k, setK] = useState(0), [vi, setVi] = useState(false), d = list[k];
  useEffect(() => () => { try { window.speechSynthesis.cancel(); } catch (e) {} }, []);
  const playAll = () => { try { window.speechSynthesis.cancel(); } catch (e) {} d.lines.forEach((l) => speak(l.en, true)); };
  return html`<${Sheet} label=${"Hội thoại: " + topicLabel(sit)} title=${topicLabel(sit)} onClose=${onClose}>
    ${list.length > 1 && html`<div className="dialogtabs" role="group" aria-label="Chọn hội thoại">${list.map((x, i) => html`<button key=${x.id} className=${"chip" + (i === k ? " c-violet" : "")} aria-pressed=${i === k} onClick=${() => setK(i)}>${i + 1}. ${x.title}</button>`)}</div>`}
    <div className="row between wrap"><h3>${d.title}</h3><span className="row" style=${{ gap: 8 }}>
      <button className="btn btn-secondary mini" aria-pressed=${vi} onClick=${() => setVi(!vi)}>${vi ? "Ẩn bản dịch" : "Hiện bản dịch"}</button>
      ${canListen && html`<button className="btn mini" onClick=${playAll}><${Icon} name="speaker" size=${16} /> Nghe cả bài</button>`}</span></div>
    <div className="dialog">${d.lines.map((l, i) => html`<div key=${d.id + i} className=${"dline" + (i % 2 ? " right" : "")}>
      <span className="who small">${l.who}</span>
      <div className="bubble">${canListen && html`<button className="icon-btn" aria-label=${"Nghe: " + l.en} onClick=${() => speak(l.en)}><${Icon} name="speaker" size=${16} /></button>`}
        <div><p>${l.en}</p>${vi && html`<p className="muted small">${l.vi}</p>`}</div></div>
    </div>`)}</div>
  </${Sheet}>`;
}
// Các lộ trình khác đang học dở: bấm để chuyển sang
function OtherPaths({ others, setPath, setTab }) {
  if (!others.length) return null;
  return html`<section className="card stack"><h2>Lộ trình khác đang học</h2>
    <div className="bandlist">${others.map((o) => html`<button key=${o.deck + o.band} onClick=${() => { setPath(o.deck, o.band); setTab("learn"); window.scrollTo(0, 0); }}>
      <span className="grow"><b>${pathLabel(o.deck, o.band)}</b><span className="muted tiny num">${[o.active && nf(o.active) + " đang học", o.due && nf(o.due) + " cần ôn"].filter(Boolean).join(" · ")}</span></span><${Icon} name="chevron" size=${18} /></button>`)}</div>
  </section>`;
}
function ThemeButton({ theme, setTheme }) {
  const next = theme === "system" ? "light" : theme === "light" ? "dark" : "system";
  const name = { system: "theo máy", light: "sáng", dark: "tối" };
  return html`<button className="icon-btn" onClick=${() => setTheme(next)} aria-label=${"Giao diện " + name[theme] + ", chuyển sang " + name[next]}><${Icon} name=${theme === "dark" ? "moon" : theme === "light" ? "sun" : "monitor"} /></button>`;
}
function weekDays(day, days) {
  const [y, m, d] = day.split("-").map(Number);
  const dow = (new Date(y, m - 1, d, 12).getDay() + 6) % 7;
  return ["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((label, i) => ({ label, done: !!days[L.addDays(day, i - dow)], now: i === dow }));
}

function Welcome(p) {
  const { setSettings, perDay, setPerDay } = p;
  return html`<div className="screen">
    <div className="stack" style=${{ gap: 6 }}><p className="eyebrow">Vocab App</p><h1>Chào bạn! Bạn đã học đến đâu?</h1>
      <p className="muted">Phần đã học sẽ được tính là xong và không hỏi lại. Đổi lúc nào cũng được trong Cài đặt.</p></div>
    <section className="card stack">
      <${KnownPicker} ...${p} deck="words" />
      <${KnownPicker} ...${p} deck="phrases" />
    </section>
    <section className="card stack"><p className="label">Muốn học trước</p><${PathPicker} ...${p} /></section>
    <section className="card stack"><p className="label">Số mục mới mỗi ngày</p>
      ${Object.entries(DECKS).map(([d, name]) => html`<${React.Fragment} key=${d}><p><b>${name}</b></p>
        <${Seg} value=${perDay[d]} onChange=${(n) => setPerDay(d, n)} options=${[0, 5, 10, 15, 20].map((n) => [n, String(n)])} label=${name + " mới mỗi ngày"} /></${React.Fragment}>`)}
    </section>
    <button className="btn" onClick=${() => setSettings({ welcomed: true })}>Bắt đầu</button>
  </div>`;
}

function Home(p) {
  const { cat, counts, pk, band, plan, streak, state, day, tstates, startSession, setTab, theme, setTheme, setSize } = p;
  const [read, setRead] = useState(false);
  const studied = !!state.days[day];
  const ci = tstates.findIndex((t) => t.status === "current"), cur = tstates[ci], nxt = tstates[ci + 1];
  const cta = !plan.any ? "Hôm nay đã xong" : studied ? "Học set tiếp" : "Bắt đầu học";
  const [y, m, d] = day.split("-").map(Number);
  return html`<div className="screen">
    <div className="head">
      <div><p className="eyebrow">${cap(new Date(y, m - 1, d).toLocaleDateString("vi", { weekday: "long", day: "numeric", month: "long" }))}</p><h1>${studied ? "Hôm nay bạn học tốt lắm!" : "Chào bạn, học một chút nhé?"}</h1></div>
      <div className="row"><button className="btn" disabled=${!plan.any} onClick=${startSession}>${cta}</button><${ThemeButton} theme=${theme} setTheme=${setTheme} /></div>
    </div>
    <${SaveNotice} saveOk=${p.saveOk} /><${SyncNotice} account=${p.account} />
    <p className="muted num">${pathLabel(pk, band)}: ${plan.any ? "hôm nay còn khoảng " + nf(plan.questions) + " câu, chia " + nf(plan.sets) + " set (mỗi set " + setSize + " câu)" : "bạn đã xong mọi câu của hôm nay."}${plan.waiting > 0 && " " + nf(plan.waiting) + " " + unit(pk) + " đã xong Stage 2, ngày mai học Stage 3."}</p>
    ${plan.cut && html`<p className="notice info" role="status">${plan.held ? "Còn " + nf(plan.held) + " mục đến hạn để ngày mai. Hôm nay tạm dừng mục mới để bắt kịp bài ôn." : "Đang tồn nhiều mục cần ôn nên hôm nay học nửa số mục mới."}</p>`}
    <section className="today" aria-label="Hôm nay">
      ${[["c-blue", "Cần ôn", plan.due, plan.held ? "Trộn vào các set · còn " + nf(plan.held) + " mục để ngày mai" : "Trộn vào các set"], ["c-pink", "Đang học", plan.practice, "Stage 1 đến Stage 3 của " + scaleWord(pk)],
        ["c-mint", "Mục mới", plan.fresh, plan.cut === "none" ? "Tạm dừng vì còn nhiều mục cần ôn" : plan.cut === "half" ? "Giảm một nửa vì còn nhiều mục cần ôn" : "Còn lại hôm nay của " + scaleWord(pk)]].map(([c, t, n, desc]) => html`
        <div key=${t} className="frame"><div className=${"tint " + c}><span className="pill">${t}</span><div><span className="big num">${nf(n)}</span><p className="small desc">${desc}</p></div></div></div>`)}
    </section>
    <div className="cols">
    <section className="frame" aria-label=${pk === "talk" ? "Tình huống đang học" : "Chủ đề đang học"}>
      <div className="tint c-violet">
        <div className="row between"><span className="pill">${pathLabel(pk, band)}</span>${cur && html`<span className="small num">${Math.floor(cur.seen / cur.total * 100)}%</span>`}</div>
        ${cur ? html`<div><p className="small">${pk === "talk" ? "Tình huống" : "Chủ đề"} ${ci + 1} / ${tstates.length}</p><h3>${topicLabel(cur.name)}</h3></div><${Dots} value=${cur.seen / cur.total} />`
        : html`<p><b>Bạn đã đi hết ${scaleWord(pk)} này.</b> Chọn ${scaleWord(pk)} khác để học mục mới.</p>`}
      </div>
      <div className="foot"><span className="small muted num">${cur ? cur.seen + " / " + cur.total + " " + unit(pk) + " đã gặp" + (nxt ? " · tiếp theo: " + topicLabel(nxt.name) : "") : ""}</span>
        <span className="row" style=${{ gap: 8 }}>${pk === "talk" && cur && dialoguesOf(cat, cur.name).length > 0 && html`<button className="btn btn-secondary mini" onClick=${() => setRead(true)}>Hội thoại</button>`}<button className="btn btn-secondary mini" onClick=${() => setTab("learn")}>${pk === "talk" ? "Đổi lộ trình" : pk === "words" ? "Đổi band" : "Đổi cấp"}</button></span></div>
      ${read && cur && html`<${DialogueSheet} sit=${cur.name} cat=${cat} onClose=${() => setRead(false)} />`}
    </section>
    <section className="frame" aria-label="Chuỗi ngày học">
      <div className="tint c-peach">
        <div className="row between"><span className="pill">Chuỗi ngày học</span><${Icon} name="flame" /></div>
        <p><span className="big num">${streak.current}</span> ngày${studied ? " · hôm nay đã học" : ""}</p>
        <div className="week">${weekDays(day, state.days).map((w) => html`<span key=${w.label} className=${"day" + (w.done ? " done" : "") + (w.now ? " now" : "")} role="img" aria-label=${w.label + (w.done ? ", đã học" : "") + (w.now ? ", hôm nay" : "")}>${w.done ? html`<${Icon} name="check" size=${15} />` : w.label}</span>`)}</div>
      </div>
    </section>
    </div>
    <${OtherPaths} ...${p} />
    <section className="card stack"><div className="row between"><h2>Từ của bạn</h2><span className="count num">${nf(cat.items.length)}</span></div><${StageTiles} cat=${cat} counts=${counts} /></section>
  </div>`;
}

function Learn(p) {
  const { plan, pk, band, tstates, startSession, setSize } = p, talk = pk === "talk";
  return html`<div className="screen">
    <h1>Học</h1>
    <section className="card stack"><h2>Lộ trình và ${scaleWord(pk)}</h2><${PathPicker} ...${p} />
      ${talk && html`<p className="muted small">Tiếng Anh hằng ngày, giọng Mỹ. Từ đã học bên IELTS dùng chung tiến độ, đã học xong thì không giới thiệu lại.</p>`}<${BandPicker} ...${p} /></section>
    <section className="card stack">
      <div className="row between"><h2>Kế hoạch hôm nay</h2><span className="count num">${nf(plan.sets)} set</span></div>
      <p><span className="chip c-violet">${pathLabel(pk, band)}</span></p>
      <p className="muted small num">Khoảng ${nf(plan.questions)} thẻ và câu hỏi, mỗi set ${setSize} câu, trộn đều ba phần dưới đây.</p>
      <div className="steps">
        <div className="step c-blue"><span className="n">1</span><div><b>Ôn mục đến hạn</b><p className="muted small">${plan.due} ${unit(pk)} cần ôn ${talk ? "trong lộ trình Giao tiếp" : "ở mọi band"}, nhiều hơn ở các set đầu</p></div></div>
        <div className="step c-pink"><span className="n">2</span><div><b>Luyện Stage 2–3</b><p className="muted small">${plan.practice} ${unit(pk)} đang học ở ${scaleWord(pk)} này${plan.waiting > 0 && ", " + nf(plan.waiting) + " " + unit(pk) + " chờ ngày mai học Stage 3"}</p></div></div>
        <div className="step c-mint"><span className="n">3</span><div><b>Mục mới</b><p className="muted small">Còn ${plan.fresh} ${unit(pk)} mới hôm nay ở ${scaleWord(pk)} này</p></div></div>
      </div>
      <button className="btn" disabled=${!plan.any} onClick=${startSession}>${plan.any ? "Bắt đầu học" : "Hôm nay đã xong"}</button>
    </section>
    <${OtherPaths} ...${p} />
    <section className="stack">
      <div className="row between"><h2>${talk ? "Các tình huống" : "Lộ trình chủ đề"}</h2><span className="count num">${tstates.filter((t) => t.status === "done").length} / ${tstates.length} xong</span></div>
      <p className="muted small">1 sao: gặp hết · 2 sao: tất cả vào Stage 4 · 3 sao: học xong hết</p>
      <${TopicPath} key=${pk + p.band} ...${p} />
    </section>
    <details className="card"><summary><h2>Các Stage hoạt động thế nào?</h2></summary>
      <div className="stack" style=${{ marginTop: 14 }}>
      ${[
        ["Stage 1", "Giới thiệu", "Xem thẻ: nghĩa, giải thích, cách dùng, ví dụ, họ từ, phát âm. Ngày đầu học Stage 1 và 2."],
        ["Stage 2", "Trắc nghiệm nghĩa", "Chọn nghĩa, chọn từ. Từ vựng thêm nghe (trừ từ thuộc một họ). Giao tiếp: mẫu câu thêm chọn câu đáp phù hợp. Mỗi dạng đủ 2 điểm."],
        ["Stage 3", "Viết lại", "Từ hôm sau ngày gặp lần đầu. Từ vựng: nghĩa → gõ từ, từ có họ thêm chọn dạng đúng của từ. Cụm từ: điền câu, cùng gõ từ còn thiếu (cụm ngắn) hoặc xếp từ (cụm dài); khung thì gõ từ còn thiếu và chọn khung cho câu. Giao tiếp: mục có trong hội thoại thêm điền vào hội thoại. Mỗi dạng đủ 2 điểm."],
        ["Stage 4", "Ôn dài hạn (FSRS 90%)", "Hẹn ôn khi bạn còn nhớ khoảng 90%, cách tối đa 180 ngày. Mỗi lần ôn 1 câu, không trắc nghiệm. Từ có họ thêm gõ dạng đúng của từ. Cụm từ: gõ cả cụm (cụm dài thì xếp từ), và gõ cụm vào câu. Sai thì ôn lại sớm hơn. Đúng ở lần ôn 180 ngày là đã xong. Mỗi ngày ôn tối đa theo Cài đặt (tự động 10 lần số mục mới), còn lại để hôm sau."],
      ].map(([s, t, d]) => html`<div key=${s} className="row" style=${{ alignItems: "flex-start" }}>
          <span className=${"chip " + stageColorOf(s)}>${s}</span><div><b>${t}</b><p className="muted small">${d}</p></div>
        </div>`)}
      <div className="intervals"><span className="muted">Nếu luôn đúng, ôn sau (ngày)</span>${L.reviewChain().map((n) => html`<span key=${n} className="chip c-pink">${n}</span>`)}</div></div>
    </details>
  </div>`;
}

function Progress(p) {
  const { cat, progress, pk, bands, known, counts, streak, setTab } = p;
  const marked = L.knownBands(known[pk], pk);
  const rows = useMemo(() => bands.map((b) => {
    const ts = L.topicStates(cat.topicsOf(pk, b.band), progress);
    return { ...b, learned: b.ids.filter((id) => progress[id] && progress[id].s === L.LEARNED).length, stars: ts.reduce((a, t) => a + t.stars, 0), max: ts.length * 3 };
  }), [pk, progress]);
  return html`<div className="screen">
    <h1>Tiến độ</h1>
    <section className="card stack" aria-label="Số mục theo Stage"><div className="row between"><h2>Theo Stage</h2><span className="count num">${nf(cat.items.length)}</span></div><${StageTiles} cat=${cat} counts=${counts} /></section>
    ${counts.known > 0 && html`<p className="muted small">${nf(counts.known)} mục trong "Đã xong" là do bạn đánh dấu band, cấp đã học.</p>`}
    <div className="pair" role="group" aria-label="Chuỗi ngày học">
      <section className="frame"><div className="tint c-peach"><div className="row between"><span className="pill">Học liên tiếp</span><${Icon} name="flame" /></div><p><span className="big num">${streak.current}</span> ngày</p></div></section>
      <section className="frame"><div className="tint c-violet"><div className="row between"><span className="pill">Chuỗi dài nhất</span><${Icon} name="star" /></div><p><span className="big num">${streak.best}</span> ngày</p></div></section>
    </div>
    <section className="card stack">
      <h2>Đã xong theo ${scaleWord(pk)}</h2>
      <${PathPicker} ...${p} />
      ${rows.map((b) => { const raw = b.learned / b.total * 100, pct = Math.floor(raw); const hit = [100, 75, 50, 25].find((m) => raw >= m); return html`<div key=${b.band} className="bandrow">
        <b>${bandLabel(b.band)}</b>
        <${Dots} value=${raw / 100} n=${20} color="c-mint" aria-label=${pct + "% đã xong"} />
        <span className="num muted small">${marked.includes(b.band) ? "✓ đã đánh dấu" : (hit ? "🎉 " : "") + pct + "% · ★ " + b.stars + "/" + b.max}</span>
      </div>`; })}
      <p className="muted small">Mốc ăn mừng: 25% · 50% · 75% · 100%</p>
    </section>
    <button className="btn btn-secondary" onClick=${() => setTab("words")}>Xem kho từ <${Icon} name="chevron" size=${18} /></button>
  </div>`;
}

// Bảng trượt từ dưới lên
function Sheet({ label, title, onClose, children }) {
  useEffect(() => { const k = (e) => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, []);
  return html`<${React.Fragment}><div className="scrim" onClick=${onClose}></div>
  <div className="sheet neutral" role="dialog" aria-modal="true" aria-label=${label}>
    <div className="row between"><h3>${title}</h3><button className="icon-btn" aria-label="Đóng" onClick=${onClose} ref=${(el) => { if (el && !el.dataset.f) { el.dataset.f = 1; el.focus(); } }}><${Icon} name="x" /></button></div>
    ${children}
  </div></${React.Fragment}>`;
}
function Levels({ levels, level, onPick }) {
  return html`<div className="levels">${levels.map(([n, name, desc]) => html`<button key=${n} className=${"level " + STAGE_COLORS[n] + (level === n ? " on" : "")} aria-pressed=${level === n} onClick=${() => onPick(n, name)}><b>${name}</b><span>${desc}</span></button>`)}</div>`;
}
// Chọn mức cho một mục
function LevelSheet({ it, level, onPick, onClose }) {
  return html`<${Sheet} label=${"Mức của " + it.text} title=${it.text} onClose=${onClose}>
    <p className="muted small">${it.vi}</p><${Levels} levels=${[[0, "Chưa học", "Bỏ tiến độ của mục này"], ...LEVELS]} level=${level} onPick=${onPick} />
  </${Sheet}>`;
}
// "Tôi đã biết": có ôn tiếp ở Stage 4 không. next: lịch ôn nếu chọn có; stage4: mục đang ở Stage 4. title không được lộ đáp án khi chưa trả lời.
function KnowSheet({ title, next, stage4, onPick, onClose }) {
  const plan = !stage4 ? "Vào Stage 4, ôn ngay hôm nay" : next.due > today() ? "Hỏi lại sau " + nf(L.daysBetween(today(), next.due)) + " ngày cho chắc" : "Giữ lịch ôn";
  const levels = [[4, "Có, ôn ở Stage 4", plan], [5, "Không, coi như đã xong", "Không hỏi lại nữa"]];
  return html`<${Sheet} label=${"Đã biết: " + title} title=${title} onClose=${onClose}>
    <p><b>Bạn muốn ôn tiếp ở Stage 4 không?</b></p>
    <${Levels} levels=${next.s === 4 ? levels : levels.slice(1)} onPick=${(n) => onPick(n, LEVELS[n - 1][1])} />
  </${Sheet}>`;
}

// Lọc band: band IELTS ("4.0-5.0") hoặc cấp Giao tiếp ("talk:A2", gồm cả mục dùng chung).
const inBand = (x, b) => (b.startsWith("talk:") ? !!x.talk && x.talk.level === b.slice(5) : x.deck !== "talk" && x.band === b);
function Words({ cat, progress, chooseLevel, startFree }) {
  const [f, setFState] = useState({ q: "", deck: "all", band: "all", st: "active", view: "items" });
  const [limit, setLimit] = useState(50);
  const [edit, setEdit] = useState(null);
  const setF = (patch) => { setFState((x) => ({ ...x, ...patch })); setLimit(50); };
  const stageOf = (id) => (progress[id] ? progress[id].s : 0);
  // Số trên mỗi nhóm đếm theo ô tìm, band và loại đang chọn.
  const groups = useMemo(() => {
    const k = f.q.trim().toLowerCase(), g = { all: [], new: [], active: [], review: [], done: [] };
    for (const x of cat.items) {
      if ((f.deck !== "all" && x.deck !== f.deck) || (f.band !== "all" && !inBand(x, f.band))) continue;
      if (k && !x.text.toLowerCase().includes(k) && !x.vi.toLowerCase().includes(k)) continue;
      g.all.push(x); g[L.groupOf(stageOf(x.id))].push(x);
    }
    return g;
  }, [f.q, f.deck, f.band, progress]);
  const list = groups[f.st];
  // Xem theo họ: họ có từ thuộc band đang lọc, khớp ô tìm (từ, nghĩa, gốc).
  const fams = useMemo(() => {
    if (f.view !== "families") return [];
    const k = f.q.trim().toLowerCase(), its = (g) => g.members.filter((m) => m.id).map((m) => cat.byId[m.id]);
    return cat.families.filter((g) => its(g).length && (f.band === "all" || its(g).some((x) => x.band === f.band))
      && (!k || g.root.toLowerCase().includes(k) || g.members.some((m) => m.text.toLowerCase().includes(k)) || its(g).some((x) => x.vi.toLowerCase().includes(k))));
  }, [f.q, f.band, f.view]);
  const shown = f.view === "families" ? fams.flatMap((g) => g.members.filter((m) => m.id).map((m) => cat.byId[m.id])) : list;
  const ready = shown.filter((x) => stageOf(x.id) >= 2).map((x) => x.id);
  return html`<div className="screen">
    <h1>Kho từ</h1>
    <${Seg} value=${f.view} onChange=${(v) => setF({ view: v })} options=${[["items", "Từng mục"], ["families", "Họ từ"]]} label="Cách xem kho từ" />
    <div className="search"><${Icon} name="search" size=${20} /><input className="field" placeholder=${f.view === "families" ? "Tìm từ, nghĩa hoặc gốc" : "Tìm từ hoặc nghĩa"} value=${f.q} onInput=${(e) => setF({ q: e.target.value })} aria-label="Tìm từ" /></div>
    ${f.view === "families" ? html`<${FamilyList} fams=${fams} band=${f.band} setBand=${(b) => setF({ band: b })} limit=${limit} setLimit=${setLimit} cat=${cat} stageOf=${stageOf} onEdit=${setEdit} ready=${ready} startFree=${startFree} />` : html`<${React.Fragment}>
    <div className="groups" role="group" aria-label="Lọc theo tình trạng học">
      ${GROUPS.map(([k, name, c]) => html`<button key=${k} className=${"group " + c + (f.st === k ? " on" : "")} aria-pressed=${f.st === k} onClick=${(e) => { setF({ st: k }); e.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" }); }}>${name}<span className="num">${nf(groups[k].length)}</span></button>`)}
    </div>
    <div className="filters">
      <select className="field" value=${f.band} onChange=${(e) => setF({ band: e.target.value })} aria-label="Lọc theo band">
        <option value="all">Mọi band, cấp</option>${L.BANDS.map((b) => html`<option key=${b} value=${b}>Band ${bandLabel(b)}</option>`)}${L.CEFR.map((b) => html`<option key=${b} value=${b}>Cụm từ ${bandLabel(b)}</option>`)}${cat.talk.levels.map((l) => html`<option key=${l.band} value=${"talk:" + l.band}>Giao tiếp ${l.band}</option>`)}
      </select>
      <select className="field" value=${f.deck} onChange=${(e) => setF({ deck: e.target.value })} aria-label="Lọc theo loại">
        <option value="all">Mọi loại</option>${Object.entries(DECKS).map(([k, t]) => html`<option key=${k} value=${k}>${t}</option>`)}<option value="talk">Mục riêng của Giao tiếp</option>
      </select>
    </div>
    <div className="row between wrap"><p className="muted small num">${nf(list.length)} mục</p>
      ${ready.length > 0 && html`<button className="btn mini" onClick=${() => startFree(ready)}><${Icon} name="refresh" size=${16} /> Luyện ${Math.min(ready.length, L.FREE.items)} mục</button>`}</div>
    ${list.length === 0 ? html`<section className="card stack center"><p><b>${!f.q && f.band === "all" && f.deck === "all" && GROUP_EMPTY[f.st] || "Không có mục nào khớp bộ lọc."}</b></p>
      <button className="btn btn-secondary" onClick=${() => setF({ q: "", deck: "all", band: "all", st: "all" })}>Xem tất cả</button></section>`
    : html`<section className="card list">
      ${list.slice(0, limit).map((x) => { const s = stageOf(x.id); return html`<div key=${x.id} className="wrow">
        ${canListen && html`<button className="icon-btn" aria-label=${"Nghe " + x.text} onClick=${() => speak(x.text)}><${Icon} name="speaker" size=${18} /></button>`}
        <div className="w"><b>${x.text}</b> <span className="ipa small">${x.ipa}</span><p className="small">${x.vi}</p><p className="muted small">${x.en}</p><p className="muted tiny">${placeOf(x)} · ${posLabel(x.pos)}</p></div>
        <button className=${"chip lvl " + STAGE_COLORS[s]} aria-label=${"Đổi mức của " + x.text + ", đang là " + STAGE_NAMES[s]} onClick=${() => setEdit(x)}>${STAGE_NAMES[s]}<${Icon} name="chevron" size=${14} /></button>
      </div>`; })}
    </section>`}
    ${list.length > limit && html`<button className="btn btn-secondary" onClick=${() => setLimit(limit + 100)}>Xem thêm</button>`}
    </${React.Fragment}>`}
    ${edit && html`<${LevelSheet} it=${edit} level=${stageOf(edit.id)} onClose=${() => setEdit(null)}
      onPick=${(n, name) => { if (n !== stageOf(edit.id)) chooseLevel(edit.id, n, name); setEdit(null); }} />`}
  </div>`;
}

// Kho từ xem theo họ: mỗi họ một thẻ, các họ cùng gốc đứng liền nhau (attachFamilies đã xếp).
function FamilyList({ fams, band, setBand, limit, setLimit, cat, stageOf, onEdit, ready, startFree }) {
  const n = Math.ceil(limit / 5); // mỗi họ vài từ: 10 họ cho mỗi 50 mục
  return html`<${React.Fragment}>
    <div className="filters">
      <select className="field" value=${band} onChange=${(e) => setBand(e.target.value)} aria-label="Lọc theo band">
        <option value="all">Mọi band</option>${L.BANDS.map((b) => html`<option key=${b} value=${b}>Band ${bandLabel(b)}</option>`)}
      </select>
    </div>
    <div className="row between wrap"><p className="muted small num">${nf(fams.length)} họ</p>
      ${ready.length > 0 && html`<button className="btn mini" onClick=${() => startFree(ready)}><${Icon} name="refresh" size=${16} /> Luyện ${Math.min(ready.length, L.FREE.items)} mục</button>`}</div>
    ${fams.length === 0 ? html`<section className="card stack center"><p><b>Không có họ từ nào khớp bộ lọc.</b></p></section>`
    : fams.slice(0, n).map((g) => html`<section key=${g.id} className="card stack famcard">
      <div>${g.root ? html`<p className="eyebrow">Gốc <b>${g.root}</b> = ${g.rootVi}</p>` : html`<p className="eyebrow">Họ từ</p>`}${g.note && html`<p className="small muted">${g.note}</p>`}</div>
      <div className="list">${g.members.map((m) => { if (!m.id) return html`<div key=${m.text} className="wrow basic"><div className="w"><b>${m.text}</b> <span className="muted small">${posLabel(m.pos)} · từ cơ bản, không có trong kho</span></div></div>`;
        const x = cat.byId[m.id], s = stageOf(x.id);
        return html`<div key=${x.id} className="wrow">
          ${canListen && html`<button className="icon-btn" aria-label=${"Nghe " + x.text} onClick=${() => speak(x.text)}><${Icon} name="speaker" size=${18} /></button>`}
          <div className="w"><b>${x.text}</b> <span className="muted small">${posLabel(x.pos)}</span><p className="small">${x.vi}</p><p className="muted tiny">${levelName(x.deck, x.band)}${x.ownBand && x.ownBand !== x.band ? " (cùng họ, gốc band " + bandLabel(x.ownBand) + ")" : ""}</p></div>
          <button className=${"chip lvl " + STAGE_COLORS[s]} aria-label=${"Đổi mức của " + x.text + ", đang là " + STAGE_NAMES[s]} onClick=${() => onEdit(x)}>${STAGE_NAMES[s]}<${Icon} name="chevron" size=${14} /></button>
        </div>`; })}</div>
    </section>`)}
    ${fams.length > n && html`<button className="btn btn-secondary" onClick=${() => setLimit(limit + 100)}>Xem thêm</button>`}
  </${React.Fragment}>`;
}

function NumberStepper({ value, range, label, onChange }) {
  const { min, max, step } = range, [text, setText] = useState(null);
  const set = (n) => { setText(null); if (Number.isFinite(n)) onChange(Math.min(max, Math.max(min, Math.round(n)))); };
  return html`<div className="stepper">
    <button className="icon-btn" aria-label=${"Giảm " + label} disabled=${value <= min} onClick=${() => set(value - step)}>−</button>
    <input className="num" type="text" inputMode="numeric" maxLength="3" aria-label=${cap(label)} value=${text ?? value} onFocus=${(e) => e.target.select()}
      onInput=${(e) => setText(e.target.value.replace(/\D/g, ""))} onBlur=${() => text !== null && set(text ? Number(text) : value)} onKeyDown=${(e) => e.key === "Enter" && e.target.blur()} />
    <button className="icon-btn" aria-label=${"Tăng " + label} disabled=${value >= max} onClick=${() => set(value + step)}>+</button>
  </div>`;
}
function PerDay({ d, cat, progress, perDay, setPerDay, setReviewMax, state }) {
  const n = perDay[d] ?? L.PER_DAY.usual, list = cat.bands[d], b = list.find((x) => x.band === state.settings.bands[d]) || list[0];
  const left = b.ids.filter((id) => !progress[id] || progress[id].s === 0).length, rm = (state.settings.reviewMax || {})[d] || 0;
  return html`<div className="tint c-slate perday"><b>${PATHS[d]}</b>
    <${NumberStepper} value=${n} range=${L.PER_DAY} label=${"số " + unit(d) + " mới mỗi ngày"} onChange=${(x) => setPerDay(d, x)} />
    <p className="small center">${n ? html`<span className="num">≈ ${L.minutesPerDay(n)} phút</span> mỗi ngày · <span className="num">≈ ${nf(Math.ceil(left / n))} ngày</span> để gặp hết ${levelName(d, b.band).toLowerCase()}` : "Không học " + unit(d) + " mới, chỉ ôn và luyện"}</p>
    <label className="pickline"><span className="small">Ôn tối đa mỗi ngày</span>
      <select className="field" value=${rm} onChange=${(e) => setReviewMax(d, Number(e.target.value))} aria-label=${"Số " + unit(d) + " ôn tối đa mỗi ngày"}>
        <option value="0">Tự động (${nf(L.reviewCapOf(n, 0))})</option>${L.REVIEW_MAX.choices.map((x) => html`<option key=${x} value=${x}>${x}</option>`)}
      </select></label></div>`;
}
function Settings(p) {
  const { setSettings, setSize, theme, setTheme } = p;
  return html`<div className="screen">
    <h1>Cài đặt</h1>
    <${SaveNotice} saveOk=${p.saveOk} />
    <${BandManager} ...${p} />
    <section className="card stack">
      <h2 className="center">Số mục mới mỗi ngày</h2><p className="muted small center">Từ vựng, cụm từ và Giao tiếp đặt riêng, tính cho từng band, cấp. Ôn tối đa: tự động là 10 lần số mục mới (ít nhất 50); quá mức thì phần còn lại để hôm sau và tạm dừng mục mới.</p>
      <div className="perdays">${Object.keys(PATHS).map((d) => html`<${PerDay} key=${d} d=${d} ...${p} />`)}</div>
    </section>
    <section className="card stack">
      <h2 className="center">Số câu mỗi set</h2>
      <${NumberStepper} value=${setSize} range=${L.SET_SIZE} label="số câu mỗi set" onChange=${(n) => setSettings({ setSize: n })} />
      <p className="muted small center">Từ ${L.SET_SIZE.min} đến ${L.SET_SIZE.max} câu. Tính cả thẻ giới thiệu, chưa kể câu hỏi lại. Set cuối ngày có thể dài hơn một chút để học nốt.</p></section>
    <section className="card stack"><h2>Giao diện</h2>
      <${Seg} value=${theme} onChange=${setTheme} options=${[["system", "Theo máy", "monitor"], ["light", "Sáng", "sun"], ["dark", "Tối", "moon"]]} label="Giao diện" /></section>
    <${AccountCard} account=${p.account} onSignOut=${p.onSignOut} onDeleted=${p.onDeleted} onReset=${p.onReset} setToast=${p.setToast} />
  </div>`;
}

// ---------- Buổi học ----------
function Session({ cat, initial, getProgress, setItem, chooseLevel, logDay, setToast, tail, onExit, onFinish }) {
  const run = useRef({ pos: 0, shown: 0, last: {}, lastKind: {}, moves: [], right: 0, total: 0, ids: new Set(), tails: 0, fills: 0, pairs: new Set(), prev: null, prevKind: null, lastEx: {} });
  // Biến một task thành câu hỏi cụ thể; bỏ task không còn hợp Stage hiện tại.
  const styleOf = (t) => { const s = (getProgress()[t.id] || {}).s; return t.type === "intro" ? "thẻ" : s === 2 || !s || s === 1 ? "chọn" : "gõ"; };
  const pickNext = (tasks) => {
    const opts = listenOpts(), R = run.current, how = { rnd: Math.random, prev: R.prev, pairs: R.pairs, styleOf };
    // Bài điền câu / chọn khung: chọn câu ví dụ, tránh câu vừa hỏi chính mục này.
    const withEx = (q) => { const ex = L.pickExample(q.it, q.kind, Math.random, R.lastEx[q.id]); if (ex) R.lastEx[q.id] = ex.i; return ex ? { ...q, ex } : q; };
    let list = tasks;
    while (list.length) {
      const i = L.nextTaskIndex(list, R.pos, R.last, how);
      const t = list[i];
      const it = cat.byId[t.id], pr = getProgress()[t.id] || { s: 0, p: 0 };
      const asks = t.type === "free" || (t.type === "practice" ? L.asksPractice(pr, today()) : t.type === "review" && pr.s === 4);
      if (asks && R.fills < L.FILLS) {
        const ids = L.fillerPool([...R.ids], getProgress()), f = L.fillerId(t, ids, R.pos, R.last, Math.random);
        if (f) { R.fills++; return { q: withEx({ id: f, type: "free", fill: true, it: cat.byId[f], kind: L.pickKind(cat.byId[f], L.waiting(getProgress()[f], today()) ? { s: 2, p: 0 } : { ...getProgress()[f], s: Math.min(4, getProgress()[f].s) }, opts, Math.random, R.lastKind[f], R.prevKind), stage: getProgress()[f].s }), list }; }
      }
      list = list.filter((_, k) => k !== i);
      if (t.type === "intro") { if (pr.s <= 1) return { q: { ...t, it, kind: "intro", stage: 1 }, list }; continue; }
      if (t.type === "free") return { q: withEx({ ...t, it, kind: L.pickFreeKind(it, opts, Math.random, R.prevKind), stage: pr.s }), list };
      if (t.type === "practice") { if (!L.asksPractice(pr, today())) continue; }
      else if (pr.s !== 4) continue;
      const kind = L.pickKind(it, pr, opts, Math.random, R.lastKind[t.id], R.prevKind);
      R.lastKind[t.id] = kind;
      return { q: withEx({ ...t, it, kind, stage: pr.s }), list };
    }
    return { q: null, list };
  };
  const [cur, setCur] = useState(() => pickNext(initial));
  const [feedback, setFeedback] = useState(null);
  const [confirmExit, setConfirmExit] = useState(false);
  const [know, setKnow] = useState(false); // đang hỏi "Tôi đã biết"
  const [shown, setShown] = useState(false); // thẻ giới thiệu: đã mở nghĩa và ví dụ
  const R = run.current, q = cur.q;

  const go = (list) => {
    R.last[q.id] = R.pos; R.pos++;
    if (R.prev) R.pairs.add(R.prev.id + ">" + q.id);
    R.prev = { id: q.id, type: q.type }; R.prevKind = q.kind;
    const free = initial.every((t) => t.type === "free");
    let n = pickNext(list);
    if (!n.q && !free && R.tails < L.TAILS) { R.tails++; n = pickNext(tail()); }
    setFeedback(null); setKnow(false); setShown(false);
    if (!n.q) onFinish({ right: R.right, total: R.total, moves: R.moves, words: R.ids.size, free });
    else setCur(n);
  };
  // Enter / Space: thẻ giới thiệu thì mở nghĩa trước, rồi qua thẻ tiếp theo. Nút đang chọn bằng Tab thì vẫn bấm nút đó.
  const onKey = useRef(null);
  useEffect(() => { const k = (e) => onKey.current && onKey.current(e); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, []);
  useEffect(() => { if (!q) onFinish({ right: 0, total: 0, moves: [], words: 0 }); }, []);
  if (!q) return null;
  R.ids.add(q.id);

  const isNew = () => { const p = getProgress()[q.id]; return !p || p.s === 0; };
  const startNew = () => { setItem(q.id, L.finishIntro, { n: isNew() ? 1 : 0 }); R.moves.push({ text: q.it.text, to: "Stage 2" }); go(cur.list); };
  // Chọn "đã biết, ôn ở Stage 4": mục đang ôn thì tính là đúng, hoặc giữ lịch nếu vừa trả lời hay luyện thêm.
  const knowNext = () => {
    const pr = getProgress()[q.id];
    if (q.stage !== 4) return L.knownToday(today());
    return feedback || q.retry || q.type === "free" ? pr : L.applyAnswer(pr, true, today(), { it: q.it, kind: q.kind, opts: listenOpts() });
  };
  // Mục mới chọn "coi như đã xong" không tính vào số mục mới hôm nay (không cần học), để hôm nay vẫn đủ mục thật sự mới;
  // chọn ôn ở Stage 4 thì vẫn tính vì còn lịch ôn.
  const pickLevel = (n, name) => {
    chooseLevel(q.id, n, name, { n: isNew() && n !== L.LEARNED ? 1 : 0, a: feedback ? 0 : 1 }, n === 4 ? knowNext() : null);
    if (n !== q.stage) R.moves.push({ text: q.it.text, to: STAGE_NAMES[n] });
    const rest = cur.list.filter((t) => t.id !== q.id);
    // Vừa vào Stage 4: ôn luôn trong set này, sau vài câu.
    go(n === 4 && q.stage !== 4 ? [{ id: q.id, type: "review", notBefore: R.pos + 1 + L.MIN_GAP }, ...rest] : rest);
  };
  const skipListen = () => {
    listenOff = true; R.shown++;
    const { it, kind, stage, ...task } = q;
    setToast("Đã bỏ các câu nghe tới khi tải lại trang");
    setCur(pickNext([task, ...cur.list]));
  };
  const answer = (ok) => {
    R.total++; if (ok) R.right++;
    if (!SPEAK_FIRST.includes(q.kind)) speak(q.it.text); // trả lời xong thì đọc từ, trừ câu đã đọc lúc hiện ra
    const pr = getProgress()[q.id];
    let next = pr, note = "", list = cur.list;
    if (q.type === "free") {
      note = "Luyện thêm, điểm và lịch ôn giữ nguyên.";
      logDay({ a: 1 });
    } else if (q.type === "review" && q.retry) {
      note = "Câu hỏi lại, lịch ôn giữ nguyên.";
    } else {
      next = { ...L.applyAnswer(pr, ok, today(), { it: q.it, kind: q.kind, opts: listenOpts() }), last: new Date().toISOString() };
      if (q.stage === 4) {
        note = next.s === L.LEARNED ? "Đã xong!" : "Ôn lại sau " + next.iv + " ngày.";
        if (next.s === L.LEARNED) R.moves.push({ text: q.it.text, to: STAGE_NAMES[5] });
      } else if (next.s !== pr.s) {
        note = "Đủ điểm, lên " + STAGE_NAMES[next.s] + "!" + (next.s === 4 ? " Ôn lại sau " + next.iv + " ngày." : L.waiting(L.carry(pr, next, today()), today()) ? " Ngày mai học tiếp." : "");
        R.moves.push({ text: q.it.text, to: STAGE_NAMES[next.s] });
      } else note = (ok ? "+1 điểm" : "Chưa được điểm") + " · " + KIND_NAMES[q.kind] + ": " + next.k[q.kind] + "/" + L.KIND_POINTS;
    }
    if (q.type !== "free") setItem(q.id, () => next, { a: 1 });
    if (!ok && !q.fill) { const { it, kind, stage, ...task } = q; list = L.addRetry(list, task, R.pos); note += " Sẽ hỏi lại sau vài câu."; }
    setCur({ q, list });
    setFeedback({ ok, note });
  };
  const total = R.pos + 1 + cur.list.length;
  const pct = Math.round((R.pos + (feedback ? 1 : 0)) / total * 100);
  const qp = { q, it: q.it, cat, locked: !!feedback || confirmExit || know, answered: !!feedback, onKnow: () => setKnow(true), onAnswer: answer, onNoListen: skipListen };
  onKey.current = (e) => {
    if ((e.key !== "Enter" && e.key !== " ") || e.repeat || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || know || confirmExit) return;
    const b = document.activeElement && document.activeElement.closest("button");
    if ((!feedback && q.kind !== "intro") || (b && !b.dataset.next)) return;
    e.preventDefault();
    if (feedback) go(cur.list); else if (!shown) setShown(true); else startNew();
  };
  // Bấm chuột xong thì bỏ chọn nút, để Enter / Space không bấm lại nút đó.
  const unfocus = (e) => { const b = e.detail > 0 && e.target.closest("button"); if (b && b === document.activeElement) b.blur(); };
  let body;
  if (q.kind === "intro") body = html`<${Intro} it=${q.it} cat=${cat} shown=${shown} onShow=${() => setShown(true)} onNext=${startNew} onKnow=${qp.onKnow} />`;
  else if (q.kind === "arrange") body = html`<${Arrange} ...${qp} />`;
  else if (q.kind === "typeMeaning" || q.kind === "typeGap" || q.kind === "typeBlank" || q.kind === "typeForm") body = html`<${TypeQ} ...${qp} />`;
  else body = html`<${MCQ} ...${qp} />`;

  return html`<div className="screen session" onClick=${unfocus}>
    <div className="topbar">
      <button className="icon-btn" aria-label="Thoát buổi học" onClick=${() => setConfirmExit(true)}><${Icon} name="x" /></button>
      <${Dots} value=${pct / 100} color=${STAGE_COLORS[q.stage]} role="progressbar" aria-label="Tiến độ buổi học" aria-valuemin="0" aria-valuemax="100" aria-valuenow=${pct} />
      <span className="counter num">${R.pos + 1}/${total}</span>
    </div>
    <div key=${R.pos + "-" + R.shown} className="stack" style=${{ gap: 18, animation: "enter .25s ease" }}>
      ${body}
    </div>
    ${know && html`<${KnowSheet} stage4=${q.stage === 4} title=${feedback || q.kind === "intro" || q.kind === "w2m" ? q.it.text : L.isWord(q.it) ? "Từ này" : q.it.pos === "pattern" ? "Câu này" : "Cụm này"} next=${knowNext()} onPick=${pickLevel} onClose=${() => setKnow(false)} />`}
    ${feedback && !confirmExit && !know && html`<div className=${"sheet " + (feedback.ok ? "ok" : "bad")} role="status">
      <h3><span className="pop"><${Icon} name=${feedback.ok ? "check" : "x"} size=${26} /></span>${feedback.ok ? "Chính xác!" : "Chưa đúng"}</h3>
      <p><b>${q.it.text}</b> <span className="ipa">${q.it.ipa}</span> — ${q.it.vi}</p>
      <p className="small">${L.exampleAt(q.it, q.ex).en}<br /><span className="muted">${L.exampleAt(q.it, q.ex).vi}</span></p>
      ${(q.kind === "form" || q.kind === "typeForm") && html`<p className="small">Đáp án trong câu: <b>${L.formCloze(q.it).answer}</b></p><${Family} it=${q.it} cat=${cat} compact=${true} />`}
      <p className="small" style=${{ fontWeight: 600 }}>${feedback.note}</p>
      <button className="btn" data-next="1" onClick=${() => go(cur.list)} ref=${(el) => el && el.focus()}>Tiếp tục</button>
    </div>`}
    ${confirmExit && html`<div className="sheet neutral" role="dialog" aria-label="Thoát buổi học">
      <h3>Thoát buổi học?</h3>
      <p className="muted">Các câu đã trả lời đã được lưu.</p>
      <button className="btn" onClick=${() => setConfirmExit(false)}>Học tiếp</button>
      <button className="btn btn-secondary" onClick=${onExit}>Thoát</button>
    </div>`}
  </div>`;
}

// Thẻ câu hỏi: màu theo Stage của mục.
function KnowButton({ it, onKnow }) {
  return html`<button type="button" className="knowbtn" aria-label=${"Tôi đã biết " + (L.isWord(it) ? "từ" : it.pos === "pattern" ? "câu" : "cụm") + " này"} onClick=${onKnow}><${Icon} name="check" size=${16} />Tôi đã biết</button>`;
}
function Ask({ q, label, onKnow, children }) {
  return html`<div className="frame ask"><div className=${"tint " + STAGE_COLORS[q.stage]}>
    <div className="cardtop"><div className="row wrap" style=${{ gap: 6 }}><span className="pill">${STAGE_NAMES[q.stage]}${q.type === "review" ? " · ôn" : q.type === "free" ? " · luyện thêm" : ""}</span>${q.retry && html`<span className="pill"><${Icon} name="refresh" size=${14} />Hỏi lại</span>`}</div><${KnowButton} it=${q.it} onKnow=${onKnow} /></div>
    <p className="small">${label}</p>
    ${children}
  </div></div>`;
}
function WordHead({ it }) {
  const size = it.text.length > 14 ? " long" : it.text.length > 8 ? " mid" : "";
  return html`<div className="stack" style=${{ gap: 8 }}>
    <span className=${"headword" + size}>${it.text}</span>
    <div className="row between">
      <div className="row wrap" style=${{ gap: "6px 10px", minWidth: 0 }}>${it.ipa && html`<span className="ipa">${it.ipa}</span>`}<span className="tag">${posLabel(it.pos)}</span></div>
      ${canListen && html`<button className="speak" aria-label=${"Nghe " + it.text} onClick=${() => speak(it.text)}><${Icon} name="speaker" /></button>`}
    </div>
  </div>`;
}
function Intro({ it, cat, shown, onShow, onNext, onKnow }) {
  useEffect(() => { speak(it.text); }, []);
  return html`<div className="stack" style=${{ gap: 18 }}>
    <div className="frame ask">
      <div className="tint c-blue"><div className="cardtop"><span className="pill">Stage 1 · ${L.isWord(it) ? "từ mới" : it.pos === "pattern" ? "mẫu câu mới" : "cụm từ mới"}</span><${KnowButton} it=${it} onKnow=${onKnow} /></div><${WordHead} it=${it} /></div>
      <div className="panels">
      <button className=${"reveal" + (shown ? "" : " hidden")} data-next="1" onClick=${onShow} aria-expanded=${shown}>
        <div className="content stack" aria-hidden=${!shown}>
          <div><p className="eyebrow">Nghĩa</p><p className="meaning">${it.vi}</p>${it.explain && html`<p className="small" style=${{ marginTop: 4 }}>${it.explain}</p>`}</div>
          ${it.usage && html`<div><p className="eyebrow">Cách dùng</p><p className="small">${it.usage}</p></div>`}
          <${TalkNotes} it=${it} cat=${cat} />
          <div><p className="eyebrow">Ví dụ</p><p className="example-en">${it.en}</p><p className="muted small">${it.exVi}</p></div>
          <${Family} it=${it} cat=${cat} />
        </div>
        ${!shown && html`<span className="cover"><span className="row" style=${{ gap: 6 }}><${Icon} name="eye" size=${18} /> Chạm để xem nghĩa và ví dụ</span></span>`}
      </button>
      </div>
    </div>
    <button className="btn" onClick=${onNext}>Tiếp tục</button>
  </div>`;
}
// Giao tiếp: câu người kia nói, sắc thái và cách nói khác, Anh-Anh / Anh-Mỹ khác nhau.
function TalkNotes({ it, cat }) {
  const uk = it.uk || (cat.us && it.spell) || "", us = !cat.us && it.spell;
  if (!it.cue && !it.register && !it.others && !uk && !us) return null;
  return html`<${React.Fragment}>
    ${it.cue && html`<div><p className="eyebrow">Dùng để đáp lại</p><p className="small">"${it.cue.en}" <span className="muted">${it.cue.vi}</span></p></div>`}
    ${(it.register || it.others) && html`<div><p className="eyebrow">Sắc thái</p><p className="small">${it.register && html`<span className=${"chip " + (REGISTER_COLORS[it.register] || "c-slate")}>${cap(it.register)}</span> `}${it.others}</p></div>`}
    ${uk && html`<p className="small"><span className="eyebrow">Anh-Anh:</span> ${uk}</p>`}
    ${us && html`<p className="small"><span className="eyebrow">Anh-Mỹ viết:</span> ${us}</p>`}
  </${React.Fragment}>`;
}
// Họ từ của mục: gốc và cách ghép, các từ trong họ (từ đang học tô màu, từ cơ bản không có trong kho chỉ để xem), họ khác cùng gốc.
function Family({ it, cat, compact }) {
  const f = it.fam;
  if (!f) return null;
  const kin = f.root ? cat.families.filter((g) => g !== f && g.root === f.root).map((g) => g.members[0].text) : [];
  return html`<div className="family">
    <p className="eyebrow">Họ từ${f.root && html` · gốc <b>${f.root}</b> = ${f.rootVi}`}</p>
    ${!compact && f.note && html`<p className="small muted">${f.note}</p>`}
    <${FamilyWords} f=${f} on=${it.id} />
    ${!compact && kin.length > 0 && html`<p className="small muted">Cùng gốc: ${kin.join(", ")}</p>`}
  </div>`;
}
const FamilyWords = ({ f, on }) => html`<div className="famwords">${f.members.map((m) => html`<span key=${m.text} className=${"fam" + (m.id && m.id === on ? " on" : "") + (m.id ? "" : " basic")} title=${m.id ? undefined : "Từ cơ bản, không có trong kho"}>${m.text}<span className="tiny">${POS_SHORT[m.pos] || posLabel(m.pos)}</span></span>`)}</div>`;
// Dạng đúng của từ: câu ví dụ có chỗ trống, gợi ý từ đầu họ viết hoa.
function FormBlank({ it }) {
  const cz = L.formCloze(it);
  return html`<div><p className="sentence">${cz.before}<span className="blank"> </span>${cz.after} <b className="formhint">(${cz.hint.toUpperCase()})</b></p><p className="muted small" style=${{ marginTop: 6 }}>${it.exVi}</p></div>`;
}
// Câu cho nghĩa: nghĩa, giải thích nghĩa (nếu có) và từ loại.
function Meaning({ it }) {
  return html`<div><p className="prompt-vi">${it.vi}</p>${it.explain && html`<p className="small" style=${{ marginTop: 6 }}>${it.explain}</p>`}<span className="tag" style=${{ marginTop: 10 }}>${posLabel(it.pos)}</span></div>`;
}
const EX0 = { i: 0 }; // phòng câu hỏi thiếu câu ví dụ đã chọn
// ex: câu ví dụ đã chọn cho câu hỏi; hideVi: không hiện bản dịch (khung, hoặc chỉ còn câu ở thẻ giới thiệu).
const ExVi = ({ it, ex }) => !ex.hideVi && html`<p className="muted small" style=${{ marginTop: 6 }}>${L.exampleAt(it, ex).vi}</p>`;
function Blank({ it, ex }) {
  const cz = L.cloze(it, ex.i);
  // Cụm từ: bản dịch câu hay diễn đạt lại, gợi ý thêm nghĩa của cụm để biết đang hỏi cụm nào.
  return html`<div><p className="sentence">${cz.before}<span className="blank"> </span>${cz.mid && html`${cz.mid}<span className="blank"> </span>`}${cz.after}</p><${ExVi} it=${it} ex=${ex} />
    ${!L.isWord(it) && html`<p className="small" style=${{ marginTop: 6 }}>Gợi ý: cụm có nghĩa “${it.vi}”</p>`}</div>`;
}
function FrameBlank({ it, ex }) {
  return html`<div><p className="sentence">${L.frameCloze(it, ex.i).map((x, i) => (x.gap ? html`<span key=${i} className="blank"> </span>` : x.text))}</p><${ExVi} it=${it} ex=${ex} /><p className="small" style=${{ marginTop: 6 }}>Gợi ý: khung có nghĩa “${it.vi}”</p></div>`;
}
function MCQ({ q, it, cat, locked, answered, onKnow, onAnswer, onNoListen }) {
  const [picked, setPicked] = useState(null);
  const gap = useMemo(() => (q.kind === "dialog" ? L.dialogGap(it, Math.random) : null), []);
  const options = useMemo(() => L.shuffle(q.kind === "form"
    ? [it, ...L.shuffle(L.formOptions(it), Math.random).slice(0, 3).map((m) => ({ id: m.id || "basic:" + m.text, text: m.text }))]
    : q.kind === "dialog" ? [{ id: it.id, text: gap.line.en }, ...L.dialogOptions(gap, cat.talk.lines, Math.random).map((t, i) => ({ id: "line:" + i, text: t }))]
    : q.kind === "reply" ? [it, ...L.replyOptions(it, cat.items, Math.random)]
    : [it, ...L.distractors(it, cat.items, Math.random)], Math.random), []);
  const showVi = q.kind === "w2m";
  useEffect(() => { if (q.kind === "listen" || q.kind === "w2m") speak(it.text); else if (q.kind === "reply") speak(it.cue.en); }, []);
  const pick = (o) => { if (locked) return; setPicked(o.id); onAnswer(o.id === it.id); };
  useEffect(() => {
    const key = (e) => { const o = options[Number(e.key) - 1]; if (o && !locked && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); pick(o); } };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  let prompt;
  // Câu cho từ: thêm câu ví dụ tiếng Anh (không bản dịch, để không lộ nghĩa).
  if (q.kind === "w2m") prompt = html`<div className="stack" style=${{ gap: 12 }}><${WordHead} it=${it} />${L.isWord(it) && it.en && html`<p className="small">${it.en}</p>`}</div>`;
  else if (q.kind === "reply") prompt = html`<div className="row" style=${{ gap: 12, alignItems: "flex-start" }}>${canListen && html`<button className="speak" aria-label="Nghe lại" onClick=${() => speak(it.cue.en)}><${Icon} name="speaker" /></button>`}
    <div><p className="sentence">"${it.cue.en}"</p><p className="muted small">${it.cue.vi}</p></div></div>`;
  else if (q.kind === "dialog") prompt = html`<${DialogGap} gap=${gap} />`;
  else if (q.kind === "m2w") prompt = html`<${Meaning} it=${it} />`;
  else if (q.kind === "listen") prompt = html`<button className="speak big" aria-label="Nghe lại" onClick=${() => speak(it.text)}><${Icon} name="speaker" size=${40} /></button>`;
  else if (q.kind === "frame") prompt = html`<${FrameBlank} it=${it} ex=${q.ex || EX0} />`;
  else if (q.kind === "form") prompt = html`<${FormBlank} it=${it} />`;
  else prompt = html`<${Blank} it=${it} ex=${q.ex || EX0} />`;
  return html`<div className="stack" style=${{ gap: 18 }}>
    <${Ask} q=${q} onKnow=${onKnow} label=${{ reply: "Người kia nói. Chọn câu đáp phù hợp nhất", dialog: "Chọn câu còn thiếu trong hội thoại", w2m: "Chọn nghĩa đúng", m2w: L.isWord(it) ? "Chọn từ đúng" : it.pos === "pattern" ? "Chọn câu đúng" : "Chọn cụm đúng", listen: "Nghe và chọn", blank: "Điền vào chỗ trống", frame: "Chọn khung cho câu", form: "Chọn dạng đúng của từ" }[q.kind]}>${prompt}</${Ask}>
    <div className="options">
      ${options.map((o, i) => {
        const right = o.id === it.id, cls = answered ? (right ? " ok" : o.id === picked ? " bad" : "") : "";
        return html`<button key=${o.id} className=${"opt" + cls} disabled=${locked} onClick=${() => pick(o)}>
          <span className="key">${i + 1}</span><span>${showVi ? o.vi : o.text}</span>
          ${answered && (right || o.id === picked) && html`<span className="mark">${right ? "Đúng" : "Bạn chọn"}<${Icon} name=${right ? "check" : "x"} size=${20} /></span>`}
        </button>`;
      })}
    </div>
    ${q.kind === "listen" && !locked && html`<button className="link" onClick=${onNoListen}>Không nghe được</button>`}
  </div>`;
}
// Đoạn hội thoại có một lượt để trống
function DialogGap({ gap }) {
  return html`<div className="stack" style=${{ gap: 8 }}><p className="eyebrow">${gap.title}</p>
    <div className="dialog compact">${gap.lines.map((l, i) => html`<div key=${i} className=${"dline" + (i % 2 ? " right" : "")}><span className="who small">${l.who}</span>
      <div className="bubble">${l.gap ? html`<span className="blank"> </span>` : html`<p>${l.en}</p>`}</div></div>`)}</div></div>`;
}
function Arrange({ q, it, locked, onKnow, onAnswer }) {
  const { units, pattern } = useMemo(() => L.arrangeUnits(it), []);
  const tiles = useMemo(() => { let s = units; for (let i = 0; i < 20 && s.join() === units.join(); i++) s = L.shuffle(units, Math.random); return s; }, []);
  const [picked, setPicked] = useState([]);
  let n = -1; // ô thứ mấy trong các ô phải xếp
  return html`<div className="stack" style=${{ gap: 18 }}>
    <${Ask} q=${q} onKnow=${onKnow} label=${L.isFrame(it) ? "Xếp từ thành khung" : "Xếp từ thành cụm"}><${Meaning} it=${it} /></${Ask}>
    <div className=${"slots " + STAGE_COLORS[q.stage] + (L.isFrame(it) ? " framed" : "")} aria-label="Câu trả lời">
      ${pattern.map((x, k) => { if (x) return html`<span key=${k} className="slot fixed">…</span>`; n++; const i = n, has = picked[i] !== undefined; return html`<button key=${k} className=${"slot word" + (has ? " filled" : "")} disabled=${locked || !has}
        aria-label=${has ? "Bỏ " + tiles[picked[i]] : "Ô trống"} onClick=${() => setPicked((p) => p.filter((_, j) => j !== i))}>${has ? tiles[picked[i]] : ""}</button>`; })}
    </div>
    <div className="tiles">
      ${tiles.map((ch, i) => html`<button key=${i} className="tile word" disabled=${locked || picked.includes(i)} onClick=${() => setPicked((p) => [...p, i])}>${ch}</button>`)}
    </div>
    <button className="btn" disabled=${picked.length !== tiles.length || locked} onClick=${() => onAnswer(picked.map((i) => tiles[i]).join(" ") === units.join(" "))}>Kiểm tra</button>
    <button className="link" disabled=${locked} onClick=${() => setPicked([])}>Xoá hết</button>
  </div>`;
}
function TypeQ({ q, it, cat, locked, onKnow, onAnswer }) {
  const [val, setVal] = useState("");
  const [other, setOther] = useState("");
  const [typo, setTypo] = useState(0); // 1: đang báo gần đúng; 2: đã cho gõ lại một lần
  const [bare, setBare] = useState(0); // dạng đúng của từ, gõ từ chưa chia: 1 đang báo; 2 đã cho gõ lại một lần
  const [cls, setCls] = useState("");
  const gap = useMemo(() => (q.kind === "typeGap" ? L.pickGap(it, Math.random) : null), []);
  const cz = q.kind === "typeBlank" ? L.cloze(it, (q.ex || EX0).i) : null, fz = q.kind === "typeForm" ? L.formCloze(it) : null;
  const target = gap ? gap.answer : cz ? L.blankAnswer(cz) : fz ? fz.answer : it.text, words = L.normalizeAnswer(target).split(" ").length;
  const check = (e) => {
    e.preventDefault();
    if (!val.trim() || locked) return;
    // Gõ đúng một từ khác cùng nghĩa: báo để gõ lại, không chấm.
    const full = gap ? gap.before + val + gap.after : val, ok = gap ? L.isCorrectGap(it, val, gap) : cz ? L.isCorrectBlank(it, val, cz) : fz ? L.isCorrectForm(val, fz) : L.isCorrectTyped(it, val);
    const same = !ok && !fz && L.sameMeaning(it, full, cat.items);
    if (same) { setOther(same.text); setVal(""); return; }
    // Sai một chữ: cho gõ lại một lần, không trừ điểm.
    if (!ok && fz && !bare && L.isBareForm(it, val, fz)) { setBare(1); return; }
    if (!ok && !typo && L.nearMiss(val, gap ? [gap.answer] : cz ? [L.blankAnswer(cz), it.text] : fz ? [fz.answer] : [it.text], cat.items)) { setTypo(1); return; }
    setCls(ok ? "ok" : "bad"); onAnswer(ok);
  };
  return html`<form className="stack" style=${{ gap: 18 }} onSubmit=${check}>
    <${Ask} q=${q} onKnow=${onKnow} label=${gap ? "Gõ từ còn thiếu" : cz ? "Gõ cụm vào chỗ trống" : fz ? "Gõ dạng đúng của từ trong ngoặc" : L.isWord(it) ? "Gõ tiếng Anh" : L.isFrame(it) ? "Gõ cả khung, bỏ qua chỗ …" : "Gõ cả cụm"}>${gap ? html`<${Meaning} it=${it} /><p className="sentence gapline">${gap.before}<span className="blank"> </span>${gap.after}</p>` : cz ? html`<${Blank} it=${it} ex=${q.ex || EX0} />` : fz ? html`<${FormBlank} it=${it} />` : html`<${Meaning} it=${it} />`}</${Ask}>
    <input className=${"field answer " + cls} value=${val} onInput=${(e) => { setVal(e.target.value); if (typo === 1) setTypo(2); if (bare === 1) setBare(2); }} readOnly=${locked} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck="false" aria-label="Câu trả lời" placeholder="Gõ ở đây…" autoFocus />
    <p className="hint">${words > 1 && !fz ? html`Gợi ý: <span className="mask">${L.maskHint(target)}</span> · ${words} từ` : html`${(gap && gap.particle) || fz ? "" : "Bắt đầu bằng \"" + target[0] + "\" · "}${words > 1 ? words + " từ" : L.normalizeAnswer(target).length + " chữ cái"}`}</p>
    ${typo === 1 && !locked && html`<p className="notice info" role="status">Gần đúng rồi, có vẻ sai một chữ. Kiểm tra chính tả rồi gõ lại nhé, không bị trừ điểm.</p>`}
    ${bare === 1 && !locked && html`<p className="notice info" role="status">Đúng từ rồi, nhưng chưa chia cho hợp với câu (số nhiều, ngôi, thì…). Sửa lại nhé, không bị trừ điểm.</p>`}
    ${other && !locked && html`<p className="notice info" role="status">"${other}" đúng nghĩa, nhưng đang hỏi ${L.isWord(it) ? "từ" : "cụm"} khác. Gõ lại nhé, không bị trừ điểm.</p>`}
    <button className="btn" type="submit" disabled=${!val.trim() || locked}>Kiểm tra</button>
  </form>`;
}

function Result({ result, streak, tstates, pk, band, plan, startSession, setTab }) {
  const acc = result.total ? Math.round(result.right / result.total * 100) : null;
  const stars = acc === null || acc >= 90 ? 3 : acc >= 70 ? 2 : 1;
  const cur = tstates.find((t) => t.status === "current");
  return html`<div className="screen">
    <div className="stars c-peach" role="img" aria-label=${stars + " trên 3 sao"}>${[0, 1, 2].map((i) => html`<span key=${i} className=${i < stars ? "" : "off"}><${Icon} name="star" size=${i === 1 ? 64 : 48} fill="currentColor" /></span>`)}</div>
    <div className="center"><h1>${result.free ? "Xong lượt luyện!" : "Xong set!"}</h1></div>
    <div className="today">
      ${[["c-mint", "Chính xác", acc === null ? "–" : acc + "%"], ["c-violet", "Mục đã học", result.words], ["c-peach", "Chuỗi ngày", streak.current]].map(([c, t, n]) => html`
        <div key=${t} className="frame"><div className=${"tint " + c}><span className="pill">${t}</span><span className="big num">${n}</span></div></div>`)}
    </div>
    ${!result.free && html`<section className="card">
      <h2 style=${{ marginBottom: 6 }}>Chuyển Stage</h2>
      ${result.moves.length === 0 ? html`<p className="muted">Chưa mục nào chuyển Stage trong buổi này.</p>`
        : result.moves.map((m, i) => html`<div key=${i} className="move"><span style=${{ color: "var(--mint-st)", display: "inline-grid" }}><${Icon} name="arrowUp" /></span><b className="grow">${m.text}</b><span className=${"chip " + stageColorOf(m.to)}>${m.to}</span></div>`)}
    </section>`}
    ${cur && !result.free && html`<section className="frame"><div className="tint c-violet"><div><p className="small">${pk === "talk" ? "Tình huống" : "Chủ đề"} đang học</p><h3>${topicLabel(cur.name)}</h3></div><${Dots} value=${cur.seen / cur.total} /><p className="small num">${cur.seen} / ${cur.total} ${unit(pk)} đã gặp</p></div></section>`}
    ${plan.any && html`<p className="center muted num">${pathLabel(pk, band)}: còn khoảng ${nf(plan.questions)} câu, ${nf(plan.sets)} set</p><button className="btn" onClick=${startSession}>Học set tiếp</button>`}
    <button className="btn btn-secondary" onClick=${() => setTab("home", true)}>Về trang chủ</button>
  </div>`;
}

// ---------- Tài khoản ----------
const deviceId = (() => {
  let d = store.getPref("va-device", null);
  if (!d) { d = "d-" + Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join(""); store.setPref("va-device", d); }
  return d;
})();
function Root({ cats }) {
  const [view, setView] = useState({ name: "start" });
  const ref = useRef(null); // tài khoản đang mở
  const show = (name, extra) => setView({ name, ...extra });
  const leave = () => { if (ref.current) ref.current.close(); ref.current = null; };
  const toLogin = (note, username) => { leave(); history.replaceState(null, "", location.pathname); show("login", { note, username }); };

  const enter = async (user) => {
    leave(); store.setPref("va-user", user);
    const acc = (ref.current = openAccount({ user, device: deviceId, storage: localStorageSafe, call }));
    acc.onStatus((s) => { if (s.kind === "signed_out" && ref.current === acc) toLogin("Phiên đăng nhập đã hết hạn. Đăng nhập lại để tiếp tục, tiến độ trên máy vẫn còn.", user.username); });
    const old = !store.getPref("va-legacy-done", false) && !store.getPref("va-legacy-skip:" + user.id, false) ? store.legacyState() : null;
    if (!acc.known() || old) {
      // Máy mới: phải tải tiến độ về trước, để không ghi đè cài đặt trên tài khoản.
      show("loading"); const ok = await acc.sync();
      if (ref.current !== acc) return;
      if (!ok && !acc.known()) return show("retry", { user });
      if (ok && old) return show("import", { acc, old });
    } else acc.sync();
    show("app", { acc });
  };
  useEffect(() => {
    const user = store.getPref("va-user", null);
    if (user && user.id) enter(user);
    else call("GET", "me").then((r) => (r.status === 200 ? enter(r.body.user) : show("login", r.status === 401 ? {} : { note: "Máy chủ đang bận. Thử lại sau ít phút." })), () => show("login", { note: "Không kết nối được. Cần có mạng để đăng nhập." }));
    const acc = () => ref.current, idle = () => acc() && Date.now() - acc().status().at > 30000;
    const on = { online: () => acc() && acc().sync(), focus: () => idle() && acc().sync(), storage: (e) => { if (e.key === "va-user") location.reload(); else if (acc()) acc().storageEvent(e); } };
    const vis = () => { if (!acc()) return; if (document.visibilityState === "hidden") { if (acc().pending()) acc().sync(); } else on.focus(); };
    for (const k in on) window.addEventListener(k, on[k]);
    document.addEventListener("visibilitychange", vis);
    return () => { for (const k in on) window.removeEventListener(k, on[k]); document.removeEventListener("visibilitychange", vis); };
  }, []);

  const forget = () => { const id = ref.current && ref.current.user.id; leave(); if (id) dropAccount(localStorageSafe, id); store.dropPref("va-user"); };
  if (view.name === "app") return html`<${App} key=${view.acc.user.id} cats=${cats} account=${view.acc}
    onSignOut=${async () => { await call("POST", "signout"); forget(); toLogin(); }} onDeleted=${() => { forget(); toLogin("Đã xoá tài khoản."); }} />`;
  if (view.name === "import") return html`<${ImportPrompt} old=${view.old} username=${view.acc.user.username}
    onImport=${() => { view.acc.importState(view.old); store.setPref("va-legacy-done", true); view.acc.sync(); show("app", { acc: view.acc }); }}
    onSkip=${() => { store.setPref("va-legacy-skip:" + view.acc.user.id, true); show("app", { acc: view.acc }); }} />`;
  if (view.name === "login") return html`<${Login} key=${view.note || ""} note=${view.note} username=${view.username} onUser=${enter} />`;
  if (view.name === "retry") return html`<${Message} title="Chưa tải được tiến độ" text="Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại." action="Thử lại" onAction=${() => enter(view.user)} second="Đăng nhập tài khoản khác" onSecond=${() => { forget(); toLogin(); }} />`;
  return html`<p className="loading">${view.name === "loading" ? "Đang tải tiến độ…" : "Đang mở…"}</p>`;
}
// Trình duyệt chặn lưu: vẫn học được, tiến độ gửi thẳng lên tài khoản.
const localStorageSafe = { getItem: (k) => localStorage.getItem(k), setItem: (k, v) => localStorage.setItem(k, v), removeItem: (k) => localStorage.removeItem(k) };

// ---------- Khởi động ----------
const root = ReactDOM.createRoot(document.getElementById("root"));
async function boot() {
  const get = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(u + " " + r.status); return r.json(); };
  try {
    const [w, p, f, t, sits, spell] = await Promise.all(["vocab", "phrases", "families", "talk", "talk-situations", "us-spelling"].map((n) => get("data/" + n + ".json")));
    const items = L.normalizeItems(w, p, t);
    const fams = L.attachFamilies(items, f), all = L.groupFamilies(items), talk = L.buildTalk(all, t, sits);
    SIT_NAMES = Object.fromEntries(sits.map((s) => [s.id, s.name]));
    // Hai cách hiện cùng một kho: IELTS (Anh-Anh) và Giao tiếp (Anh-Mỹ). Tiến độ theo id nên dùng chung.
    const cats = { ielts: makeCatalog(all.map((x) => L.viewItem(x, spell, false)), fams, talk, false), talk: makeCatalog(all.map((x) => L.viewItem(x, spell, true)), fams, talk, true) };
    root.render(html`<${Root} cats=${cats} />`);
  } catch (e) {
    console.error(e);
    root.render(html`<div className="loading"><p>Không tải được dữ liệu. Kiểm tra mạng rồi thử lại.</p><br /><button className="btn" onClick=${boot}>Thử lại</button></div>`);
  }
}
boot();
