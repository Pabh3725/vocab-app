# Thêm hoặc sửa họ từ trong data/families.json và data/families.csv.
# Mỗi dòng của file đầu vào: gốc | nghĩa gốc | từ đầu họ ; từ ; từ | ghi chú
#   - gốc "-" nếu họ không có gốc Latin / Hy Lạp đáng học (chỉ là họ từ).
#   - Từ có trong kho ghi đúng như trong vocab; từ cơ bản không có trong kho ghi kèm từ loại: happy[adjective].
#   - Họ đã có (cùng từ đầu họ) thì được thay bằng dòng mới.
# Chạy: python3 scripts/add-families.py file1.txt file2.txt ...
import csv, io, json, os, re, sys

path = "data/families"
vocab = [x for x in json.load(open("data/vocab.json", encoding="utf-8")) if x["approved"]]
by_word = {x["word"].lower(): x for x in vocab}
families = json.load(open(path + ".json", encoding="utf-8")) if os.path.exists(path + ".json") else []
head = lambda f: f["members"][0]["word"].lower()
by_head = {head(f): f for f in families}

def member(token):
    m = re.fullmatch(r"(.+?)\[(.+)\]", token)
    if m:
        word, pos = m.group(1).strip(), m.group(2).strip()
        if word.lower() in by_word:
            sys.exit("Từ đã có trong kho, bỏ [từ loại]: " + token)
        return {"word": word, "pos": pos}
    x = by_word.get(token.lower())
    if not x:
        sys.exit("Không có trong kho (thêm vào kho, hoặc ghi [từ loại] nếu là từ cơ bản): " + token)
    return {"id": x["id"], "word": x["word"]}

for name in sys.argv[1:]:
    for line in open(name, encoding="utf-8"):
        if not line.strip():
            continue
        cells = [c.strip() for c in line.split("|")]
        if len(cells) != 4 or not cells[2]:
            sys.exit("Dòng sai: " + line)
        root, root_vi, words, note = cells
        root = "" if root == "-" else root
        if root and not root_vi:
            sys.exit("Thiếu nghĩa gốc: " + line)
        f = {"root": root, "root_vi": root_vi if root else "", "note": note, "members": [member(w.strip()) for w in words.split(";") if w.strip()]}
        old = by_head.get(head(f))
        f = {"id": old["id"] if old else "", **f}
        if old:
            families[families.index(old)] = f
        else:
            families.append(f)
        by_head[head(f)] = f

# Mỗi từ trong kho chỉ thuộc một họ; cùng một gốc thì cùng nghĩa gốc.
seen, roots = {}, {}
for f in families:
    for m in f["members"]:
        if "id" in m:
            if m["id"] in seen:
                sys.exit(m["word"] + " có ở hai họ: " + seen[m["id"]] + " và " + head(f))
            seen[m["id"]] = head(f)
    if f["root"]:
        if roots.setdefault(f["root"], f["root_vi"]) != f["root_vi"]:
            sys.exit("Gốc " + f["root"] + " có hai nghĩa: " + roots[f["root"]] + " / " + f["root_vi"])

n = max([int(f["id"][1:]) for f in families if f["id"]] + [0])
for f in families:
    if not f["id"]:
        n += 1
        f["id"] = "f%03d" % n

with open(path + ".json", "w", encoding="utf-8") as fp:
    fp.write(json.dumps(families, ensure_ascii=False, indent=1))

buf = io.StringIO()
w = csv.writer(buf, lineterminator="\n")
w.writerow(["id", "root", "root_vi", "words", "note"])
for f in families:
    w.writerow([f["id"], f["root"], f["root_vi"], "; ".join(m["word"] + ("[" + m["pos"] + "]" if "pos" in m else "") for m in f["members"]), f["note"]])
with open(path + ".csv", "w", encoding="utf-8") as fp:
    fp.write(buf.getvalue())

print("Có", len(families), "họ,", len(seen), "từ trong kho thuộc một họ")
