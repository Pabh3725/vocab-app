// Đăng nhập bằng username + mật khẩu (Better Auth). Chỉ gọi từ app.js; không mở thẳng ra ngoài.
import { betterAuth } from "better-auth";
import { username } from "better-auth/plugins/username";

export const USERNAME = /^[a-z0-9_]{3,20}$/;
export const PASSWORD = { min: 8, max: 128 };
// Better Auth bắt buộc có email; .invalid là tên miền không ai sở hữu và app không gửi thư.
export const fakeEmail = (name) => name + "@users.vocab.invalid";

export function createAuth({ pool, secret, baseURL }) {
  const t = { createdAt: "created_at", updatedAt: "updated_at" };
  return betterAuth({
    database: pool, secret, baseURL, telemetry: { enabled: false }, logger: { level: "error" },
    emailAndPassword: { enabled: true, minPasswordLength: PASSWORD.min, maxPasswordLength: PASSWORD.max, autoSignIn: true },
    user: { modelName: "users", fields: { ...t, emailVerified: "email_verified" } },
    session: {
      modelName: "sessions", fields: { ...t, userId: "user_id", expiresAt: "expires_at", ipAddress: "ip_address", userAgent: "user_agent" },
      expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24,
    },
    account: {
      modelName: "accounts",
      fields: { ...t, userId: "user_id", accountId: "account_id", providerId: "provider_id", accessToken: "access_token", refreshToken: "refresh_token", idToken: "id_token", accessTokenExpiresAt: "access_token_expires_at", refreshTokenExpiresAt: "refresh_token_expires_at" },
    },
    verification: { modelName: "verifications", fields: { ...t, expiresAt: "expires_at" } },
    advanced: { database: { generateId: "uuid" }, defaultCookieAttributes: { sameSite: "lax", httpOnly: true } },
    plugins: [username({ minUsernameLength: 3, maxUsernameLength: 20, usernameValidator: (v) => USERNAME.test(v), validationOrder: { username: "post-normalization" }, displayUsername: false })],
  });
}
