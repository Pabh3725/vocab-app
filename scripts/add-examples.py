# Thêm câu ví dụ 2, 3 cho cụm từ vào data/phrases.json và data/phrases.csv.
# Mỗi dòng của file đầu vào: id | câu 2 tiếng Anh | câu 2 tiếng Việt | câu 3 tiếng Anh | câu 3 tiếng Việt
# Chạy: python3 scripts/add-examples.py file1.txt file2.txt ...
import csv, io, json, sys

NEW = ["example2_en", "example2_vi", "example3_en", "example3_vi"]
path = "data/phrases"
phrases = json.load(open(path + ".json", encoding="utf-8"))

rows = {}
for name in sys.argv[1:]:
    for line in open(name, encoding="utf-8"):
        if not line.strip():
            continue
        cells = [c.strip() for c in line.split(" | ")]
        if len(cells) != 5 or not all(cells):
            sys.exit("Dòng sai: " + line)
        rows[cells[0]] = dict(zip(NEW, cells[1:]))

ids = {x["id"] for x in phrases}
missing = sorted(set(rows) - ids)
if missing:
    sys.exit("Không có id: " + ", ".join(missing))

out = []
for x in phrases:
    # Giữ thứ tự cột: các cột mới đứng ngay sau example_vi.
    item = {}
    for k, v in x.items():
        if k in NEW:
            continue
        item[k] = v
        if k == "example_vi":
            for n in NEW:
                item[n] = rows.get(x["id"], {}).get(n, x.get(n, ""))
    out.append(item)

with open(path + ".json", "w", encoding="utf-8") as f:
    f.write(json.dumps(out, ensure_ascii=False, indent=1))

def cell(v):
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return f"{float(v):.1f}" if float(v) * 10 == int(float(v) * 10) else repr(v)
    return v

buf = io.StringIO()
w = csv.writer(buf, lineterminator="\n")
w.writerow(list(out[0].keys()))
for x in out:
    w.writerow([cell(v) for v in x.values()])
with open(path + ".csv", "w", encoding="utf-8") as f:
    f.write(buf.getvalue())

print("Đã thêm câu cho", len(rows), "cụm")
