#!/usr/bin/env python3
"""
Сборка js/data/cities.js — вакансии в разрезе «город × направление × уровень × месяц»
для графика рынка (фильтр по городам и вид «Направления по уровню»).

  python3 -I tools/vacancies/cities.py [js/data/offers.js]

Считает по готовому списку js/data/offers.js, поэтому числа на графике сходятся со списком
вакансий. build.py вызывает этот скрипт сам. Список городов — CITIES ниже; те же шаблоны
(rx) использует фильтр «город» режима «Вакансии», отдельно их нигде дублировать не нужно.
"""
import sys, os, re, json, datetime, unicodedata

# id, название, название по-русски, шаблон по городу без диакритики в нижнем регистре
CITIES = [
    ("waw", "Warszawa", "Варшава", None),                       # признак «в Варшаве» уже есть в строке
    ("remote", None, None, None),                               # режим работы, см. is_remote
    ("krk", "Kraków", "Краков", r"\b(krakow|cracow)\b"),
    ("wro", "Wrocław", "Вроцлав", r"\bwroclaw\b"),
    ("tri", "Trójmiasto", "Труймясто (Гданьск, Гдыня, Сопот)", r"\b(gdansk|gdynia|sopot|trojmiasto|tricity)\b"),
    ("poz", "Poznań", "Познань", r"\bpoznan\b"),
    ("kat", "Katowice", "Катовице", r"\bkatowice\b"),
    ("ldz", "Łódź", "Лодзь", r"\blodz\b"),
    ("lub", "Lublin", "Люблин", r"\blublin\b"),
    ("szc", "Szczecin", "Щецин", r"\bszczecin\b"),
    ("rze", "Rzeszów", "Жешув", r"\brzeszow\b"),
    ("byd", "Bydgoszcz", "Быдгощ", r"\bbydgoszcz\b"),
]
REMOTE_RX = r"\bzdaln|\bremote\b"      # запасной признак, если режим работы на странице не указан


def fold(s):
    s = unicodedata.normalize("NFKD", (s or "").lower().replace("ł", "l"))
    return "".join(c for c in s if not unicodedata.combining(c))


def build(offers_path):
    src = open(offers_path, encoding="utf8").read()
    off = json.loads(src[src.index("const OFFERS = ") + 15:].strip().rstrip(";"))
    since, asof = (datetime.date.fromisoformat(off[k]) for k in ("since", "asOf"))
    months, y, m = [], since.year, since.month
    while (y, m) <= (asof.year, asof.month):
        months.append(f"{y}-{m:02d}")
        y, m = (y + 1, 1) if m == 12 else (y, m + 1)
    n, d30 = len(months), (asof - since).days - 29
    remote_rx = re.compile(REMOTE_RX)
    city_ids = [[c[0] for c in CITIES if c[3] and re.search(c[3], fold(name))] for name in off["cities"]]
    # by[город][направление][уровень 0/1/2, 3 — не указан] = [по месяцам…, за последние 30 дней]
    by = {}
    for r in off["rows"]:
        ids = list(city_ids[r[3]])
        if r[5]: ids.append("waw")
        mode = r[9] if len(r) > 9 else -1
        if mode == 2 or (mode == -1 and remote_rx.search(fold(off["cities"][r[3]] + " " + r[6]))): ids.append("remote")
        mi = months.index((since + datetime.timedelta(days=r[0])).strftime("%Y-%m"))
        for c in ["all"] + (ids or ["other"]):
            cell = by.setdefault(c, {}).setdefault(off["roles"][r[1]], [0, 0, 0, 0])
            lv = r[4] if r[4] >= 0 else 3
            if cell[lv] == 0: cell[lv] = [0] * (n + 1)
            cell[lv][mi] += 1
            if r[0] >= d30: cell[lv][n] += 1
    out = os.path.join(os.path.dirname(os.path.abspath(offers_path)), "cities.js")
    js = {"asOf": off["asOf"], "months": months, "remoteRx": REMOTE_RX,
          "cities": [{"id": i, "n": nm, "ru": ru, "rx": rx} for i, nm, ru, rx in CITIES], "by": by}
    with open(out, "w", encoding="utf8") as f:
        f.write("/* =============================================================\n"
                "   CITYVAC — вакансии без дублей: город × направление × уровень × месяц.\n"
                "   ГЕНЕРИРУЕТСЯ tools/vacancies/cities.py из offers.js — руками не править.\n"
                "   cities — города фильтра (rx — шаблон по названию без диакритики);\n"
                "   by[город][направление] = [junior, mid, senior, уровень не указан], каждый —\n"
                "   [вакансий по месяцам months…, за последние 30 дней] или 0, если вакансий нет.\n"
                "   Вакансия в нескольких городах (или удалённая с городом) входит в каждый из них,\n"
                "   поэтому сумма по городам больше, чем all; other — город не из списка или не указан.\n"
                "   ============================================================= */\n")
        f.write("const CITYVAC = " + json.dumps(js, ensure_ascii=False, separators=(",", ":")) + ";\n")
    print("cities.js:", {c: sum(sum(x[:-1]) for v in d.values() for x in v if x) for c, d in by.items()}, os.path.getsize(out) // 1024, "КБ")


if __name__ == "__main__":
    build(sys.argv[1] if len(sys.argv) > 1 else "js/data/offers.js")
