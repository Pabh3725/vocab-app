# Giao tiếp: đọc data/talk.csv, kiểm tra rồi ghi data/talk.json (thêm cột level lấy theo tình huống).
#   - kind: word / phrase / pattern (mục mới, id t0001…) hoặc ref (mục có sẵn trong kho IELTS, id w… / p…;
#     chỉ điền text khi cách viết Mỹ khác, và ipa là IPA Mỹ).
#   - Dòng ref cũng mang được phần riêng của Giao tiếp (uk, register, others, cue, loose). Mục riêng trùng chữ với mục trong kho thì báo lỗi.
#   - loose = true: câu đáp dùng được trong nhiều tình huống (Same here, No worries…), không dùng làm đáp án sai của bài chọn câu đáp.
#   - Thứ tự dòng trong mỗi tình huống là thứ tự giới thiệu khi học.
#   - Tình huống và hội thoại ở data/talk-situations.json; lượt nói có "item" là mục mà lượt đó dùng (bài điền vào hội thoại).
# Chạy: python3 scripts/talk-json.py
import csv, json, re, sys

rows = list(csv.DictReader(open("data/talk.csv", encoding="utf-8", newline="")))
sits = json.load(open("data/talk-situations.json", encoding="utf-8"))
vocab = {x["id"]: x for x in json.load(open("data/vocab.json", encoding="utf-8"))}
phrases = {x["id"]: x for x in json.load(open("data/phrases.json", encoding="utf-8"))}
level = {s["id"]: s["level"] for s in sits}
REGISTERS = {"", "thân mật", "trung tính", "lịch sự", "trang trọng"}
# Mục riêng không được trùng chữ với mục đã duyệt trong kho (trùng thì dùng dòng ref để tiến độ chung),
# trừ khi khác nghĩa: id mục riêng → nghĩa trong kho.
SAME_TEXT_OK = {"t0040": "pour = rót", "t0132": "server = máy chủ", "t0159": "store = lưu trữ", "t0164": "bargain = mặc cả", "t0217": "transfer = chuyển khoản", "t0294": "lobby = vận động hành lang", "t0301": "monitor = theo dõi, giám sát", "t0370": "attachment = sự gắn bó", "t0384": "document = ghi chép lại (động từ)", "t0504": "quote = trích dẫn", "t0582": "terminal = giai đoạn cuối (bệnh)", "t0698": "resume = tiếp tục lại (động từ)", "t0704": "reference = tài liệu tham khảo; sự nhắc đến", "t0842": "overhead = ở trên cao, trên đầu"}
norm = lambda s: s.lower().replace("’", "'").strip(" .?!")
kho = {norm(x["word"]): x["id"] for x in vocab.values() if x["approved"]} | {norm(x["phrase"]): x["id"] for x in phrases.values() if x["approved"]}

errs, seen = [], set()
def err(r, msg): errs.append(r.get("id", "?") + ": " + msg)
for r in rows:
    i = r["id"]
    if i in seen: err(r, "trùng id")
    seen.add(i)
    if r["situation"] not in level: err(r, "không có tình huống " + r["situation"])
    if r["register"] not in REGISTERS: err(r, "sắc thái lạ: " + r["register"])
    if r["kind"] == "ref":
        x = vocab.get(i) or phrases.get(i)
        if not x: err(r, "không có trong kho")
        elif not x["approved"]: err(r, "mục trong kho chưa duyệt")
        if not r["ipa"]: err(r, "thiếu IPA Mỹ")
        if bool(r["cue_en"]) != bool(r["cue_vi"]): err(r, "thiếu một nửa của cue_en")
        if r["loose"] not in ("", "true"): err(r, "loose chỉ để trống hoặc true")
        continue
    if norm(r["text"]) in kho and i not in SAME_TEXT_OK: err(r, "trùng với " + kho[norm(r["text"])] + " trong kho: đổi thành dòng ref (và thêm vào MERGED ở js/merged.js)")
    if not re.fullmatch(r"t\d{4}", i): err(r, "id mục mới phải là t + 4 số")
    if r["kind"] not in ("word", "phrase", "pattern"): err(r, "kind lạ: " + r["kind"])
    for c in ("text", "ipa", "pos", "meaning_vi", "explain_vi", "example_en", "example_vi"):
        if not r[c]: err(r, "thiếu " + c)
    for a, b in (("example2_en", "example2_vi"), ("example3_en", "example3_vi"), ("cue_en", "cue_vi")):
        if bool(r[a]) != bool(r[b]): err(r, "thiếu một nửa của " + a)
    if r["cue_en"] and r["kind"] != "pattern": err(r, "chỉ mẫu câu mới có câu người kia nói (cue)")
    if r["loose"] not in ("", "true") or (r["loose"] and r["kind"] != "pattern"): err(r, "loose chỉ để trống hoặc true, và chỉ cho mẫu câu")
ids = {r["id"] for r in rows}
for s in sits:
    for d in s["dialogues"]:
        for l in d["lines"]:
            if l.get("item") and l["item"] not in ids: errs.append(d["id"] + ": lượt nói dùng mục không có trong talk.csv: " + l["item"])
            if not l.get("en") or not l.get("vi") or not l.get("who"): errs.append(d["id"] + ": lượt nói thiếu who / en / vi")
if errs: sys.exit("\n".join(errs))

out = []
for r in rows:
    x = {k: v for k, v in r.items() if k != "approved"}
    x["level"] = level[r["situation"]]
    x["loose"] = r.get("loose") == "true"
    x["approved"] = r["approved"] == "true"
    out.append(x)
with open("data/talk.json", "w", encoding="utf-8") as f:
    f.write(json.dumps(out, ensure_ascii=False, indent=2))
kinds = {}
for r in rows: kinds[r["kind"]] = kinds.get(r["kind"], 0) + 1
print("Đã ghi data/talk.json:", len(out), "dòng", kinds)
