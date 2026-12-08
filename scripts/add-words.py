# Thêm từ mới vào data/vocab.json và data/vocab.csv (IPA để trống, bổ sung sau).
# Mỗi dòng của file đầu vào: từ | từ loại | nghĩa | câu ví dụ tiếng Anh | câu ví dụ tiếng Việt | band | chủ đề
# Chạy: python3 scripts/add-words.py file1.txt file2.txt ...
import csv, io, json, sys

BANDS = ["4.0-5.0", "5.0-6.0", "6.0-6.5", "6.5-7.0", "7.0-7.5", "7.5-8.0", "8.0+"]
path = "data/vocab"
vocab = json.load(open(path + ".json", encoding="utf-8"))
have = {x["word"].lower() for x in vocab}
topics = {x["topic"] for x in vocab}
n = max(int(x["id"][1:]) for x in vocab)

added = []
for name in sys.argv[1:]:
    for line in open(name, encoding="utf-8"):
        if not line.strip():
            continue
        cells = [c.strip() for c in line.split(" | ")]
        if len(cells) != 7 or not all(cells):
            sys.exit("Dòng sai: " + line)
        word, pos, vi, en, ex_vi, band, topic = cells
        if word.lower() in have:
            sys.exit("Đã có từ: " + word)
        if band not in BANDS or topic not in topics:
            sys.exit("Band hoặc chủ đề lạ: " + line)
        lo, hi = band.rstrip("+").split("-") if "-" in band else (band.rstrip("+"), "9.0")
        n += 1
        have.add(word.lower())
        added.append({"id": "w" + str(n), "word": word, "ipa": "", "part_of_speech": pos, "meaning_vi": vi,
                      "example_en": en, "example_vi": ex_vi, "explain_vi": "", "usage": "", "band": band, "band_min": float(lo), "band_max": float(hi),
                      "topic": topic, "approved": True})

out = vocab + added
with open(path + ".json", "w", encoding="utf-8") as f:
    f.write(json.dumps(out, ensure_ascii=False, indent=2))

def cell(v):
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return f"{float(v):.1f}"
    return v

buf = io.StringIO()
w = csv.writer(buf, lineterminator="\n")
buf.write(open(path + ".csv", encoding="utf-8", newline="").readline()) # giữ nguyên dòng tiêu đề (kết thúc bằng \r\n)
for x in out:
    w.writerow([cell(v) for v in x.values()])
with open(path + ".csv", "w", encoding="utf-8") as f:
    f.write(buf.getvalue())

print("Đã thêm", len(added), "từ")
