# Thêm giải thích nghĩa và cách dùng cho từ vựng trong data/vocab.json và data/vocab.csv.
# Mỗi dòng của file đầu vào: từ | giải thích nghĩa (tiếng Việt) | cách dùng
#   - Giải thích hiện ở câu nghĩa → từ, nên không được chứa chính từ đó hay từ cùng họ (test kiểm tra).
#   - Cách dùng: mẫu câu, từ hay đi kèm, lưu ý (vd. "attract + người/vật; attract attention / tourists").
# Chạy: python3 scripts/add-notes.py file1.txt file2.txt ...
import csv, io, json, sys

path = "data/vocab"
vocab = json.load(open(path + ".json", encoding="utf-8"))
by_word = {x["word"].lower(): x for x in vocab}

n = 0
for name in sys.argv[1:]:
    for line in open(name, encoding="utf-8"):
        if not line.strip():
            continue
        cells = [c.strip() for c in line.split(" | ")]
        if len(cells) != 3 or not all(cells):
            sys.exit("Dòng sai: " + line)
        x = by_word.get(cells[0].lower())
        if not x:
            sys.exit("Không có từ: " + cells[0])
        x["explain_vi"], x["usage"] = cells[1], cells[2]
        n += 1

with open(path + ".json", "w", encoding="utf-8") as f:
    f.write(json.dumps(vocab, ensure_ascii=False, indent=2))

def cell(v):
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return f"{float(v):.1f}"
    return v

buf = io.StringIO()
w = csv.writer(buf, lineterminator="\n")
buf.write(open(path + ".csv", encoding="utf-8", newline="").readline()) # giữ nguyên dòng tiêu đề (kết thúc bằng \r\n)
for x in vocab:
    w.writerow([cell(v) for v in x.values()])
with open(path + ".csv", "w", encoding="utf-8") as f:
    f.write(buf.getvalue())

print("Đã thêm giải thích và cách dùng cho", n, "từ")
