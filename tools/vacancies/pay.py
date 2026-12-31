"""
js/data/pay.js — вилки по направлениям и технологиям из объявлений JobHunt.pl.
Вызывается из build.py: берёт те же вакансии без дублей и ту же разметку направлений и технологий.

Для каждой ячейки (направление × уровень × договор) — медиана середины вилки и медианы нижней
и верхней границ. UoP — брутто, B2B — нетто на фактуре без VAT, zł в месяц (часовые ставки портал
пересчитывает сам: 168 часов). Меньше MIN_N вилок — ячейка пустая: сайт оставляет прежнее значение
из roles.js и помечает его.
"""
import json, os, collections
from statistics import median

MIN_N = 15
CONTRACT = {"permanent": 0, "b2b": 1, "b": 1}      # остальные (zlecenie, any…) не берём: непонятно, брутто это или нетто
LEVELS = ("jun", "mid", "sen")


def rng(r):
    """(нижняя, верхняя) граница в zł/мес. или None, если вилки нет или она явно ошибочная"""
    v = ((r.get("sal") or {}).get("value") or {})
    lo, hi = v.get("minValue"), v.get("maxValue")
    if r.get("anomaly") or not lo or not hi: return None
    if (r.get("sal") or {}).get("currency") != "PLN" or v.get("unitText") != "MONTH": return None
    if lo < 3000 or hi > 100000 or hi < lo or hi > lo * 4: return None
    return lo, hi


def cell(xs):
    if len(xs) < MIN_N: return None
    r = lambda v: int(round(v / 10) * 10)
    return [r(median((a + b) / 2 for a, b in xs)), r(median(a for a, _ in xs)), r(median(b for _, b in xs)), len(xs)]


def build(rows, tech_rx, asof, out):
    role, waw, allr, tech, mkt = (collections.defaultdict(list) for _ in range(5))
    used = 0
    for r, rid, is_waw, lv in rows:
        x, c = rng(r), CONTRACT.get(r.get("contract"))
        if x is None or c is None: continue
        used += 1
        if lv is not None:
            mkt[lv, c].append(x)
            role[rid, lv, c].append(x)
            if is_waw: waw[rid, lv, c].append(x)
        allr[rid, c].append(x)
        hay = (r.get("skills") or "") + " , " + r["title"]
        for name, rx in tech_rx.items():
            if rx.search(hay):
                tech[name, c].append(x)
                if lv == 2 and c == 1: tech[name, 2].append(x)
    def by_level(d, rid): return {k: [cell(d[rid, i, c]) for c in (0, 1)] for i, k in enumerate(LEVELS)}
    roles = {}
    for rid in sorted({row[1] for row in rows} - {"other"}):
        roles[rid] = by_level(role, rid)
        # средняя середина вилки и самая высокая верхняя граница по всем уровням
        roles[rid]["avg"] = [round(sum(a + b for a, b in v) / 2 / len(v) / 10) * 10 if len(v) >= MIN_N else None
                             for v in (allr[rid, 0], allr[rid, 1])]
        roles[rid]["max"] = [int(round(max(b for _, b in v) / 10) * 10) if len(v) >= MIN_N else None for v in (allr[rid, 0], allr[rid, 1])]
        roles[rid]["waw"] = by_level(waw, rid)
    js = {"asOf": asof.isoformat(), "minN": MIN_N, "n": used,
          "market": {k: [cell(mkt[i, c]) for c in (0, 1)] for i, k in enumerate(LEVELS)},
          "roles": roles, "techs": {n: [cell(tech[n, c]) for c in (0, 1, 2)] for n in tech_rx}}
    with open(out, "w", encoding="utf8") as f:
        f.write("/* =============================================================\n"
                "   PAY — вилки из объявлений JobHunt.pl. ГЕНЕРИРУЕТСЯ tools/vacancies/pay.py\n"
                "   (вызывается из build.py), руками не править.\n"
                "   Ячейка = [медиана середины вилки, медиана нижней границы, медиана верхней, число вилок]\n"
                "   или null, если вилок меньше minN. Пары — [UoP брутто, B2B нетто без VAT], zł в месяц.\n"
                "   market[уровень]; roles[id][уровень], .avg, .max, .waw[уровень] (только Варшава);\n"
                "   techs[название] = [UoP, B2B, B2B только senior]; первые две — по всем уровням вместе.\n"
                "   ============================================================= */\n")
        f.write("const PAY = " + json.dumps(js, ensure_ascii=False, separators=(",", ":")) + ";\n")
    print("pay.js:", used, "вилок,", os.path.getsize(out) // 1024, "КБ")
