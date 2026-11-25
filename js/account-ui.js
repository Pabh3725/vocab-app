// Màn đăng nhập, đưa tiến độ cũ vào tài khoản, và thẻ Tài khoản trong Cài đặt.
import { call } from "./api.js";

const { useState, useEffect } = React;
const html = htm.bind(React.createElement);
const nf = (n) => n.toLocaleString("vi");

const ERRORS = {
  wrong: "Sai tên đăng nhập hoặc mật khẩu.", bad_invite: "Mã mời không đúng.", username_taken: "Tên đăng nhập này đã có người dùng.",
  bad_username: "Tên đăng nhập dài 3–20 ký tự, chỉ gồm chữ thường không dấu, số và dấu gạch dưới.", bad_password: "Mật khẩu cần ít nhất 8 ký tự.",
  too_many: "Bạn thử quá nhiều lần. Đợi một lúc rồi thử lại.", signed_out: "Phiên đăng nhập đã hết hạn. Đăng nhập lại rồi thử tiếp.",
};
const errorText = (r) => ERRORS[r.body.error] || "Máy chủ đang bận. Thử lại sau ít phút.";
const NET = "Không kết nối được. Kiểm tra mạng rồi thử lại.";

function Field({ label, hint, ...rest }) {
  return html`<label className="pickline"><b>${label}</b><input className="field" ...${rest} />${hint && html`<span className="muted tiny">${hint}</span>`}</label>`;
}
function Password(props) {
  const [show, setShow] = useState(false);
  return html`<div className="pwd"><${Field} type=${show ? "text" : "password"} autoCapitalize="off" autoCorrect="off" spellCheck="false" ...${props} />
    <button type="button" className="link" aria-pressed=${show} onClick=${() => setShow(!show)}>${show ? "Ẩn mật khẩu" : "Hiện mật khẩu"}</button></div>`;
}

export function Login({ note, username = "", onUser }) {
  const [mode, setMode] = useState("in");
  const [f, setF] = useState({ username, password: "", invite: "" });
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const up = mode === "up", set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault(); if (busy) return;
    if (up && !/^[a-z0-9_]{3,20}$/.test(f.username.trim().toLowerCase())) return setError(ERRORS.bad_username);
    if (up && f.password.length < 8) return setError(ERRORS.bad_password);
    setBusy(true); setError("");
    try {
      const r = await call("POST", up ? "signup" : "signin", { username: f.username, password: f.password, ...(up ? { invite: f.invite } : {}) });
      if (r.status === 200) return onUser(r.body.user);
      setError(errorText(r));
    } catch (err) { setError(NET); }
    setBusy(false);
  };
  return html`<div className="app solo"><main><div className="screen">
    <div className="stack" style=${{ gap: 6 }}><p className="eyebrow">Vocab App</p><h1>${up ? "Tạo tài khoản" : "Đăng nhập"}</h1>
      <p className="muted">Tiến độ lưu theo tài khoản, học được trên nhiều máy.</p></div>
    ${note && html`<p className="notice info" role="status">${note}</p>`}
    <div className="seg" style=${{ gridTemplateColumns: "1fr 1fr" }} role="group" aria-label="Đăng nhập hay tạo tài khoản">
      ${[["in", "Đăng nhập"], ["up", "Tạo tài khoản"]].map(([k, t]) => html`<button key=${k} type="button" aria-pressed=${mode === k} className=${mode === k ? "on" : ""} onClick=${() => { setMode(k); setError(""); }}>${t}</button>`)}
    </div>
    <form className="card stack" onSubmit=${submit}>
      <${Field} label="Tên đăng nhập" name="username" autoComplete="username" autoCapitalize="off" autoCorrect="off" spellCheck="false" maxLength="20" required value=${f.username} onInput=${set("username")} hint=${up ? "3–20 ký tự: chữ thường không dấu, số, gạch dưới" : null} />
      <${Password} label="Mật khẩu" name="password" autoComplete=${up ? "new-password" : "current-password"} required maxLength="128" value=${f.password} onInput=${set("password")} hint=${up ? "Ít nhất 8 ký tự. Không có email nên nhớ kỹ mật khẩu." : null} />
      ${up && html`<${Field} label="Mã mời" name="invite" autoComplete="off" autoCapitalize="off" required value=${f.invite} onInput=${set("invite")} hint="Hỏi người quản lý app" />`}
      ${error && html`<p className="notice" role="alert">${error}</p>`}
      <button className="btn" type="submit" disabled=${busy}>${busy ? "Đang gửi…" : up ? "Tạo tài khoản" : "Đăng nhập"}</button>
      ${!up && html`<p className="muted small">Quên mật khẩu? Nhờ người quản lý app đặt lại.</p>`}
    </form>
  </div></main></div>`;
}

