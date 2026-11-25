import * as L from "./logic.js";
import * as store from "./store.js";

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
  return html`<svg width=${size} height=${size} viewBox="0 0 24 24" fill=${fill} stroke="currentColor" strokeWidth="2.2"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden=${label ? undefined : "true"} role=${label ? "img" : undefined} aria-label=${label}>
    ${ICONS[name].map(([tag, attrs], i) => React.createElement(tag, { key: i, ...attrs }))}
  </svg>`;
}


// ---------- Tiện ích ----------
const canListen = "speechSynthesis" in window;
function speak(text) {
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/\.\.\./g, ", "));
    u.lang = "en-GB"; u.rate = 0.9;
    window.speechSynthesis.speak(u);
  } catch (e) {}
}
const today = () => L.dayKey(new Date());
const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1);
const bandLabel = (b) => b.replace("-", "–");
const STAGE_NAMES = { 1: "Stage 1", 2: "Stage 2", 3: "Stage 3", 4: "Stage 4", 5: "Đã học xong" };
const DECKS = { words: "Từ vựng", phrases: "Cụm từ" };
const unit = (deck) => (deck === "words" ? "từ" : "cụm");
const nf = (n) => n.toLocaleString("vi");

function makeCatalog(items) {
  const byId = {}, bands = {}, topics = {};
  for (const it of items) byId[it.id] = it;
  for (const deck of Object.keys(DECKS)) {
    bands[deck] = [];
    for (const band of L.BANDS) {
      const list = items.filter((x) => x.deck === deck && x.band === band);
      if (!list.length) continue;
      bands[deck].push({ band, ids: list.map((x) => x.id), total: list.length });
      topics[deck + "|" + band] = L.buildTopics(list);
    }
  }
  return { items, byId, bands, topicsOf: (deck, band) => topics[deck + "|" + band] };
}

// ---------- App ----------
function App({ cat }) {
  const [data, setData] = useState(() => store.load());
  const [tab, setTab] = useState("home");
  const [theme, setTheme] = useState(() => store.getPref("va-theme", "system"));
  const [result, setResult] = useState(null);
  const [tasks, setTasks] = useState(null);
  const [toast, setToast] = useState(null);
  const [day, setDay] = useState(today);
  const { state, ok } = data;

  // Luôn tính từ bản mới nhất rồi lưu ngay.
  const latest = useRef(state);
  const update = (fn) => {
    const next = fn(latest.current);
    latest.current = next;
    setData({ state: next, ok: store.save(next) });
  };
  useEffect(() => store.onOtherTab(() => { const d = store.load(); latest.current = d.state; setData(d); }), []);
  useEffect(() => {
    const root = document.documentElement;
    if (theme === "system") root.removeAttribute("data-theme"); else root.setAttribute("data-theme", theme);
    store.setPref("va-theme", theme);
  }, [theme]);
  useEffect(() => { window.scrollTo(0, 0); }, [tab]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 2600); return () => clearTimeout(t); }, [toast]);
  useEffect(() => {
    const check = () => setDay(today());
    document.addEventListener("visibilitychange", check);
    const t = setInterval(check, 60000);
    return () => { document.removeEventListener("visibilitychange", check); clearInterval(t); };
  }, []);

  const { deck, newPerDay } = state.settings;
  const bands = cat.bands[deck];
  const band = bands.some((b) => b.band === state.settings.band) ? state.settings.band : bands[0].band;
  const topics = cat.topicsOf(deck, band);
  const tstates = useMemo(() => L.topicStates(topics, state.progress), [topics, state.progress]);
  const setSettings = (patch) => update((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
  const setItem = (id, fn, dayPatch) => update((s) => {
    const t = today(), d = s.days[t] || { n: 0, a: 0 };
    return {
      ...s,
      progress: { ...s.progress, [id]: fn(s.progress[id]) },
      days: dayPatch ? { ...s.days, [t]: { n: d.n + (dayPatch.n || 0), a: d.a + (dayPatch.a || 0) } } : s.days,
    };
  });

  const counts = useMemo(() => {
    const c = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const id in state.progress) if (cat.byId[id]) c[state.progress[id].s]++;
    return c;
  }, [state.progress]);
  const due = useMemo(() => L.dueIds(state.progress, day).filter((id) => cat.byId[id]).length, [state.progress, day]);
  const streak = useMemo(() => L.streak(state.days, day), [state.days, day]);
  const plan = { due, fresh: Math.min(L.newLeft(state.days[day], newPerDay), tstates.reduce((a, t) => a + t.total - t.seen, 0)), practice: counts[1] + counts[2] + counts[3] };

  const startSession = () => {
    const list = L.buildSession({ progress: latest.current.progress, topics, today: today(), daily: latest.current.days[today()], newPerDay, has: (id) => !!cat.byId[id] });
    if (!list.length) { setToast("Hôm nay đã xong. Tăng số mục mới mỗi ngày ở Settings nếu muốn học thêm."); return; }
    setTasks(list); setTab("session");
  };

  const props = { cat, state, deck, band, bands, tstates, setSettings, setItem, setTab, theme, setTheme, streak, counts, plan, newPerDay, startSession, setToast, day, saveOk: ok };
  let screen;
  if (tab === "home") screen = html`<${Home} ...${props} />`;
  else if (tab === "learn") screen = html`<${Learn} ...${props} />`;
  else if (tab === "progress") screen = html`<${Progress} ...${props} />`;
  else if (tab === "words") screen = html`<${Words} ...${props} />`;
  else if (tab === "settings") screen = html`<${Settings} ...${props} />`;
  else if (tab === "session") screen = html`<${Session} cat=${cat} initial=${tasks} getProgress=${() => latest.current.progress} setItem=${setItem} setToast=${setToast}
    onExit=${() => setTab("home")} onFinish=${(r) => { setResult(r); setTab("result"); }} />`;
  else screen = html`<${Result} ...${props} result=${result} />`;

  const navTab = tab === "words" ? "progress" : tab;
  return html`<div className="app">
    <main key=${tab}>${screen}</main>
    ${tab !== "session" && tab !== "result" && html`<nav className="tabbar" aria-label="Main">
      ${[["home", "Home"], ["learn", "Learn"], ["progress", "Progress"], ["settings", "Settings"]].map(([k, label]) => html`
        <button key=${k} className=${"tab" + (navTab === k ? " active" : "")} aria-current=${navTab === k ? "page" : undefined} onClick=${() => setTab(k)}>
          <span className="tab-ic"><${Icon} name=${k} /></span>${label}
        </button>`)}
    </nav>`}
    ${toast && html`<div className="toast" role="status">${toast}</div>`}
  </div>`;
}

