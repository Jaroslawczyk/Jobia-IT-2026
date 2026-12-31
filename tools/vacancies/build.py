#!/usr/bin/env python3
"""
Сборка js/data/vacancies.js из выгрузки JobHunt.pl (offers.jsonl, см. crawl.py).

  python3 -I tools/vacancies/build.py <offers.jsonl> <as-of YYYY-MM-DD> [js/data/vacancies.js]

Шаги:
  1. берём только активные вакансии, опубликованные не раньше «as-of − 6 месяцев»;
  2. склеиваем дубли: одна и та же вакансия одной компании
     (компания + название + город) считается один раз, остаётся самая ранняя дата;
  3. относим вакансию к направлению атласа (classify.py);
  4. считаем по каждому направлению число вакансий по месяцам публикации — для
     всей Польши и для Варшавы, плюс 6 самых свежих вакансий направления.
"""
import sys, os, re, json, unicodedata, collections, datetime
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from classify import classify
from cities import build as build_cities
from pay import build as build_pay

src, asof = sys.argv[1], datetime.date.fromisoformat(sys.argv[2])
out = sys.argv[3] if len(sys.argv) > 3 else "js/data/vacancies.js"

def months_back(d, n):
    y, m = d.year, d.month - n
    while m <= 0: y, m = y - 1, m + 12
    return datetime.date(y, m, min(d.day, 28))
since = months_back(asof, 6)                      # граница «до полугода»
months = []
y, m = since.year, since.month
while (y, m) <= (asof.year, asof.month):
    months.append(f"{y}-{m:02d}"); m += 1
    if m > 12: y, m = y + 1, 1

def fold(s):
    s = unicodedata.normalize("NFKD", (s or "").lower().replace("ł", "l"))
    return "".join(c for c in s if not unicodedata.combining(c))
LEGAL = r"\b(sp|z|o|oo|s|a|sa|k|j|spolka|akcyjna|komandytowa|inc|ltd|llc|gmbh|ag|bv|plc|corp|co|polska|poland|pl|group|grupa|limited)\b"
def norm_company(c): return re.sub(r"\s+", " ", re.sub(LEGAL, " ", re.sub(r"[^a-z0-9 ]", " ", fold(c)))).strip()
def norm_title(t):
    t = fold(t)
    t = re.sub(r"\((?:[^)]*\b(?:m|f|d|w|k|x|she|he|they|all genders?|gender)\b[^)]*)\)", " ", t)   # (m/f/d), (she/he/they)
    t = re.sub(r"\b(m ?/ ?[fkwd]( ?/ ?[dxm])?|k ?/ ?m|\w*/ka|\w*/ka)\b", " ", t)
    t = re.sub(r"[#\[\(]?\b(ref|id|req|job)\b[ .:#-]*[\w-]+\]?", " ", t)
    t = re.sub(r"[^a-z0-9+#.]+", " ", t)
    return re.sub(r"\s+", " ", t).strip()
CITY_ALIAS = {"warsaw": "warszawa", "krakow": "krakow", "cracow": "krakow", "wroclaw": "wroclaw", "gdansk": "gdansk",
              "poznan": "poznan", "lodz": "lodz", "katowice": "katowice", "remote": "zdalnie", "zdalnie": "zdalnie",
              "zdalna": "zdalnie", "praca zdalna": "zdalnie", "szczecin": "szczecin", "lublin": "lublin"}
def cities(s):
    parts = [fold(p).strip() for p in re.split(r"[,/;|]", s or "") if p.strip()]
    return tuple(sorted({CITY_ALIAS.get(p, p) for p in parts})) or ("?",)


