# Bảng chính tả Anh → Mỹ cho lộ trình Giao tiếp: data/us-spelling.json { "colour": "color", "organised": "organized", ... }.
# Chỉ đổi chính tả của cùng một từ. Từ khác hẳn (petrol / gas, flat / apartment) là mục riêng của Giao tiếp, không nằm ở đây.
# Quét mọi chữ trong kho (từ, cụm, câu ví dụ, cách dùng) rồi đổi theo quy tắc; chỉ giữ các dạng có thật trong kho.
# Chạy lại sau khi thêm dữ liệu: python3 scripts/us-spelling.py
import json, re

texts = []
for name, keys in (("vocab", ("word", "example_en", "usage")), ("phrases", ("phrase", "example_en", "example2_en", "example3_en")), ("talk", ("text", "example_en", "example2_en", "example3_en", "usage"))):
    for x in json.load(open("data/" + name + ".json", encoding="utf-8")):
        texts += [x.get(k) or "" for k in keys]
words = {w.lower() for t in texts for w in re.findall(r"[A-Za-z]+", t)}

# Đuôi -ise / -isation → -ize / -ization, trừ các từ Mỹ cũng viết -ise.
KEEP_ISE = set("advertise advise arise liaise chastise circumcise comprise compromise concise demise despise devise disguise enterprise excise exercise expertise franchise improvise incise merchandise otherwise paradise poise praise precise premise promise raise reprise revise rise supervise surmise surprise televise treatise wise noise cruise bruise anise valise".split())
# -our → -or (và dạng ghép).
OUR = "colour favour flavour honour humour labour neighbour behaviour harbour rumour vapour odour savour endeavour vigour armour parlour clamour candour rigour splendour tumour valour".split()
# -re → -er.
RE = {"centre": "center", "theatre": "theater", "metre": "meter", "litre": "liter", "fibre": "fiber", "calibre": "caliber", "sombre": "somber", "spectre": "specter", "lustre": "luster", "meagre": "meager", "kilometre": "kilometer", "centimetre": "centimeter", "millimetre": "millimeter"}
# Phụ âm l đôi, và một số từ riêng lẻ.
ONE = {
    "travelled": "traveled", "travelling": "traveling", "traveller": "traveler", "travellers": "travelers",
    "cancelled": "canceled", "cancelling": "canceling", "labelled": "labeled", "labelling": "labeling", "modelling": "modeling", "modelled": "modeled",
    "fuelled": "fueled", "fuelling": "fueling", "counsellor": "counselor", "counsellors": "counselors", "counselling": "counseling", "jewellery": "jewelry",
    "signalled": "signaled", "signalling": "signaling", "quarrelled": "quarreled", "levelled": "leveled", "marvellous": "marvelous", "dialled": "dialed", "dialling": "dialing",
    "enrol": "enroll", "enrolment": "enrollment", "fulfil": "fulfill", "fulfilment": "fulfillment", "skilful": "skillful", "wilful": "willful", "instalment": "installment",
    "licence": "license", "licences": "licenses", "defence": "defense", "defences": "defenses", "offence": "offense", "offences": "offenses", "pretence": "pretense",
    "catalogue": "catalog", "catalogues": "catalogs", "analogue": "analog", "programme": "program", "programmes": "programs",
    "grey": "gray", "tyre": "tire", "tyres": "tires", "mould": "mold", "plough": "plow", "ageing": "aging", "judgement": "judgment", "judgements": "judgments",
    "acknowledgement": "acknowledgment", "pyjamas": "pajamas", "cosy": "cozy", "sceptical": "skeptical", "sceptic": "skeptic", "paediatric": "pediatric",
    "anaemia": "anemia", "encyclopaedia": "encyclopedia", "manoeuvre": "maneuver", "draught": "draft", "storey": "story", "storeys": "stories",
    "analyse": "analyze", "analysed": "analyzed", "analyses": "analyzes", "analysing": "analyzing", "paralyse": "paralyze", "paralysed": "paralyzed", "catalyse": "catalyze",
    "practise": "practice", "practised": "practiced", "practises": "practices", "practising": "practicing", "aluminium": "aluminum", "moustache": "mustache",
    "doughnut": "donut", "axe": "ax", "cheque": "check", "cheques": "checks", "kerb": "curb", "mum": "mom", "mums": "moms", "aeroplane": "airplane", "aeroplanes": "airplanes",
}
out = {}
for w in words:
    m = re.fullmatch(r"(\w+?)is(e|ed|es|ing|ation|ations|er|ers)", w)
    if m and len(m.group(1)) >= 3 and (m.group(1) + "ise") not in KEEP_ISE and not any(w.endswith(k) or (m.group(1) + "ise").endswith(k) for k in KEEP_ISE):
        out[w] = m.group(1) + "iz" + m.group(2)
    for o in OUR:
        if w.startswith(o): out[w] = o[:-3] + "or" + w[len(o):] # favourite → favorite
    for uk, us in RE.items():
        if w == uk or w == uk + "s": out[w] = us + w[len(uk):]
    if w in ONE: out[w] = ONE[w]
# Từ không đổi nghĩa theo đuôi -is… (vd. "promised", "wiser", "noises") đã loại ở trên; các trường hợp còn sót thêm vào đây.
for bad in ("raiser", "riser", "poised"):
    out.pop(bad, None)
out = dict(sorted(out.items()))
with open("data/us-spelling.json", "w", encoding="utf-8") as f:
    f.write(json.dumps(out, ensure_ascii=False, indent=1))
print(len(out), "dạng chữ:", ", ".join(k + "→" + v for k, v in list(out.items())))
