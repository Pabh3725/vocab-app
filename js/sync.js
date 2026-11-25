// Tiến độ của một tài khoản: lưu ngay trong máy, gửi lên máy chủ sau. Mất mạng vẫn học tiếp, có mạng thì gửi bù.
// Đặt lại từ đầu: máy chủ tăng epoch, máy nào còn epoch cũ thì xoá bản trong máy (giữ một bản sao để khôi phục).
// meta: rev đã tải tới đâu · ats thời điểm sửa từng mục · dirty mục chưa gửi · devs số câu mỗi ngày theo thiết bị
// · sats thời điểm sửa từng ô cài đặt (chưa có thì theo setAt) · sdirty ô cài đặt chưa gửi.
import { EMPTY, upgrade } from "./store.js";
import { mergeProgress, score } from "./merged.js";
import { flatten, unflatten, changedPaths } from "./settings.js";

const dataKey = (id) => "vocab-app-v1:" + id, metaKey = (id) => "vocab-app-sync:" + id, backupKey = (id) => "va-backup:" + id;
export const undoKey = (id) => "va-undo:" + id;
const BATCH = 1500, WAIT = 4000, RETRY = 30000;
const freshMeta = () => ({ rev: 0, ats: {}, dirty: {}, devs: {}, ddays: {}, setAt: 0, sats: {}, sdirty: {}, epoch: 0 });

export function dropAccount(storage, id) { for (const k of [dataKey(id), metaKey(id), backupKey(id), undoKey(id)]) try { storage.removeItem(k); } catch (e) {} }