# технологии атласа (TECHS) → шаблон по навыкам и названию вакансии
TECH_RX = {k: re.compile(v, re.I) for k, v in {
  "JavaScript": r"\bjavascript\b|\bjs\b", "TypeScript": r"typescript", "Java": r"(?<![a-z])java(?!script)\b", "C# / .NET": r"\.net\b|\bc#|asp\.net",
  "Python": r"python", "Go": r"\bgolang\b|(?<![a-z])go(?![a-z])", "Rust": r"\brust\b", "C": r"(?<![a-z+#])c(?![a-z+#.])", "C++": r"c\+\+",
  "PHP": r"\bphp\b", "Kotlin": r"kotlin", "Swift": r"\bswift\b", "Dart / Flutter": r"flutter|\bdart\b", "Scala": r"\bscala\b", "Ruby": r"\bruby\b|rails",
  "SQL": r"\bsql\b|t-sql|pl/sql|mysql|postgres", "Solidity": r"solidity", "React": r"\breact(?!\s*native)|react\.js|reactjs", "Next.js": r"next\.?js",
  "Angular": r"angular", "Vue": r"\bvue", "Spring Boot": r"spring", "ASP.NET Core": r"asp\.net", "Django / FastAPI": r"django|fastapi|flask",
  "Node.js": r"node\.?js|nodejs|\bnode\b", "Laravel / Symfony": r"laravel|symfony", "Spark": r"\bspark|pyspark", "Kafka": r"kafka",
  "Airflow / dbt": r"airflow|\bdbt\b", "Snowflake / Databricks": r"snowflake|databricks", "Power BI": r"power ?bi", "PyTorch": r"pytorch|tensorflow",
  "LLM и RAG": r"\bllm|\brag\b|langchain|genai|generative", "Docker": r"docker", "Kubernetes": r"kubernetes|\bk8s\b", "Terraform": r"terraform",
  "AWS": r"\baws\b|amazon web", "Azure": r"azure", "Google Cloud": r"\bgcp\b|google cloud|bigquery", "Linux": r"linux", "PostgreSQL": r"postgres",
  "Oracle / MS SQL": r"oracle|ms sql|sql server|mssql", "MongoDB / Redis": r"mongo|redis", "Prometheus / Grafana": r"prometheus|grafana",
  "CI/CD (GitLab, GitHub Actions)": r"ci ?/ ?cd|gitlab|github actions|jenkins", "Git": r"\bgit\b|github|gitlab|bitbucket",
  "Playwright / Selenium": r"playwright|selenium|cypress", "Appium": r"appium", "k6 / JMeter": r"jmeter|\bk6\b|gatling|locust",
  "SIEM (Splunk, Sentinel)": r"siem|splunk|sentinel|qradar", "Burp Suite": r"burp|pentest|penetration", "Figma": r"figma", "Jira / Confluence": r"jira|confluence",
  "BPMN / UML": r"bpmn|\buml\b", "SAP": r"\bsap\b|s/4hana|\babap", "Power Platform": r"power (platform|apps|automate)", "UiPath": r"uipath|\brpa\b",
  "Unity": r"\bunity\b", "Unreal Engine": r"unreal", "ROS 2": r"\bros ?2?\b", "ПЛК (Siemens TIA)": r"\bplc\b|tia portal|siemens|scada",
  "FreeRTOS / Zephyr": r"freertos|zephyr|\brtos\b|embedded", "CAN / Modbus / MQTT": r"\bcan\b|modbus|mqtt", "OpenAPI / Swagger": r"swagger|openapi",
  "Markdown / Docs as code": r"markdown|docs as code|technical writ", "Active Directory / Entra ID": r"active directory|entra|azure ad|\bad\b",
  "Cisco / сети": r"cisco|ccna|ccnp|\bnetwork", "VMware / Proxmox": r"vmware|proxmox|hyper-v|virtualization", "ISTQB": r"istqb",
  "Scrum / Agile": r"scrum|agile|kanban", "NIS2 / DORA / GDPR": r"nis2|dora|gdpr|rodo|iso ?27001",
}.items()}

rows, stats = [], collections.Counter()
for line in open(src, encoding="utf8"):
    r = json.loads(line)
    if "gone" in r: stats["gone_404"] += 1; continue
    if not r.get("title") or not r.get("posted"): stats["no_data"] += 1; continue
    stats["parsed"] += 1
    if r.get("status") not in (None, "Aktywna"): stats["inactive"] += 1; continue
    d = datetime.date.fromisoformat(r["posted"][:10])
    if d < since: stats["older_than_6m"] += 1; continue
    if d > asof: stats["future"] += 1; continue
    r["_d"] = d; rows.append(r)
