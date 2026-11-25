// Đặt lại mật khẩu cho một người học:  npm run reset-password -- <tên đăng nhập>
// Cần DATABASE_URL (vd. trong .env.local: npx vercel env pull .env.local). In mật khẩu tạm; mọi máy phải đăng nhập lại.
import { randomBytes } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { Pool } from "@neondatabase/serverless";

export async function resetPassword(pool, name) {
  const { rows } = await pool.query("select id from users where username = $1", [name]);
  if (!rows.length) return null;
  const password = randomBytes(9).toString("base64url");
  await pool.query("update accounts set password = $2, updated_at = now() where user_id = $1 and provider_id = 'credential'", [rows[0].id, await hashPassword(password)]);
  await pool.query("delete from sessions where user_id = $1", [rows[0].id]);
  return password;
}
if (process.argv[1] === import.meta.filename) {
  const name = (process.argv[2] || "").trim().toLowerCase(), url = process.env.DATABASE_URL;
  if (!name || !url) { console.error(!name ? "Dùng: npm run reset-password -- <tên đăng nhập>" : "Thiếu DATABASE_URL"); process.exit(1); }
  const pool = new Pool({ connectionString: url }), pw = await resetPassword(pool, name);
  console.log(pw ? "Mật khẩu tạm của @" + name + ": " + pw + "\nNhắc người học đổi trong Cài đặt." : "Không có tài khoản @" + name);
  await pool.end(); process.exit(pw ? 0 : 1);
}