export function ImportPrompt({ old, username, onImport, onSkip }) {
  const all = Object.values(old.progress), n = (f) => all.filter(f).length;
  const [busy, setBusy] = useState(false);
  return html`<div className="app solo"><main><div className="screen">
    <div className="stack" style=${{ gap: 6 }}><p className="eyebrow">@${username}</p><h1>Đưa tiến độ trên máy này vào tài khoản?</h1>
      <p className="muted">Máy này có tiến độ từ trước khi có tài khoản. Nếu không phải của bạn thì bỏ qua.</p></div>
    <div className="today">
      ${[["c-violet", "Đang học", n((p) => p.s >= 1 && p.s <= 3)], ["c-pink", "Đang ôn", n((p) => p.s === 4)], ["c-mint", "Đã xong", n((p) => p.s === 5)]].map(([c, t, v]) => html`
        <div key=${t} className="frame"><div className=${"tint " + c}><span className="pill">${t}</span><span className="big num">${nf(v)}</span></div></div>`)}
    </div>
    <button className="btn" disabled=${busy} onClick=${() => { setBusy(true); onImport(); }}>Đưa vào tài khoản</button>
    <button className="btn btn-secondary" disabled=${busy} onClick=${onSkip}>Bỏ qua, bắt đầu từ tài khoản</button>
    <p className="banner">Bản trên máy vẫn được giữ làm dự phòng.</p>
  </div></main></div>`;
}

export function Message({ title, text, action, onAction, second, onSecond }) {
  return html`<div className="app solo"><main><div className="screen"><h1>${title}</h1><p className="muted">${text}</p>
    ${action && html`<button className="btn" onClick=${onAction}>${action}</button>`}${second && html`<button className="btn btn-secondary" onClick=${onSecond}>${second}</button>`}</div></main></div>`;
}

export function useSyncStatus(account) {
  const [s, setS] = useState(() => account.status());
  useEffect(() => { setS(account.status()); return account.onStatus(setS); }, [account]);
  return s;
}
export function syncText(s) {
  if (s.kind === "saving") return "Đang đồng bộ…";
  if (s.kind === "offline") return "Chưa kết nối được. " + (s.pending ? nf(s.pending) + " thay đổi đang chờ gửi." : "Sẽ thử lại.");
  if (s.kind === "error") return "Không gửi được " + nf(s.pending) + " thay đổi. Bản trên máy vẫn còn.";
  if (s.pending) return nf(s.pending) + " thay đổi đang chờ gửi.";
  return s.at ? "Đã đồng bộ lúc " + new Date(s.at).toLocaleTimeString("vi", { hour: "2-digit", minute: "2-digit" }) : "Chưa đồng bộ lần nào.";
}
export function SyncNotice({ account }) {
  const s = useSyncStatus(account);
  return s.kind === "offline" && s.pending || s.kind === "error" ? html`<p className="notice info" role="status">${syncText(s)}</p>` : null;
}