function SaveNotice({ saveOk }) {
  return saveOk ? null : html`<p className="notice" role="alert">Trình duyệt không cho lưu tiến độ (chế độ riêng tư hoặc hết bộ nhớ). Kết quả học sẽ mất khi đóng trang.</p>`;
}
function DeckPicker({ deck, setSettings }) {
  return html`<div className="seg two" role="radiogroup" aria-label="Loại nội dung">
    ${Object.entries(DECKS).map(([k, label]) => html`<button key=${k} role="radio" aria-checked=${deck === k} className=${deck === k ? "on" : ""} onClick=${() => setSettings({ deck: k })}>${label}</button>`)}
  </div>`;
}
function BandPicker({ deck, band, bands, setSettings }) {
  return html`<div className="bandpick" role="radiogroup" aria-label="Band">
    ${bands.map((b) => html`<button key=${b.band} role="radio" aria-checked=${band === b.band} className=${band === b.band ? "on" : ""} onClick=${() => setSettings({ band: b.band })}>
      <b>${bandLabel(b.band)}</b><span>${nf(b.total)} ${unit(deck)}</span></button>`)}
  </div>`;
}
function Stars({ n }) {
  return html`<span className="tstars" role="img" aria-label=${n + " trên 3 sao"}>${[0, 1, 2].map((i) => html`<span key=${i} className=${i < n ? "" : "off"}><${Icon} name="star" size=${16} fill="currentColor" /></span>`)}</span>`;
}
function TopicPath({ deck, tstates }) {
  const u = unit(deck);
  return html`<ol className="path">
    ${tstates.map((t, i) => html`<li key=${t.name} className=${"topic " + t.status}>
      <span className="tnode">${t.status === "done" ? html`<${Icon} name="check" size=${18} />` : t.status === "locked" ? html`<${Icon} name="lock" size=${16} />` : i + 1}</span>
      <div className="tbody">
        <b>${cap(t.name)}</b>
        <span className="small" style=${{ color: "var(--muted)", fontWeight: 600 }}>${t.status === "current" ? t.seen + " / " + t.total + " " + u + " đã gặp" : t.status === "locked" ? t.total + " " + u + " · mở khi xong chủ đề trước" : t.total + " " + u}</span>
        ${t.status === "current" && html`<div className="track"><i style=${{ width: (t.seen / t.total * 100) + "%" }}></i></div>`}
      </div>
      ${t.status !== "locked" && html`<${Stars} n=${t.stars} />`}
    </li>`)}
  </ol>`;
}
function ThemeButton({ theme, setTheme }) {
  const next = theme === "system" ? "light" : theme === "light" ? "dark" : "system";
  const icon = theme === "dark" ? "moon" : theme === "light" ? "sun" : "monitor";
  return html`<button className="icon-btn" onClick=${() => setTheme(next)} aria-label=${"Theme: " + theme + ". Switch to " + next}><${Icon} name=${icon} /></button>`;
}
function weekDays(day, days) {
  const [y, m, d] = day.split("-").map(Number);
  const dow = (new Date(y, m - 1, d, 12).getDay() + 6) % 7;
  return ["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((label, i) => ({ label, done: !!days[L.addDays(day, i - dow)] }));
}

function Home(p) {
  const { deck, band, plan, streak, state, day, tstates, startSession, setTab, theme, setTheme, newPerDay } = p;
  const studied = !!state.days[day];
  const ci = tstates.findIndex((t) => t.status === "current"), cur = tstates[ci], nxt = tstates[ci + 1];
  return html`<div className="screen">
    <div className="row between">
      <div><p className="eyebrow">Vocab App</p><h1>Hi there! Ready for today?</h1></div>
      <${ThemeButton} theme=${theme} setTheme=${setTheme} />
    </div>
    <${SaveNotice} saveOk=${p.saveOk} />
    <section className="card streak" aria-label="Study streak">
      <div className="flame"><${Icon} name="flame" size=${44} /></div>
      <div>
        <div className="big num">${streak.current}</div>
        <p style=${{ fontWeight: 800 }}>ngày liên tiếp${studied ? " · hôm nay đã học!" : ""}</p>
        <div className="week">${weekDays(day, state.days).map((d) => html`<span key=${d.label} className=${"day" + (d.done ? " done" : "")}>${d.done ? html`<${Icon} name="check" size=${14} />` : d.label}</span>`)}</div>
      </div>
    </section>
    <section className="card glass stack" aria-label="Today">
      <div className="row between"><h2>Hôm nay</h2><span className="chip"><${Icon} name="clock" size=${14} /> ≈ ${L.minutesPerDay(newPerDay)} phút</span></div>
      <div className="stats3">
        <div className="stat"><b className="num">${plan.due}</b><span>Cần ôn</span></div>
        <div className="stat"><b className="num">${plan.fresh}</b><span>Mục mới</span></div>
        <div className="stat"><b className="num">${plan.practice}</b><span>Đang luyện</span></div>
      </div>
      <button className="btn btn-primary" onClick=${startSession}>${studied ? "Học tiếp" : "Bắt đầu học"}</button>
    </section>
    <section className="card stack" aria-label="Current topic">
      <div className="row between"><span className="chip">${DECKS[deck]} · Band ${bandLabel(band)}</span><button className="link" onClick=${() => setTab("learn")}>Lộ trình</button></div>
      ${cur ? html`
        <div><p className="eyebrow">Chủ đề ${ci + 1} / ${tstates.length}</p><h2 style=${{ fontSize: 24 }}>${cap(cur.name)}</h2></div>
        <div className="track"><i style=${{ width: (cur.seen / cur.total * 100) + "%" }}></i></div>
        <p className="small muted num">${cur.seen} / ${cur.total} ${unit(deck)} đã gặp${nxt ? " · tiếp theo: " + cap(nxt.name) : ""}</p>`
      : html`<p><b>Bạn đã gặp hết band này.</b> Chọn band khác ở Learn để học mục mới.</p>`}
    </section>
  </div>`;
}

function Learn(p) {
  const { deck, plan, tstates, startSession } = p;
  return html`<div className="screen">
    <div><p className="eyebrow">Learn</p><h1>Buổi học hôm nay</h1></div>
    <section className="card stack">
      <div className="steps">
        <div className="step"><span className="n">1</span><div><b>Ôn mục đến hạn</b><p className="muted small">${plan.due} mục ở Stage 4 được hỏi trước.</p></div></div>
        <div className="step"><span className="n">2</span><div><b>Luyện Stage 2–3</b><p className="muted small">${plan.practice} mục đang tích điểm.</p></div></div>
        <div className="step"><span className="n">3</span><div><b>Học mục mới</b><p className="muted small">Còn ${plan.fresh} mục mới hôm nay, mỗi buổi tối đa ${L.SESSION.newItems}.</p></div></div>
      </div>
      <button className="btn btn-primary" onClick=${startSession}>Bắt đầu học</button>
    </section>
    <section className="stack"><h2>Chọn nội dung và band</h2><${DeckPicker} ...${p} /><${BandPicker} ...${p} /></section>
    <section className="stack">
      <div className="row between"><h2>Lộ trình chủ đề</h2><span className="muted small num">${tstates.filter((t) => t.status === "done").length} / ${tstates.length} xong</span></div>
      <p className="muted small">★ gặp hết · ★★ mọi ${unit(deck)} vào Stage 4 · ★★★ đã học xong hết</p>
      <${TopicPath} deck=${deck} tstates=${tstates} />
    </section>
    <section className="card stack">
      <h2>Các Stage</h2>
      ${[
        ["Stage 1", "Giới thiệu", "Thẻ từ, nghe, 2 câu hỏi nghĩa. Không tính điểm."],
        ["Stage 2", "Trắc nghiệm nghĩa", "Chọn nghĩa, chọn từ, nghe, điền câu. Đủ 5 điểm thì qua."],
        ["Stage 3", "Viết lại", "Sắp xếp và gõ từ. Đủ 5 điểm thì qua."],
        ["Stage 4", "Ôn dài hạn", "Ôn giãn cách tới khi thuộc."],
      ].map(([s, t, d]) => html`<div key=${s} className="row" style=${{ alignItems: "flex-start" }}>
          <span className="chip stage" style=${{ flex: "none" }}>${s}</span><div><b>${t}</b><p className="muted small">${d}</p></div>
        </div>`)}
      <div className="intervals"><span className="muted" style=${{ background: "none", padding: 0 }}>Ôn sau</span>${L.INTERVALS.map((n) => html`<span key=${n}>${n} ngày</span>`)}</div>
    </section>
  </div>`;
}

function Progress({ cat, state, deck, bands, counts, streak, setTab, setSettings }) {
  const rows = useMemo(() => bands.map((b) => ({
    ...b, learned: b.ids.filter((id) => state.progress[id] && state.progress[id].s === L.LEARNED).length,
    stars: L.topicStates(cat.topicsOf(deck, b.band), state.progress).reduce((a, t) => a + t.stars, 0),
    max: cat.topicsOf(deck, b.band).length * 3,
  })), [deck, state.progress]);
  return html`<div className="screen">
    <div><p className="eyebrow">Progress</p><h1>Tiến độ của bạn</h1></div>
    <section className="tiles5" aria-label="Số mục theo Stage">
      ${[1, 2, 3, 4, 5].map((s) => html`<div key=${s} className=${"ptile" + (s === 5 ? " learned" : "")}><b className="num">${counts[s]}</b><span>${STAGE_NAMES[s]}</span></div>`)}
    </section>
    <section className="card streak" aria-label="Streak">
      <div className="flame" style=${{ width: 60, height: 60 }}><${Icon} name="flame" size=${34} /></div>
      <div style=${{ flex: 1 }}><b style=${{ fontSize: 30 }} className="num">${streak.current} ngày</b><p style=${{ fontWeight: 800 }}>Học liên tiếp</p></div>
      <div style=${{ textAlign: "right" }}><b style=${{ fontSize: 22 }} className="num">${streak.best}</b><p className="small" style=${{ fontWeight: 800 }}>Dài nhất</p></div>
    </section>
    <section className="card stack">
      <h2>Đã học xong theo band</h2>
      <${DeckPicker} deck=${deck} setSettings=${setSettings} />
      ${rows.map((b) => { const raw = b.learned / b.total * 100, pct = Math.floor(raw); const hit = [100, 75, 50, 25].find((m) => raw >= m); return html`<div key=${b.band} className="bandrow">
        <span>${bandLabel(b.band)}</span>
        <div className="track ms" role="img" aria-label=${pct + "% đã học xong"}><i style=${{ width: raw + "%", minWidth: b.learned ? 6 : 0 }}></i>${[25, 50, 75].map((m) => html`<em key=${m} style=${{ left: m + "%" }}></em>`)}</div>
        <span className="num muted small">${hit ? "🎉 " : ""}${pct}% · ★ ${b.stars}/${b.max}</span>
      </div>`; })}
      <p className="muted small">Mốc ăn mừng: 25% · 50% · 75% · 100%</p>
    </section>
    <button className="btn btn-secondary" onClick=${() => setTab("words")}>Danh sách từ và cụm từ <${Icon} name="chevron" size=${18} /></button>
  </div>`;
}

function Words({ cat, state, setItem, setTab, setToast }) {
  const [q, setQ] = useState("");
  const [f, setF] = useState("all");
  const [limit, setLimit] = useState(50);
  const list = useMemo(() => {
    const k = q.trim().toLowerCase();
    return cat.items.filter((x) => {
      const s = state.progress[x.id] ? state.progress[x.id].s : 0;
      return (f === "all" || s === Number(f)) && (!k || x.text.toLowerCase().includes(k) || x.vi.toLowerCase().includes(k));
    });
  }, [q, f, state.progress]);
  return html`<div className="screen">
    <div className="row"><button className="icon-btn" aria-label="Về Progress" onClick=${() => setTab("progress")}><${Icon} name="back" /></button><h1>Danh sách</h1></div>
    <div className="search"><${Icon} name="search" size=${20} /><input className="field" placeholder="Tìm từ hoặc nghĩa" value=${q} onInput=${(e) => { setQ(e.target.value); setLimit(50); }} aria-label="Tìm từ" /></div>
    <select className="field" value=${f} onChange=${(e) => { setF(e.target.value); setLimit(50); }} aria-label="Lọc theo Stage">
      <option value="all">Tất cả</option><option value="0">Chưa học</option>${[1, 2, 3, 4, 5].map((s) => html`<option key=${s} value=${s}>${STAGE_NAMES[s]}</option>`)}
    </select>
    <section className="card" style=${{ paddingBlock: 4 }}>
      ${list.length === 0 && html`<p className="muted" style=${{ padding: "16px 0" }}>Không có mục nào khớp.</p>`}
      ${list.slice(0, limit).map((x) => { const s = state.progress[x.id] ? state.progress[x.id].s : 0; return html`<div key=${x.id} className="wrow">
        <div className="w"><b>${x.text}</b> <span className="ipa small">${x.ipa}</span><p className="small">${x.vi}</p><p className="muted small">${x.en}</p></div>
        <div className="wact"><span className=${"chip " + (s === 5 ? "learned" : "stage")}>${s ? STAGE_NAMES[s] : "Band " + bandLabel(x.band)}</span>
        ${s === 5 && html`<button className="btn btn-secondary mini" onClick=${() => { setItem(x.id, L.startItem); setToast(x.text + " về lại Stage 1"); }}>Học lại</button>`}
        ${s === 4 && html`<button className="btn btn-secondary mini" onClick=${() => { setItem(x.id, L.markLearned); setToast(x.text + ": đã học xong"); }}>Đã thuộc</button>`}</div>
      </div>`; })}
    </section>
    ${list.length > limit && html`<button className="btn btn-secondary" onClick=${() => setLimit(limit + 100)}>Xem thêm</button>`}
    <p className="banner">${nf(Math.min(limit, list.length))} / ${nf(list.length)} mục</p>
  </div>`;
}

function Settings(p) {
  const { deck, band, bands, state, setSettings, newPerDay, theme, setTheme } = p;
  const b = bands.find((x) => x.band === band);
  const left = b.ids.filter((id) => !state.progress[id]).length;
  return html`<div className="screen">
    <div><p className="eyebrow">Settings</p><h1>Cài đặt</h1></div>
    <${SaveNotice} saveOk=${p.saveOk} />
    <section className="card stack"><p style=${{ fontWeight: 800 }}>Đang học</p><${DeckPicker} ...${p} /><${BandPicker} ...${p} /></section>
    <section className="card stack">
      <p style=${{ fontWeight: 800, textAlign: "center" }}>Số mục mới mỗi ngày</p>
      <div className="stepper">
        <button className="icon-btn" aria-label="Giảm" disabled=${newPerDay <= 5} onClick=${() => setSettings({ newPerDay: Math.max(5, newPerDay - 5) })}>−</button>
        <b className="num" aria-live="polite">${newPerDay}</b>
        <button className="icon-btn" aria-label="Tăng" disabled=${newPerDay >= 30} onClick=${() => setSettings({ newPerDay: Math.min(30, newPerDay + 5) })}>+</button>
      </div>
      <div className="estimates">
        <div className="est"><b className="num">≈ ${L.minutesPerDay(newPerDay)} phút</b><span className="muted small">mỗi ngày</span></div>
        <div className="est"><b className="num">≈ ${Math.ceil(left / newPerDay)} ngày</b><span className="muted small">để gặp hết band ${bandLabel(band)}</span></div>
      </div>
    </section>
    <section className="card stack">
      <p style=${{ fontWeight: 800 }}>Giao diện</p>
      <div className="seg" role="radiogroup" aria-label="Theme">
        ${[["system", "monitor", "Auto"], ["light", "sun", "Light"], ["dark", "moon", "Dark"]].map(([k, ic, label]) => html`
          <button key=${k} role="radio" aria-checked=${theme === k} className=${theme === k ? "on" : ""} onClick=${() => setTheme(k)}><${Icon} name=${ic} size=${18} />${label}</button>`)}
      </div>
    </section>
    <p className="banner">Tiến độ lưu trong trình duyệt này. Xoá dữ liệu trình duyệt sẽ mất tiến độ.</p>
  </div>`;
}

// ---------- Buổi học ----------
function Session({ cat, initial, getProgress, setItem, setToast, onExit, onFinish }) {
  const opts = { canListen };
  const run = useRef({ pos: 0, last: {}, lastKind: {}, moves: [], right: 0, total: 0, ids: new Set() });
  // Biến một task thành câu hỏi cụ thể; bỏ task không còn hợp Stage hiện tại.
  const pickNext = (tasks) => {
    let list = tasks;
    while (list.length) {
      const i = L.nextTaskIndex(list, run.current.pos, run.current.last);
      const t = list[i];
      list = list.filter((_, k) => k !== i);
      const it = cat.byId[t.id], pr = getProgress()[t.id] || { s: 0, p: 0 };
      if (t.type === "intro") { if (pr.s <= 1) return { q: { ...t, it, kind: "intro", stage: 1 }, list }; continue; }
      if (t.type === "stage1") { if (pr.s === 1) return { q: { ...t, it, kind: t.mode, stage: 1 }, list }; continue; }
      if (t.type === "practice") { if (pr.s !== 2 && pr.s !== 3) continue; }
      else if (pr.s !== 4) continue;
      const kind = L.pickKind(it, pr, opts, Math.random, run.current.lastKind[t.id]);
      run.current.lastKind[t.id] = kind;
      return { q: { ...t, it, kind, stage: pr.s }, list };
    }
    return { q: null, list };
  };
  const [cur, setCur] = useState(() => pickNext(initial));
  const [feedback, setFeedback] = useState(null);
  const [confirmExit, setConfirmExit] = useState(false);
  const R = run.current, q = cur.q;

  const go = (list) => {
    R.last[q.id] = R.pos; R.pos++;
    const n = pickNext(list);
    setFeedback(null);
    if (!n.q) onFinish({ right: R.right, total: R.total, moves: R.moves, words: R.ids.size });
    else setCur(n);
  };
  useEffect(() => { if (!q) onFinish({ right: 0, total: 0, moves: [], words: 0 }); }, []);
  if (!q) return null;
  R.ids.add(q.id);

  const startNew = () => { if (!getProgress()[q.id]) setItem(q.id, L.startItem, { n: 1 }); go(cur.list); };
  const known = () => {
    const isNew = !getProgress()[q.id];
    setItem(q.id, () => L.markKnown(today()), { n: isNew ? 1 : 0, a: 1 });
    R.moves.push({ text: q.it.text, to: "Stage 4" });
    setToast(q.it.text + " → Stage 4, ôn sau 6 ngày");
    go(cur.list.filter((t) => t.id !== q.id));
  };
  const answer = (ok) => {
    R.total++; if (ok) R.right++;
    const pr = getProgress()[q.id];
    let next = pr, note = "", list = cur.list;
    if (q.stage === 1) {
      note = "Stage 1 không tính điểm.";
      const more = list.some((t) => t.id === q.id && t.type === "stage1");
      if (ok && !more) { next = L.finishIntro(); R.moves.push({ text: q.it.text, to: "Stage 2" }); note += " Chuyển sang Stage 2!"; }
    } else if (q.type === "review" && q.retry) {
      note = "Câu hỏi lại, lịch ôn giữ nguyên.";
    } else {
      next = { ...L.applyAnswer(pr, ok, today()), last: new Date().toISOString() };
      if (q.stage === 4) {
        note = next.s === L.LEARNED ? "Đã học xong!" : (ok ? "Ôn lại sau " : "Lùi 2 mốc, ôn lại sau ") + L.INTERVALS[next.st] + " ngày.";
        if (next.s === L.LEARNED) R.moves.push({ text: q.it.text, to: STAGE_NAMES[5] });
      } else if (next.s !== pr.s) {
        note = "Đủ 5 điểm, lên " + STAGE_NAMES[next.s] + "!";
        R.moves.push({ text: q.it.text, to: STAGE_NAMES[next.s] });
      } else note = (ok ? "+1 điểm" : "−1 điểm") + " · " + STAGE_NAMES[pr.s] + ": " + next.p + "/5";
    }
    setItem(q.id, () => next, { a: 1 });
    if (!ok) { const { it, kind, stage, ...task } = q; list = L.addRetry(list, task, R.pos); note += " Sẽ hỏi lại sau vài câu."; }
    setCur({ q, list });
    setFeedback({ ok, note, canLearn: next.s === 4 && q.stage === 4 });
  };
  const learned = () => {
    setItem(q.id, L.markLearned);
    R.moves.push({ text: q.it.text, to: STAGE_NAMES[5] });
    go(cur.list.filter((t) => t.id !== q.id));
  };

  const total = R.pos + 1 + cur.list.length;
  const pct = Math.round((R.pos + (feedback ? 1 : 0)) / total * 100);
  const qp = { q, it: q.it, cat, locked: !!feedback, onAnswer: answer };
  let body;
  if (q.kind === "intro") body = html`<${Intro} it=${q.it} onNext=${startNew} onKnown=${known} />`;
  else if (q.kind === "arrange") body = html`<${Arrange} ...${qp} />`;
  else if (q.kind === "typeMeaning" || q.kind === "typeBlank") body = html`<${TypeQ} ...${qp} />`;
  else body = html`<${MCQ} ...${qp} />`;

  return html`<div className="screen session">
    <div className="topbar">
      <button className="icon-btn" aria-label="Thoát buổi học" onClick=${() => setConfirmExit(true)}><${Icon} name="x" /></button>
      <div className="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow=${pct}><i style=${{ width: pct + "%" }}></i></div>
      <span className="counter num">${R.pos + 1}/${total}</span>
    </div>
    <div key=${R.pos} className="stack" style=${{ gap: 18, animation: "enter .25s ease" }}>
      <div className="row"><span className="chip stage">${STAGE_NAMES[q.stage]}${q.stage === 4 ? " · ôn" : ""}</span>${q.retry && html`<span className="chip">Hỏi lại</span>`}</div>
      ${body}
    </div>
    ${feedback && !confirmExit && html`<div className=${"sheet " + (feedback.ok ? "ok" : "bad")} role="status">
      <h3><span className="pop"><${Icon} name=${feedback.ok ? "check" : "x"} size=${26} /></span>${feedback.ok ? "Chính xác!" : "Chưa đúng"}</h3>
      <p><b>${q.it.text}</b> <span className="ipa">${q.it.ipa}</span> — ${q.it.vi}</p>
      <p className="small">${q.it.en}<br /><span className="muted">${q.it.exVi}</span></p>
      <p className="small" style=${{ fontWeight: 800 }}>${feedback.note}</p>
      <button className="btn btn-primary" onClick=${() => go(cur.list)} ref=${(el) => el && el.focus()}>Tiếp tục</button>
      ${feedback.canLearn && html`<button className="link" onClick=${learned}>Đã thuộc, không cần ôn nữa</button>`}
    </div>`}
    ${confirmExit && html`<div className="sheet neutral" role="dialog" aria-label="Thoát buổi học">
      <h3>Thoát buổi học?</h3>
      <p className="muted">Các câu đã trả lời đã được lưu.</p>
      <button className="btn btn-primary" onClick=${() => setConfirmExit(false)}>Học tiếp</button>
      <button className="btn btn-secondary" onClick=${onExit}>Thoát</button>
    </div>`}
  </div>`;
}

function WordHead({ it }) {
  return html`<div className="stack" style=${{ gap: 6, alignItems: "flex-start" }}>
    <div className="row" style=${{ gap: 14 }}>
      <span className=${"headword" + (it.text.length > 14 ? " long" : "")}>${it.text}</span>
      ${canListen && html`<button className="speak" aria-label=${"Nghe " + it.text} onClick=${() => speak(it.text)}><${Icon} name="speaker" /></button>`}
    </div>
    ${it.ipa && html`<span className="ipa">${it.ipa}</span>`}
    <span className="chip">${it.pos}</span>
  </div>`;
}
function Intro({ it, onNext, onKnown }) {
  const [shown, setShown] = useState({ meaning: false, example: false });
  const all = shown.meaning && shown.example;
  const panel = (key, label, content) => html`<button className=${"reveal" + (shown[key] ? "" : " hidden")} onClick=${() => setShown((s) => ({ ...s, [key]: true }))} aria-expanded=${shown[key]}>
    <p className="eyebrow" style=${{ marginBottom: 4 }}>${label}</p>
    <div className="content" aria-hidden=${!shown[key]}>${content}</div>
    ${!shown[key] && html`<span className="cover"><span className="row" style=${{ gap: 6 }}><${Icon} name="eye" size=${18} /> Chạm để xem</span></span>`}
  </button>`;
  return html`<div className="stack" style=${{ gap: 18 }}>
    <p className="eyebrow">${it.deck === "words" ? "Từ mới" : "Cụm từ mới"}</p>
    <div className="card glass stack" style=${{ gap: 16 }}>
      <${WordHead} it=${it} />
      ${panel("meaning", "Nghĩa", html`<p style=${{ fontSize: 24, fontWeight: 800 }}>${it.vi}</p>`)}
      ${panel("example", "Ví dụ", html`<${React.Fragment}><p style=${{ fontSize: 17, fontWeight: 600 }}>${it.en}</p><p className="muted small">${it.exVi}</p></${React.Fragment}>`)}
      ${!all && html`<button className="link" style=${{ alignSelf: "flex-start" }} onClick=${() => setShown({ meaning: true, example: true })}>Hiện tất cả</button>`}
    </div>
    <button className="btn btn-primary" onClick=${onNext}>Tiếp tục</button>
    <button className="btn btn-secondary" onClick=${onKnown}>Tôi đã biết ${it.deck === "words" ? "từ" : "cụm"} này</button>
  </div>`;
}
function Meaning({ it }) {
  return html`<div><p className="prompt-vi">${it.vi}</p><span className="chip" style=${{ marginTop: 8 }}>${it.pos}</span></div>`;
}
function Blank({ it, cz }) {
  return html`<div><p className="sentence">${cz.before}<span className="blank"> </span>${cz.after}</p><p className="muted small" style=${{ marginTop: 6 }}>${it.exVi}</p></div>`;
}
function MCQ({ q, it, cat, locked, onAnswer }) {
  const [picked, setPicked] = useState(null);
  const options = useMemo(() => L.shuffle([it, ...L.distractors(it, cat.items, Math.random)], Math.random), []);
  const showVi = q.kind === "w2m";
  useEffect(() => { if (q.kind === "listen") speak(it.text); }, []);
  const pick = (o) => { if (locked) return; setPicked(o.id); onAnswer(o.id === it.id); };
  let prompt;
  if (q.kind === "w2m") prompt = html`<${WordHead} it=${it} />`;
  else if (q.kind === "m2w") prompt = html`<${Meaning} it=${it} />`;
  else if (q.kind === "listen") prompt = html`<button className="speak big" aria-label="Nghe lại" onClick=${() => speak(it.text)}><${Icon} name="speaker" size=${40} /></button>`;
  else prompt = html`<${Blank} it=${it} cz=${L.cloze(it)} />`;
  return html`<div className="stack" style=${{ gap: 18 }}>
    <p className="eyebrow">${{ w2m: "Chọn nghĩa đúng", m2w: "Chọn từ đúng", listen: "Nghe và chọn", blank: "Điền vào chỗ trống" }[q.kind]}</p>
    ${prompt}
    <div className="options">
      ${options.map((o, i) => {
        const right = o.id === it.id, cls = locked ? (right ? " ok" : o.id === picked ? " bad" : "") : "";
        return html`<button key=${o.id} className=${"opt" + cls} disabled=${locked} onClick=${() => pick(o)}>
          <span className="key">${i + 1}</span><span>${showVi ? o.vi : o.text}</span>
          ${locked && (right || o.id === picked) && html`<span className="mark"><${Icon} name=${right ? "check" : "x"} /></span>`}
        </button>`;
      })}
    </div>
  </div>`;
}
function Arrange({ it, locked, onAnswer }) {
  const { units, sep } = useMemo(() => L.arrangeUnits(it), []);
  const tiles = useMemo(() => { let s = units; for (let i = 0; i < 20 && s.join() === units.join(); i++) s = L.shuffle(units, Math.random); return s; }, []);
  const [picked, setPicked] = useState([]);
  const word = sep === " " ? " word" : "";
  return html`<div className="stack" style=${{ gap: 18 }}>
    <p className="eyebrow">${word ? "Sắp xếp thành cụm" : "Sắp xếp chữ cái"}</p>
    <${Meaning} it=${it} />
    <div className="slots" aria-label="Câu trả lời">
      ${tiles.map((_, i) => html`<button key=${i} className=${"slot" + word + (picked[i] !== undefined ? " filled" : "")} disabled=${locked || picked[i] === undefined}
        aria-label=${picked[i] !== undefined ? "Bỏ " + tiles[picked[i]] : "Ô trống"} onClick=${() => setPicked((p) => p.filter((_, j) => j !== i))}>${picked[i] !== undefined ? tiles[picked[i]] : ""}</button>`)}
    </div>
    <div className="tiles">
      ${tiles.map((ch, i) => html`<button key=${i} className=${"tile" + word} disabled=${locked || picked.includes(i)} onClick=${() => setPicked((p) => [...p, i])}>${ch}</button>`)}
    </div>
    <button className="btn btn-primary" disabled=${picked.length !== tiles.length || locked} onClick=${() => onAnswer(picked.map((i) => tiles[i]).join(sep) === units.join(sep))}>Kiểm tra</button>
    <button className="link" disabled=${locked} onClick=${() => setPicked([])}>Xoá hết</button>
  </div>`;
}
function TypeQ({ q, it, locked, onAnswer }) {
  const [val, setVal] = useState("");
  const [cls, setCls] = useState("");
  const cz = useMemo(() => (q.kind === "typeBlank" ? L.cloze(it) : null), []);
  const target = cz ? cz.answer : it.text;
  const check = (e) => {
    e.preventDefault();
    if (!val.trim() || locked) return;
    const ok = L.isCorrectTyped(it, val, cz && cz.answer);
    setCls(ok ? "ok" : "bad"); onAnswer(ok);
  };
  return html`<form className="stack" style=${{ gap: 18 }} onSubmit=${check}>
    <p className="eyebrow">${cz ? "Gõ vào chỗ trống" : "Gõ tiếng Anh"}</p>
    ${cz ? html`<${Blank} it=${it} cz=${cz} />` : html`<${Meaning} it=${it} />`}
    <input className=${"field " + cls} value=${val} onInput=${(e) => setVal(e.target.value)} readOnly=${locked} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck="false" aria-label="Câu trả lời" placeholder="Gõ ở đây…" autoFocus />
    <p className="hint">Bắt đầu bằng "${target[0]}" · ${target.includes(" ") ? target.split(/\s+/).length + " từ" : target.length + " chữ cái"}</p>
    <button className="btn btn-primary" type="submit" disabled=${!val.trim() || locked}>Kiểm tra</button>
  </form>`;
}

function Result({ result, streak, tstates, deck, plan, startSession, setTab }) {
  const acc = result.total ? Math.round(result.right / result.total * 100) : 100;
  const cur = tstates.find((t) => t.status === "current");
  const more = plan.due || plan.fresh || plan.practice;
  return html`<div className="screen">
    <div className="stars" aria-hidden="true">${[0, 1, 2].map((i) => html`<span key=${i}><${Icon} name="star" size=${i === 1 ? 64 : 48} fill="currentColor" /></span>`)}</div>
    <div style=${{ textAlign: "center" }}><h1>Xong buổi học!</h1></div>
    <div className="stats3">
      <div className="stat card"><b className="num">${acc}%</b><span>Chính xác</span></div>
      <div className="stat card"><b className="num">${result.words}</b><span>Mục đã học</span></div>
      <div className="stat card"><b className="num" style=${{ color: "var(--flame-b)" }}>${streak.current}</b><span>Ngày liên tiếp</span></div>
    </div>
    <section className="card">
      <h2 style=${{ marginBottom: 6 }}>Chuyển Stage</h2>
      ${result.moves.length === 0 ? html`<p className="muted">Chưa mục nào chuyển Stage trong buổi này.</p>`
        : result.moves.map((m, i) => html`<div key=${i} className="move"><span className="pop" style=${{ color: "var(--ok)" }}><${Icon} name="arrowUp" /></span><b>${m.text}</b><span className="muted">→</span><span className="chip stage" style=${{ flex: "none" }}>${m.to}</span></div>`)}
    </section>
    ${cur && html`<section className="card stack"><h2>Chủ đề ${cap(cur.name)}</h2><div className="track"><i style=${{ width: (cur.seen / cur.total * 100) + "%" }}></i></div><p className="small muted num">${cur.seen} / ${cur.total} ${unit(deck)} đã gặp</p></section>`}
    ${more ? html`<button className="btn btn-primary" onClick=${startSession}>Học tiếp</button>` : null}
    <button className="btn btn-secondary" onClick=${() => setTab("home")}>Về trang chủ</button>
  </div>`;
}

// ---------- Khởi động ----------
const root = ReactDOM.createRoot(document.getElementById("root"));
async function boot() {
  const get = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(u + " " + r.status); return r.json(); };
  try {
    const [w, p] = await Promise.all([get("data/vocab.json"), get("data/phrases.json")]);
    root.render(html`<${App} cat=${makeCatalog(L.normalizeItems(w, p))} />`);
  } catch (e) {
    console.error(e);
    root.render(html`<div className="loading"><p>Không tải được dữ liệu. Kiểm tra mạng rồi thử lại.</p><br /><button className="btn btn-primary" onClick=${boot}>Thử lại</button></div>`);
  }
}
boot();
