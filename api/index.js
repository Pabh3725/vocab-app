// Vercel Function: mọi đường dẫn /api/* (vercel.json) vào đây.
import { Pool } from "@neondatabase/serverless";
import { createApp } from "./_lib/app.js";

let handle = null;
function app() {
  if (handle) return handle;
  const { DATABASE_URL, BETTER_AUTH_SECRET, INVITE_CODE, VERCEL_ENV, VERCEL_URL, VERCEL_PROJECT_PRODUCTION_URL } = process.env;
  if (!DATABASE_URL || !BETTER_AUTH_SECRET || BETTER_AUTH_SECRET.length < 32) throw new Error("Thiếu DATABASE_URL hoặc BETTER_AUTH_SECRET (ít nhất 32 ký tự)");
  const pool = new Pool({ connectionString: DATABASE_URL, max: 5 });
  pool.on("error", (e) => console.error("pool", e.message)); // Neon ngủ thì cắt kết nối rảnh
  const host = VERCEL_ENV === "production" ? VERCEL_PROJECT_PRODUCTION_URL : VERCEL_URL;
  const invites = (INVITE_CODE || "").split(",").map((x) => x.trim()).filter((x) => x.length >= 6);
  return (handle = createApp({ pool, secret: BETTER_AUTH_SECRET, baseURL: host ? "https://" + host : "http://localhost:3000", invites }));
}
async function serve(request) {
  try { return await app()(request); } catch (e) {
    console.error("config", e.message);
    return new Response(JSON.stringify({ error: "server" }), { status: 503, headers: { "content-type": "application/json" } });
  }
}
export const GET = serve;
export const POST = serve;