stats["fresh_before_dedup"] = len(rows)

seen = {}
for r in sorted(rows, key=lambda r: r["_d"]):          # самые ранние идут первыми и остаются
    key = (norm_company(r.get("company")), norm_title(r["title"]), cities(r.get("city")))
    if key in seen: stats["duplicates_removed"] += 1; seen[key]["_dups"] = seen[key].get("_dups", 0) + 1; continue
    seen[key] = r
uniq = list(seen.values())
# справка: сколько вакансий совпадают по компании+названию, но в разных городах (в счёт НЕ склеиваем)
ct = collections.Counter((norm_company(r.get("company")), norm_title(r["title"])) for r in uniq)
stats["same_company_title_other_city_kept"] = sum(v - 1 for v in ct.values() if v > 1)
stats["unique"] = len(uniq)

OFFER_ROWS = []   # полный список вакансий для js/data/offers.js
d30 = asof - datetime.timedelta(days=29)   # «последние 30 дней» — точка привязки масштаба графиков
L30 = {"total": [0, 0], "roles": collections.defaultdict(lambda: [0, 0]), "techs": {}}
ROLE = collections.defaultdict(lambda: {"pl": [0]*len(months), "waw": [0]*len(months), "fresh": [], "lvl": [0, 0, 0]})
TOTAL = {"pl": [0]*len(months), "waw": [0]*len(months)}
TECH = {k: {"pl": [0]*len(months), "waw": [0]*len(months)} for k in TECH_RX}
LVL_TOTAL = [0, 0, 0]
def level_of(r):
    m = re.search(r"Poziom: ([^.]+)\.", r.get("desc") or "")
    v = r.get("level") or (m.group(1).strip().lower() if m else "")
    return 0 if v in ("junior", "intern") else 1 if v == "regular" else 2 if v in ("senior", "lead", "expert", "manager") else None
for r in uniq:
    mi = months.index(r["_d"].strftime("%Y-%m"))
    waw = any(c in ("warszawa",) for c in cities(r.get("city")))
    role = classify(r["title"], r.get("skills"))
    OFFER_ROWS.append((r, role, waw, level_of(r)))
    if r["_d"] >= d30:
        L30["total"][0] += 1; L30["total"][1] += waw
        if role != "other": L30["roles"][role][0] += 1; L30["roles"][role][1] += waw
    TOTAL["pl"][mi] += 1; TOTAL["waw"][mi] += waw
    lv = level_of(r)
    if lv is not None: LVL_TOTAL[lv] += 1
    hay = (r.get("skills") or "") + " , " + r["title"]
    for tk, rx in TECH_RX.items():
        if rx.search(hay):
            TECH[tk]["pl"][mi] += 1; TECH[tk]["waw"][mi] += waw
            if r["_d"] >= d30: c = L30["techs"].setdefault(tk, [0, 0]); c[0] += 1; c[1] += waw
    if role == "other": stats["unclassified"] += 1; continue
    o = ROLE[role]; o["pl"][mi] += 1; o["waw"][mi] += waw
    if lv is not None: o["lvl"][lv] += 1
    o["fresh"].append((r["posted"], r["title"].strip(), (r.get("company") or "").strip(), (r.get("city") or "").strip(), r["url"].rsplit("/", 1)[-1], waw))

for o in ROLE.values():
    o["fresh"].sort(key=lambda x: x[0], reverse=True)
    o["fresh"] = [[f[1], f[2], f[3], f[0][:10], f[4]] for f in o["fresh"][:6]]

