/* =============================================================
   Сборка данных
   Подмешивает к каждому направлению из ROLES дополнительные объекты:
   EXTRA (языки, сертификаты…), AI (риск ИИ), TOOLS (железо),
   TRACKS (ветки), FW (фреймворки).
   Должен выполняться ПОСЛЕ загрузки всех файлов js/data/*.
   ============================================================= */

ROLES.forEach(r => { Object.assign(r, EXTRA[r.id] || {});
  r.ai = AI[r.id]; r.toolsNeed = TOOLS[r.id]; r.tracks = (TRACKS[r.id] && TRACKS[r.id].items) ? TRACKS[r.id] : null;
  r.fw = FW[r.id] || null; });

/* Вилки: где в объявлениях JobHunt набралось не меньше PAY.minN вилок, берём их медиану;
   остальные ячейки остаются из roles.js (отчёты за 2025 год) и помечены в r.pl.old["jun0"] и т.п.
   (0 — UoP, 1 — B2B). r.pl.rng["jun0"] = [нижняя, верхняя, число вилок]. */
ROLES.forEach(r => {
  const pl = r.pl, p = PAY.roles[r.id]; pl.old = {}; pl.rng = {};
  let fresh = 0;
  for (const k of ["jun", "mid", "sen"]) {
    const base = pl[k] || [null, null];
    pl[k] = [0, 1].map(i => {
      const c = p && p[k][i];
      if (c) { pl.rng[k + i] = c.slice(1); fresh++; return c[0]; }
      if (base[i] != null) pl.old[k + i] = true;
      return base[i];
    });
  }
  for (const k of ["avg", "max"]) {
    const base = pl[k] || [null, null];
    pl[k] = [0, 1].map(i => { const v = p && p[k][i]; if (v) return v; if (base[i] != null) pl.old[k + i] = true; return base[i]; });
  }
  if (fresh) { pl.src = "jh"; pl.approxOld = pl.approx; delete pl.approx; }
});
