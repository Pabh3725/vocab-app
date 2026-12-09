# Đổi band của từ vựng trong data/vocab.json và data/vocab.csv (dùng khi rà lại phân cấp).
# Mỗi dòng của file đầu vào: từ | band mới   (vd. "drought | 5.0-6.0")
# Chạy: python3 scripts/set-band.py file1.txt file2.txt ...
import csv, io, json, sys

BANDS = ["4.0-5.0", "5.0-6.0", "6.0-6.5", "6.5-7.0", "7.0-7.5", "7.5-8.0", "8.0+"]
path = "data/vocab"
vocab = json.load(open(path + ".json", encoding="utf-8"))
by_word = {x["word"].lower(): x for x in vocab}

n = 0
for name in sys.argv[1:]:
    for line in open(name, encoding="utf-8"):
        if not line.strip():
            continue
        cells = [c.strip() for c in line.split(" | ")]
        if len(cells) != 2 or cells[1] not in BANDS:
            sys.exit("Dòng sai: " + line)
        x = by_word.get(cells[0].lower())
        if not x:
            sys.exit("Không có từ: " + cells[0])
        band = cells[1]
        lo, hi = band.split("-") if "-" in band else (band.rstrip("+"), "9.0")
        if x["band"] != band:
            x["band"], x["band_min"], x["band_max"] = band, float(lo), float(hi)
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

print("Đã đổi band cho", n, "từ")
