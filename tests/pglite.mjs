// Pool kiểu node-postgres chạy trên PGlite (PostgreSQL trong Node), dùng cho test và `npm run dev`.
import { PGlite } from "@electric-sql/pglite";

export async function pglitePool(dir) {
  const db = new PGlite(dir); await db.waitReady;
  let tail = Promise.resolve(); // một kết nối duy nhất: ai giữ client thì người khác chờ
  const run = async (sql, params) => { const r = await db.query(sql, params); return { rows: r.rows, rowCount: r.affectedRows ?? r.rows.length, command: sql.trim().split(/\s+/)[0].toUpperCase() }; };
  async function connect() {
    let free; const turn = new Promise((ok) => (free = ok)), before = tail; tail = tail.then(() => turn); await before;
    return { query: run, release: free };
  }
  return { connect, async query(sql, params) { const c = await connect(); try { return await c.query(sql, params); } finally { c.release(); } }, async end() { await db.close(); } };
}
