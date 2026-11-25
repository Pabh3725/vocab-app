// Chạy thử ở máy: http://localhost:3000. Database PGlite trong thư mục .pglite, không cần Neon. Mã mời: thu-nghiem
import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { pglitePool } from "../tests/pglite.mjs";
import { createApp } from "../api/_lib/app.js";

const ROOT = join(import.meta.dirname, ".."), TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json" };
export async function serve(port, dir) {
  let handle; // mở database sau khi giữ được cổng: hai server cùng mở một thư mục PGlite sẽ hỏng dữ liệu
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://" + req.headers.host);
    try {
      if (url.pathname.startsWith("/api/")) {
        const chunks = []; for await (const c of req) chunks.push(c);
        const r = await handle(new Request(url, { method: req.method, headers: req.headers, body: req.method === "POST" ? Buffer.concat(chunks) : undefined }));
        res.writeHead(r.status, { ...Object.fromEntries(r.headers), "set-cookie": r.headers.getSetCookie() }); return res.end(await r.text());
      }
      const path = normalize(decodeURIComponent(url.pathname)), file = path === "/" ? "/index.html" : path;
      if (!/^\/(index\.html|js\/|css\/|data\/)/.test(file)) throw new Error("404");
      const body = await readFile(join(ROOT, file)); res.writeHead(200, { "content-type": (TYPES[extname(file)] || "text/plain") + "; charset=utf-8", "cache-control": "no-cache" }); res.end(body);
    } catch (e) { res.writeHead(404); res.end("404"); }
  });
  await new Promise((ok, no) => server.once("error", no).listen(port, "127.0.0.1", ok));
  handle = createApp({ pool: await pglitePool(dir), secret: "chi-dung-de-chay-thu-o-may-0123456789", baseURL: "http://localhost:" + port, invites: ["thu-nghiem"] });
  return server;
}
if (process.argv[1] === import.meta.filename) {
  try { await serve(3000, join(ROOT, ".pglite")); console.log("http://localhost:3000  (mã mời: thu-nghiem)"); } catch (e) {
    console.error(e.code === "EADDRINUSE" ? "Cổng 3000 đang bận: server chạy thử có thể đã mở ở cửa sổ khác. Mở http://localhost:3000 xem thử." : e.message); process.exit(1);
  }
}
