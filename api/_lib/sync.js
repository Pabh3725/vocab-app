import { mergeSettings, isPath } from "../../js/settings.js";

// Đồng bộ tiến độ của một người học. Mỗi lần ghi tăng learners.rev; máy khách hỏi các dòng có rev mới hơn lần trước.
// Cài đặt gộp theo từng ô (settings_ats: thời điểm sửa mỗi ô); ô nào sửa sau thì thắng.
// epoch tăng mỗi lần người học đặt lại từ đầu: máy còn giữ epoch cũ thì bỏ phần gửi lên và báo máy đó xoá bản của nó.
// Mục: bản có `at` mới hơn thắng. Ngày: mỗi thiết bị một dòng đếm riêng, cộng lại ở máy khách.
export const LIMITS = { items: 3000, days: 2000, data: 600, settings: 4000 };
const isInt = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;
const isObj = (x) => !!x && typeof x === "object" && !Array.isArray(x);
const DAY = /^\d{4}-\d\d-\d\d$/, ITEM = /^[wpt]\d{3,6}$/, DEVICE = /^[A-Za-z0-9-]{8,40}$/;

// ats: ô → thời điểm. Máy chạy bản cũ không gửi.
const validAts = (x) => x === undefined || (isObj(x) && Object.keys(x).length <= 40 && Object.entries(x).every(([p, t]) => isPath(p) && isInt(t, 1e14)));

// Trả null nếu hợp lệ, hoặc lý do.
export function invalid(b) {
  if (!isObj(b) || !isInt(b.since, 1e15) || (b.epoch !== undefined && !isInt(b.epoch, 1e9)) || typeof b.device !== "string" || !DEVICE.test(b.device)) return "body";
  if (!Array.isArray(b.items) || b.items.length > LIMITS.items || !Array.isArray(b.days) || b.days.length > LIMITS.days) return "size";
  for (const x of b.items) {
    if (!isObj(x) || typeof x.id !== "string" || !ITEM.test(x.id) || !isInt(x.at, 1e14)) return "item";
    if (x.d !== null && (!isObj(x.d) || !isInt(x.d.s, 5) || JSON.stringify(x.d).length > LIMITS.data)) return "item data";
  }
  for (const x of b.days) if (!isObj(x) || typeof x.day !== "string" || !DAY.test(x.day) || !isInt(x.n, 1e6) || !isInt(x.a, 1e6)) return "day";
  if (b.settings != null && (!isObj(b.settings) || !isInt(b.settings.at, 1e14) || !isObj(b.settings.v) || JSON.stringify(b.settings.v).length > LIMITS.settings || !validAts(b.settings.ats))) return "settings";
  return null;
}

export async function sync(pool, userId, b) {
  const c = await pool.connect();
  try {
    await c.query("begin");
    await c.query("insert into learners (user_id) values ($1) on conflict do nothing", [userId]);
    const { rows: [me] } = await c.query("select rev, epoch from learners where user_id = $1 for update", [userId]);
    if ((b.epoch || 0) !== me.epoch) { await c.query("commit"); return { epoch: me.epoch, reset: true }; }
    const next = Number(me.rev) + 1; let wrote = 0;
    if (b.items.length) {
      // Một id gửi hai lần trong một gói: lấy bản mới nhất.
      const byId = new Map(); for (const x of b.items) if (!byId.has(x.id) || byId.get(x.id).at < x.at) byId.set(x.id, x);
      const r = await c.query(`insert into learner_items (user_id, item_id, data, at, rev)
        select $1, x.id, x.d, x.at, $3 from jsonb_to_recordset($2::text::jsonb) as x(id text, d jsonb, at bigint)
        on conflict (user_id, item_id) do update set data = excluded.data, at = excluded.at, rev = excluded.rev where excluded.at > learner_items.at`,
        [userId, JSON.stringify([...byId.values()].map(({ id, d, at }) => ({ id, d, at }))), next]);
      wrote += r.rowCount;
    }
    if (b.days.length) {
      const byDay = new Map(b.days.map((x) => [x.day, x]));
      const r = await c.query(`insert into learner_days (user_id, day, device, n, a, rev)
        select $1, x.day, $3, x.n, x.a, $4 from jsonb_to_recordset($2::text::jsonb) as x(day text, n integer, a integer)
        on conflict (user_id, day, device) do update set n = greatest(learner_days.n, excluded.n), a = greatest(learner_days.a, excluded.a), rev = excluded.rev
        where excluded.n > learner_days.n or excluded.a > learner_days.a`,
        [userId, JSON.stringify([...byDay.values()].map(({ day, n, a }) => ({ day, n, a }))), b.device, next]);
      wrote += r.rowCount;
    }
    if (b.settings) {
      const { rows: [old] } = await c.query("select settings, settings_at, settings_ats from learners where user_id = $1", [userId]);
      const m = mergeSettings({ v: old.settings || {}, at: Number(old.settings_at), ats: old.settings_ats }, b.settings);
      if (m.changed.length) {
        await c.query("update learners set settings = $2::text::jsonb, settings_at = $3, settings_rev = $4, settings_ats = $5::text::jsonb where user_id = $1", [userId, JSON.stringify(m.v), m.at, next, JSON.stringify(m.ats)]);
        wrote++;
      }
    }
    if (wrote) await c.query("update learners set rev = $2 where user_id = $1", [userId, next]);
    const rev = wrote ? next : next - 1;
    const items = (await c.query("select item_id, data, at from learner_items where user_id = $1 and rev > $2", [userId, b.since])).rows;
    const days = (await c.query("select day, device, n, a from learner_days where user_id = $1 and rev > $2", [userId, b.since])).rows;
    const st = (await c.query("select settings, settings_at, settings_rev, settings_ats from learners where user_id = $1", [userId])).rows[0];
    await c.query("commit");
    return {
      rev, epoch: me.epoch, items: items.map((x) => ({ id: x.item_id, d: x.data ?? null, at: Number(x.at) })), days,
      settings: st.settings && Number(st.settings_rev) > b.since ? { v: st.settings, at: Number(st.settings_at), ats: st.settings_ats || {} } : null,
    };
  } catch (e) { await c.query("rollback").catch(() => {}); throw e; } finally { c.release(); }
}

// Đặt lại về chưa học gì: xoá tiến độ, số câu mỗi ngày và cài đặt của người học.
export async function resetLearner(pool, userId) {
  const c = await pool.connect();
  try {
    await c.query("begin");
    const { rows: [r] } = await c.query(`insert into learners (user_id, epoch) values ($1, 1) on conflict (user_id) do update
      set epoch = learners.epoch + 1, rev = learners.rev + 1, settings = null, settings_at = 0, settings_rev = 0, settings_ats = null returning epoch`, [userId]);
    await c.query("delete from learner_items where user_id = $1", [userId]);
    await c.query("delete from learner_days where user_id = $1", [userId]);
    await c.query("commit");
    return { epoch: r.epoch };
  } catch (e) { await c.query("rollback").catch(() => {}); throw e; } finally { c.release(); }
}