export function openAccount({ user, device, storage, call, now = Date.now, setTimer = setTimeout, clearTimer = clearTimeout }) {
  const changed = new Set(), watchers = new Set();
  let last = null, raw = null, meta = null, rawMeta = null, ok = true, timer = null, running = null, again = false, closed = false;
  let status = { kind: "idle", at: 0 };

  const get = (k) => { try { return storage.getItem(k); } catch (e) { return null; } };
  const put = (k, v) => { try { storage.setItem(k, v); return true; } catch (e) { return false; } };
  // Đọc lại khi tab khác vừa ghi.
  function pull() {
    const r = get(dataKey(user.id)), m = get(metaKey(user.id));
    if (!last || (r !== null && r !== raw)) {
      raw = r; let d = null;
      try { d = r && JSON.parse(r); } catch (e) { put(dataKey(user.id) + ":broken-" + now(), r); }
      last = d && d.progress && typeof d.progress === "object" ? upgrade(d) : { ...EMPTY };
    }
    if (!meta || (m !== null && m !== rawMeta)) { rawMeta = m; try { meta = { ...freshMeta(), ...(m ? JSON.parse(m) : {}) }; } catch (e) { meta = freshMeta(); } }
    // Bản cũ chỉ ghi "cài đặt chưa gửi", không biết ô nào: coi như mọi ô.
    if (meta.setDirty) { for (const p of flatten(last.settings).keys()) meta.sdirty[p] ??= meta.setAt; delete meta.setDirty; }
  }
  // Ghi meta trước: nếu dừng giữa chừng thì cùng lắm gửi thừa, không gửi thiếu.
  function write() {
    const m = JSON.stringify(meta), r = JSON.stringify(last), a = put(metaKey(user.id), m), b = put(dataKey(user.id), r);
    if (a) rawMeta = m; if (b) raw = r;
    return (ok = a && b);
  }
  const stamp = (id) => { const at = Math.max(now(), (meta.ats[id] || 0) + 1); meta.ats[id] = at; meta.dirty[id] = at; };
  const dayTotal = (d) => Object.values(meta.devs[d] || {}).reduce((t, [n, a]) => ({ n: t.n + n, a: t.a + a }), { n: 0, a: 0 });
  // Đánh dấu phần khác nhau giữa hai trạng thái là chưa gửi.
  function mark(prev, next) {
    if (prev.progress !== next.progress) {
      for (const id in next.progress) if (prev.progress[id] !== next.progress[id]) stamp(id);
      for (const id in prev.progress) if (!(id in next.progress)) stamp(id);
    }
    if (prev.days !== next.days) for (const d in next.days) {
      const p = prev.days[d] || { n: 0, a: 0 }, q = next.days[d]; if (p === q) continue;
      const mine = (meta.devs[d] ||= {})[device] || [0, 0];
      meta.devs[d][device] = [Math.max(0, mine[0] + (q.n || 0) - (p.n || 0)), Math.max(0, mine[1] + (q.a || 0) - (p.a || 0))]; meta.ddays[d] = 1;
    }
    if (prev.settings !== next.settings) for (const p of changedPaths(prev.settings, next.settings)) meta.sdirty[p] = meta.sats[p] = Math.max(now(), (meta.sats[p] ?? meta.setAt) + 1);
  }
  // Chỉ lấy ô cài đặt vừa đổi, ô khác theo bản mới nhất.
  function mergeSettings(prev, next, base) {
    const paths = changedPaths(prev, next); if (!paths.length) return base;
    const from = flatten(next), out = flatten(base);
    for (const p of paths) out.set(p, from.get(p));
    return unflatten(out);
  }
  function rebase(prev, next, base) {
    const progress = { ...base.progress }, days = { ...base.days };
    for (const id in next.progress) if (prev.progress[id] !== next.progress[id]) progress[id] = next.progress[id];
    for (const id in prev.progress) if (!(id in next.progress)) delete progress[id];
    for (const d in next.days) if (prev.days[d] !== next.days[d]) {
      const p = prev.days[d] || { n: 0, a: 0 }, q = next.days[d], c = days[d] || { n: 0, a: 0 };
      days[d] = { n: c.n + q.n - p.n, a: c.a + q.a - p.a };
    }
    return { progress, days, settings: mergeSettings(prev.settings, next.settings, base.settings) };
  }
  const pending = () => Object.keys(meta.dirty).length + Object.keys(meta.ddays).length + (Object.keys(meta.sdirty).length ? 1 : 0);
  function tell(kind) { status = { kind, at: kind === "ok" ? now() : status.at, pending: pending() }; for (const f of watchers) f(status); }
  function later(ms = WAIT) { if (closed) return; clearTimer(timer); timer = setTimer(() => { sync(); }, ms); }

  // Bản sao trước khi đặt lại. Bản trống không ghi đè bản sao đang có.
  const backup = () => !Object.keys(last.progress).length && !Object.keys(last.days).length || put(backupKey(user.id), JSON.stringify({ at: now(), state: last }));
  const readBackup = () => { try { const b = JSON.parse(get(backupKey(user.id))); return b && b.state && b.state.progress ? b : null; } catch (e) { return null; } };
  function wipe(epoch) {
    backup(); try { storage.removeItem(undoKey(user.id)); } catch (e) {}
    last = { ...EMPTY, progress: {}, days: {} }; meta = { ...freshMeta(), epoch, synced: true }; write();
    for (const f of changed) f(last);
  }
  function apply(res, sent) {
    pull();
    if (sent.epoch !== meta.epoch) return; // vừa đặt lại trong lúc đang gửi
    if (res.reset) return wipe(res.epoch);
    const before = last; let progress = last.progress, days = last.days, settings = last.settings;
    for (const x of sent.items) if (meta.dirty[x.id] === x.at) delete meta.dirty[x.id];
    for (const x of res.items || []) {
      if (meta.dirty[x.id] && meta.dirty[x.id] >= x.at) continue; // máy này mới hơn, sẽ gửi sau
      delete meta.dirty[x.id]; meta.ats[x.id] = Math.max(meta.ats[x.id] || 0, x.at);
      if (JSON.stringify(progress[x.id]) === JSON.stringify(x.d ?? undefined)) continue;
      if (progress === last.progress) progress = { ...progress };
      if (x.d) progress[x.id] = x.d; else delete progress[x.id];
    }
    for (const x of sent.days) { const m = (meta.devs[x.day] || {})[device]; if (m && m[0] === x.n && m[1] === x.a) delete meta.ddays[x.day]; }
    for (const x of res.days || []) {
      const all = (meta.devs[x.day] ||= {}), own = x.device === device ? all[device] || [0, 0] : [0, 0];
      all[x.device] = [Math.max(own[0], x.n), Math.max(own[1], x.a)];
      const t = dayTotal(x.day), cur = days[x.day];
      if (!cur || cur.n !== t.n || cur.a !== t.a) { if (days === last.days) days = { ...days }; days[x.day] = t; }
    }
    if (sent.settings) for (const p in sent.settings.ats) if (meta.sdirty[p] === sent.settings.ats[p]) delete meta.sdirty[p];
    if (res.settings) {
      const out = flatten(settings), ats = res.settings.ats || {};
      for (const [p, v] of flatten(res.settings.v)) {
        const at = ats[p] ?? res.settings.at;
        if (meta.sdirty[p] && meta.sdirty[p] >= at) continue; // máy này mới hơn, sẽ gửi sau
        delete meta.sdirty[p]; meta.sats[p] = Math.max(meta.sats[p] || 0, at); out.set(p, v);
      }
      // Tài khoản từ bản cũ: ô chưa có trên máy chủ thì tính theo số mục mới chung.
      for (const p of out.keys()) if (p.startsWith("perDay.") && !meta.sats[p] && !meta.sdirty[p]) out.delete(p);
      const v = upgrade({ progress: {}, days: {}, settings: unflatten(out) }).settings;
      if (changedPaths(settings, v).length) settings = v;
    }
    const merged = mergeProgress(progress);
    if (merged !== progress) { for (const id of new Set([...Object.keys(progress), ...Object.keys(merged)])) if (progress[id] !== merged[id]) stamp(id); progress = merged; }
    meta.rev = res.rev; meta.synced = true;
    if (progress !== before.progress || days !== before.days || settings !== before.settings) last = { progress, days, settings };
    write();
    if (last !== before) for (const f of changed) f(last);
  }
  function payload() {
    const items = Object.keys(meta.dirty).slice(0, BATCH).map((id) => ({ id, d: last.progress[id] || null, at: meta.dirty[id] }));
    const days = Object.keys(meta.ddays).slice(0, BATCH).map((day) => { const [n, a] = (meta.devs[day] || {})[device] || [0, 0]; return { day, n, a }; });
    return { user: user.id, device, epoch: meta.epoch, since: meta.rev, items, days, settings: Object.keys(meta.sdirty).length ? { v: last.settings, at: Math.max(...Object.values(meta.sdirty)), ats: { ...meta.sdirty } } : null };
  }
  // Gửi phần chưa gửi và lấy phần mới. Trả true nếu đã khớp với máy chủ.
  function sync(opts) {
    if (running) { again = true; return running; }
    clearTimer(timer);
    running = (async () => {
      try {
        for (let i = 0; i < 40 && !closed; i++) {
          again = false; pull(); tell("saving");
          const sent = payload(); let r;
          try { r = await call("POST", "sync", sent, opts); } catch (e) { tell("offline"); later(RETRY); return false; }
          if (closed) return false;
          if (r.status === 401 || r.status === 409) { tell("signed_out"); return false; }
          if (r.status !== 200) { tell(r.status === 400 || r.status === 413 ? "error" : "offline"); if (r.status >= 500) later(RETRY); return false; }
          apply(r.body, sent);
          if (meta.epoch !== sent.epoch) continue;
          if (!pending() && !again) { tell("ok"); return true; }
        }
        tell("error"); return false;
      } finally { running = null; }
    })();
    return running;
  }

  pull(); if (raw === null) write();
  // Cụm vừa gộp trong bản dữ liệu mới: upgrade() đã chuyển tiến độ khi đọc, cần gửi phần đổi lên.
  try { const r = raw && JSON.parse(raw).progress; if (r) { let n = 0; for (const id of new Set([...Object.keys(r), ...Object.keys(last.progress)])) if ((id in r) !== (id in last.progress) || JSON.stringify(r[id]) !== JSON.stringify(last.progress[id])) { stamp(id); n++; } if (n) write(); } } catch (e) {}

  return {
    user, load: () => { pull(); return { state: last, ok }; },
    save(next) {
      const prev = last; pull();
      const moved = last !== prev; // tab khác vừa ghi: đặt thay đổi của tab này lên trên bản đó
      if (moved) next = rebase(prev, next, last);
      mark(moved ? last : prev, next); last = next; const r = write();
      if (moved) for (const f of changed) f(last); tell(status.kind === "signed_out" ? "signed_out" : "waiting"); if (status.kind !== "signed_out") later(); return r;
    },
    // Đưa tiến độ cũ trên máy vào tài khoản: mục nào tiến xa hơn thì lấy; số câu mỗi ngày cộng vào.
    importState(old) {
      pull(); const progress = { ...last.progress }, days = { ...last.days };
      for (const id in old.progress) if (!progress[id] || score(old.progress[id]) > score(progress[id])) progress[id] = old.progress[id];
      for (const d in old.days) { const c = days[d] || { n: 0, a: 0 }, o = old.days[d]; days[d] = { n: c.n + (o.n || 0), a: c.a + (o.a || 0) }; }
      return this.save({ progress, days, settings: last.settings.welcomed ? last.settings : old.settings });
    },
    // Về chưa học gì, trên mọi máy. Trả lại câu trả lời của máy chủ; no_backup nếu máy không giữ được bản sao.
    async reset({ force = false } = {}) {
      clearTimer(timer); while (running) await running;
      pull(); if (!backup() && !force) return { status: 0, body: { error: "no_backup" } };
      const r = await call("POST", "reset", { user: user.id });
      if (r.status === 200) { pull(); if (meta.epoch !== r.body.epoch) wipe(r.body.epoch); tell("ok"); }
      else if (r.status === 401 || r.status === 409) tell("signed_out");
      return r;
    },
    backup: () => { const b = readBackup(); return b && { at: b.at, n: Object.keys(b.state.progress).length }; },
    // Lấy lại bản sao: mục nào tiến xa hơn thì lấy, số câu mỗi ngày lấy số lớn hơn.
    restore() {
      const b = readBackup(); if (!b) return false;
      const old = upgrade(b.state); pull(); const progress = { ...last.progress }, days = { ...last.days };
      for (const id in old.progress) if (!progress[id] || score(old.progress[id]) > score(progress[id])) progress[id] = old.progress[id];
      for (const d in old.days) { const c = days[d] || { n: 0, a: 0 }, o = old.days[d]; days[d] = { n: Math.max(c.n, o.n || 0), a: Math.max(c.a, o.a || 0) }; }
      const saved = this.save({ progress, days, settings: { ...old.settings, welcomed: true } }); for (const f of changed) f(last);
      if (saved) try { storage.removeItem(backupKey(user.id)); } catch (e) {}
      return true;
    },
    known: () => { pull(); return meta.rev > 0 || meta.synced === true; }, // đã từng tải từ máy chủ
    sync, pending: () => { pull(); return pending(); }, status: () => ({ ...status, pending: pending() }),
    onChange(f) { changed.add(f); return () => changed.delete(f); }, onStatus(f) { watchers.add(f); return () => watchers.delete(f); },
    // Tab khác vừa ghi vào máy.
    storageEvent(e) { if (e.key === dataKey(user.id) && e.newValue && e.newValue !== raw) { const before = last; pull(); if (last !== before) for (const f of changed) f(last); } },
    close() { closed = true; clearTimer(timer); changed.clear(); watchers.clear(); },
  };
}