js = {
  "asOf": asof.isoformat(), "since": since.isoformat(), "months": months, "source": "JobHunt.pl",
  "stats": dict(stats), "total": TOTAL,
  "last30": {"since": d30.isoformat(), "total": L30["total"], "roles": dict(sorted(L30["roles"].items())), "techs": L30["techs"]},
  "levels": {"total": LVL_TOTAL, "roles": {k: v["lvl"] for k, v in sorted(ROLE.items())}},
  "techs": TECH,
  "roles": {k: {"pl": v["pl"], "waw": v["waw"], "fresh": v["fresh"]} for k, v in sorted(ROLE.items())},
}
with open(out, "w", encoding="utf8") as f:
    f.write("/* =============================================================\n"
            "   VAC — вакансии без дублей по месяцам публикации (JobHunt.pl)\n"
            "   Файл генерируется: tools/vacancies/build.py — руками не править.\n"
            "   months  — месяцы публикации (первый неполный: с даты since);\n"
            "   total / roles[id].pl|waw — число уникальных вакансий по месяцам\n"
            "   (вся Польша / Варшава); roles[id].fresh — самые свежие вакансии\n"
            "   [название, компания, город, дата, slug на jobhunt.pl/oferta/];\n"
            "   last30 — вакансии, опубликованные за последние 30 дней [вся Польша, Варшава]\n"
            "   (всего, по направлениям, по технологиям) — точка привязки масштаба графиков;\n"
            "   levels — число вакансий по уровням [junior+intern, mid, senior+lead]\n"
            "   (всего и по направлениям); techs[название] — вакансии с технологией\n"
            "   в навыках или названии, по месяцам.\n"
            "   ============================================================= */\n")
    f.write("const VAC = " + json.dumps(js, ensure_ascii=False, separators=(",", ":")) + ";\n")
# ---------- полный список вакансий: js/data/offers.js (грузится страницей лениво) ----------
offers_out = os.path.join(os.path.dirname(os.path.abspath(out)), "offers.js")
roles_idx = sorted({row[1] for row in OFFER_ROWS}); roles_idx = [x for x in roles_idx if x != "other"] + ["other"]
companies, cities = {}, {}
def intern(d, v): return d.setdefault(v, len(d))
rows = []
for r, role, waw, lv in sorted(OFFER_ROWS, key=lambda x: (x[0]["_d"], x[0]["title"]), reverse=True):
    rows.append([(r["_d"] - since).days, roles_idx.index(role), intern(companies, (r.get("company") or "").strip()),
                 intern(cities, (r.get("city") or "").strip()), -1 if lv is None else lv, int(waw),
                 r["title"].strip(), r["url"].rsplit("/", 1)[-1], r.get("_dups", 0),
                 {"office": 0, "hybrid": 1, "remote": 2}.get(r.get("mode"), -1)])
off = {"asOf": asof.isoformat(), "since": since.isoformat(), "roles": roles_idx,
       "companies": list(companies), "cities": list(cities), "rows": rows}
with open(offers_out, "w", encoding="utf8") as f:
    f.write("/* =============================================================\n"
            "   OFFERS — полный список вакансий без дублей (JobHunt.pl). ГЕНЕРИРУЕТСЯ\n"
            "   tools/vacancies/build.py, руками не править; страница грузит файл лениво\n"
            "   при открытии режима «Вакансии».\n"
            "   rows[i] = [дней от since, индекс в roles, индекс в companies, индекс в cities,\n"
            "              уровень (0 junior / 1 mid / 2 senior / -1 нет), в Варшаве (0/1),\n"
            "              название, slug на jobhunt.pl/oferta/, склеено дублей,\n"
            "              режим работы (0 офис / 1 гибрид / 2 удалённо / -1 нет)]; сначала новые.\n"
            "   ============================================================= */\n")
    f.write("const OFFERS = " + json.dumps(off, ensure_ascii=False, separators=(",", ":")) + ";\n")
print("offers.js:", len(rows), "строк,", os.path.getsize(offers_out) // 1024, "КБ")
build_pay([(r, role, waw, lv) for r, role, waw, lv in OFFER_ROWS], TECH_RX, asof,
          os.path.join(os.path.dirname(os.path.abspath(out)), "pay.js"))   # js/data/pay.js — вилки
build_cities(offers_out)   # js/data/cities.js — город × направление × уровень
print(json.dumps(stats, indent=1, ensure_ascii=False))
