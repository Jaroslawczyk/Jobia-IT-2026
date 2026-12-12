#!/usr/bin/env python3
"""
Пересчитывает pl.share (доля направления, %) и pl.waw (доля Варшавы) в js/data/roles.js
из js/data/vacancies.js:  python3 -I tools/vacancies/apply_shares.py

share = вакансии направления за весь срез / все вакансии без дублей × 100.
waw   = варшавские / все по направлению; у направлений с малой выборкой (< K вакансий)
        значение сдвигается к прежнему (сглаживание: (waw_n + K·prior) / (n + K)).
"""
import re, json, sys, os
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
vac = json.loads(re.search(r"const VAC = (\{.*\});", open(f"{root}/js/data/vacancies.js", encoding="utf8").read(), re.S).group(1))
total = sum(vac["total"]["pl"]); K = 20
p = f"{root}/js/data/roles.js"; s = open(p, encoding="utf8").read()
report = []
for rid, v in vac["roles"].items():
    n, w = sum(v["pl"]), sum(v["waw"])
    i = s.index(f'id: "{rid}"')
    j = s.index("pl: {", i)
    end = s.index("\n    },", j)          # конец блока pl
    blk = s[j:end]
    mw = re.search(r"waw: ([0-9.]+),", blk)
    prior = float(mw.group(1)) if mw else 0.43
    share = round(n / total * 100, 2)
    waw = round((w + K * prior) / (n + K), 3)
    blk2 = re.sub(r"share: [0-9.]+,", f"share: {share},", blk, count=1)
    blk2 = re.sub(r"waw: [0-9.]+,", f"waw: {waw},", blk2, count=1)
    s = s[:j] + blk2 + s[end:]
    report.append((rid, n, w, share, prior, waw))
open(p, "w", encoding="utf8").write(s)
for r in sorted(report, key=lambda r: -r[1]): print("%-14s n=%5d waw=%5d share=%6.2f%% waw %.3f -> %.3f" % r)
missing = [m for m in re.findall(r'^    id: "([\w-]+)"', s, re.M) if m not in vac["roles"]]
print("нет вакансий:", missing)
