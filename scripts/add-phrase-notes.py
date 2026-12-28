# Thêm giải thích nghĩa và cách dùng cho cụm từ trong data/phrases.json và data/phrases.csv.
# Mỗi dòng của file đầu vào: id | cụm | giải thích nghĩa (tiếng Việt) | cách dùng
#   - Cụm phải đúng như cột phrase của id đó (để chắc không ghi nhầm cụm).
#   - Giải thích hiện ở câu nghĩa → cụm, nên không được chứa chính cụm đó (test kiểm tra).
# Chạy: python3 scripts/add-phrase-notes.py file1.txt file2.txt ...
import csv, io, json, sys

path = "data/phrases"
phrases = json.load(open(path + ".json", encoding="utf-8"))
by_id = {x["id"]: x for x in phrases}

n = 0
for name in sys.argv[1:]:
    for line in open(name, encoding="utf-8"):
        if not line.strip():
            continue
        cells = [c.strip() for c in line.split(" | ")]
        if len(cells) != 4 or not all(cells):
            sys.exit("Dòng sai: " + line)
        x = by_id.get(cells[0])
        if not x:
            sys.exit("Không có id: " + cells[0])
        if x["phrase"] != cells[1]:
            sys.exit("Sai cụm: " + cells[0] + " là " + x["phrase"] + ", không phải " + cells[1])
        x["explain_vi"], x["usage"] = cells[2], cells[3]
        n += 1

with open(path + ".json", "w", encoding="utf-8") as f:
    f.write(json.dumps(phrases, ensure_ascii=False, indent=1))

def cell(v):
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return f"{float(v):.1f}" if float(v) * 10 == int(float(v) * 10) else repr(v)
    return v

buf = io.StringIO()
w = csv.writer(buf, lineterminator="\n")
w.writerow(list(phrases[0].keys()))
for x in phrases:
    w.writerow([cell(v) for v in x.values()])
with open(path + ".csv", "w", encoding="utf-8") as f:
    f.write(buf.getvalue())

print("Đã thêm giải thích và cách dùng cho", n, "cụm")