export function AccountCard({ account, onSignOut, onDeleted, onReset, setToast }) {
  const s = useSyncStatus(account);
  const [open, setOpen] = useState(null), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const [pw, setPw] = useState({ current: "", next: "" });
  const toggle = (k) => { setOpen(open === k ? null : k); setError(""); setPw({ current: "", next: "" }); };
  const run = async (fn) => { if (busy) return; setBusy(true); setError(""); try { await fn(); } catch (e) { setError(NET); } setBusy(false); };
  const change = (e) => { e.preventDefault(); if (pw.next.length < 8) return setError(ERRORS.bad_password); run(async () => {
    const r = await call("POST", "password", pw); if (r.status !== 200) return setError(r.body.error === "wrong" ? "Mật khẩu hiện tại không đúng." : errorText(r));
    toggle("pw"); setToast("Đã đổi mật khẩu. Các máy khác phải đăng nhập lại."); }); };
  const remove = (e) => { e.preventDefault(); run(async () => {
    const r = await call("POST", "delete", { password: pw.current }); if (r.status !== 200) return setError(r.body.error === "wrong" ? "Mật khẩu không đúng." : errorText(r)); onDeleted(); }); };
  const signOut = (force) => run(async () => {
    if (!force) { await account.sync(); if (account.pending()) { setOpen("leave"); return; } }
    await onSignOut(); });
  const bak = account.backup();
  const reset = (force) => run(async () => {
    const r = await account.reset({ force });
    if (r.body.error === "no_backup") return setOpen("nobak");
    if (r.status !== 200) return setError(errorText(r));
    onReset(); });
  const restore = () => { if (account.restore()) { setOpen(null); setToast("Đã khôi phục tiến độ"); } };
  const exportFile = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(account.load().state, null, 1)], { type: "application/json" }));
    const a = document.createElement("a"); a.href = url; a.download = "vocab-" + account.user.username + ".json"; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return html`<section className="card stack"><div className="row between wrap"><h2>Tài khoản</h2><span className="chip c-violet">@${account.user.username}</span></div>
    <div className="row between wrap"><p className="muted small" role="status">${syncText(s)}</p><button className="btn btn-secondary mini" disabled=${s.kind === "saving"} onClick=${() => account.sync()}>Đồng bộ ngay</button></div>
    <div className="row wrap" style=${{ gap: 8 }}>
      <button className="btn btn-secondary mini" aria-expanded=${open === "pw"} onClick=${() => toggle("pw")}>Đổi mật khẩu</button>
      <button className="btn btn-secondary mini" onClick=${exportFile}>Xuất tiến độ</button>
      <button className="btn btn-secondary mini" disabled=${busy} onClick=${() => signOut(false)}>Đăng xuất</button>
      <button className="btn btn-secondary mini danger" aria-expanded=${open === "reset"} onClick=${() => toggle("reset")}>Học lại từ đầu</button>
      <button className="btn btn-secondary mini danger" aria-expanded=${open === "del"} onClick=${() => toggle("del")}>Xoá tài khoản</button>
    </div>
    ${open === "pw" && html`<form className="stack" onSubmit=${change}>
      <input type="hidden" name="username" autoComplete="username" value=${account.user.username} readOnly />
      <${Password} label="Mật khẩu hiện tại" autoComplete="current-password" required maxLength="128" value=${pw.current} onInput=${(e) => setPw({ ...pw, current: e.target.value })} />
      <${Password} label="Mật khẩu mới" autoComplete="new-password" required maxLength="128" value=${pw.next} onInput=${(e) => setPw({ ...pw, next: e.target.value })} hint="Ít nhất 8 ký tự" />
      <button className="btn" disabled=${busy}>Lưu mật khẩu mới</button></form>`}
    ${open === "reset" && html`<div className="stack"><p className="notice">Đưa tài khoản về mặc định: xoá tiến độ, chuỗi ngày học và cài đặt trên mọi máy. Máy này giữ một bản sao để khôi phục tới khi bạn đăng xuất hoặc đặt lại lần nữa.</p>
      <button className="btn danger-fill" disabled=${busy} onClick=${() => reset(false)}>Đặt lại, chưa học gì</button><button className="btn btn-secondary" onClick=${() => toggle("reset")}>Không đặt lại</button></div>`}
    ${open === "nobak" && html`<div className="stack"><p className="notice">Máy này không đủ chỗ giữ bản sao. Nên bấm Xuất tiến độ trước; đặt lại bây giờ thì không khôi phục được trong app.</p>
      <button className="btn danger-fill" disabled=${busy} onClick=${() => reset(true)}>Vẫn đặt lại</button><button className="btn btn-secondary" onClick=${() => setOpen(null)}>Không đặt lại</button></div>`}
    ${bak && html`<div className="undoline"><p className="small"><span className="muted">Bản sao trước khi đặt lại, ${new Date(bak.at).toLocaleString("vi", { dateStyle: "short", timeStyle: "short" })}</span><br />${nf(bak.n)} mục có tiến độ</p><button className="btn btn-secondary mini" onClick=${restore}>Khôi phục</button></div>`}
    ${open === "del" && html`<form className="stack" onSubmit=${remove}><p className="notice">Xoá hẳn tài khoản và toàn bộ tiến độ trên mọi máy. Không lấy lại được. Nên xuất tiến độ trước.</p>
      <${Password} label="Nhập mật khẩu để xác nhận" autoComplete="current-password" required maxLength="128" value=${pw.current} onInput=${(e) => setPw({ ...pw, current: e.target.value })} />
      <button className="btn danger-fill" disabled=${busy}>Xoá tài khoản vĩnh viễn</button></form>`}
    ${open === "leave" && html`<div className="stack"><p className="notice">Còn ${nf(s.pending)} thay đổi chưa gửi được. Đăng xuất bây giờ sẽ mất phần này.</p>
      <button className="btn" onClick=${() => setOpen(null)}>Ở lại</button><button className="btn btn-secondary danger" disabled=${busy} onClick=${() => signOut(true)}>Vẫn đăng xuất</button></div>`}
    ${error && html`<p className="notice" role="alert">${error}</p>`}
  </section>`;
}
