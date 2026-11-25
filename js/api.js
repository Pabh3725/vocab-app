// Gọi máy chủ. Lỗi mạng thì ném lỗi; còn lại trả { status, body }.
export async function call(method, path, body, opts = {}) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), opts.timeout || 20000);
  try {
    const res = await fetch("/api/" + path, {
      method, credentials: "same-origin", cache: "no-store", signal: ctl.signal, keepalive: !!opts.keepalive,
      ...(method === "POST" ? { headers: { "content-type": "application/json" }, body: JSON.stringify(body || {}) } : {}),
    });
    let data = null; try { data = await res.json(); } catch (e) {}
    return { status: res.status, body: data || {} };
  } finally { clearTimeout(t); }
}
