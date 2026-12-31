/* =============================================================
   Модель истории и прогноза (2020 → 2030)
   -------------------------------------------------------------
   Берёт опубликованные точки и оценки из js/data/history.js и достраивает
   помесячные ряды для графиков. Ничего не «выдумывает» сверх HIST:
   до 2025-12 — опубликованные данные; от 2025-12 до 2026-12 — интерполяция, которая сходится
   с фактом декабря 2026; после 2026-12 — сценарии из HIST.flowFc / payFc, считаются от факта.

   HM.months          — ["2020-01", … "2030-12"]
   HM.nowIdx          — индекс последнего фактического месяца (2026-12)
   HM.flow(scen)      — относительный месячный поток, scen: 0 пессим. / 1 базовый / 2 оптим.
   HM.levels(i)       — [junior, mid, senior] в долях (сумма 1) на месяц i
   HM.pay(k, i, scen) — медиана вилки уровня k (0/1/2), zł
   HM.series(ent, mode) — готовые ряды по «сущности» (рынок, направление, технология);
                        mode: "base" — по текущим данным, "soft" / "hard" — умеренный / сильный ИИ (AIFC.modes)
   ============================================================= */

const HM = (() => {
  const months = [];
  for (let y = +HIST.from.slice(0, 4); y <= +HIST.to.slice(0, 4); y++)
    for (let m = 1; m <= 12; m++) months.push(`${y}-${String(m).padStart(2, "0")}`);
  const idx = ym => months.indexOf(ym);
  const nowIdx = idx(HIST.now);
  /* последний месяц с опубликованными данными (декабрь 2025): от него до nowIdx — интерполяция */
  const pubIdx = idx(HIST.pub);
  /* позиция середины года (июль) и дата → индекс */
  const mid = y => idx(`${y}-07`);

  /* монотонная кубическая интерполяция (PCHIP) по точкам [x, y] — не даёт «волн» между точками */
  function pchip(pts) {
    const n = pts.length, h = [], d = [], m = new Array(n).fill(0);
    for (let i = 0; i < n - 1; i++) { h[i] = pts[i + 1][0] - pts[i][0]; d[i] = (pts[i + 1][1] - pts[i][1]) / h[i]; }
    if (n > 2) {
      for (let i = 1; i < n - 1; i++) {
        if (d[i - 1] * d[i] <= 0) m[i] = 0;
        else { const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1]; m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); }
      }
      m[0] = d[0]; m[n - 1] = d[n - 2];
    } else m[0] = m[1] = d[0];
    return x => {
      if (x <= pts[0][0]) return pts[0][1] + m[0] * (x - pts[0][0]);
      if (x >= pts[n - 1][0]) return pts[n - 1][1] + m[n - 1] * (x - pts[n - 1][0]);
      let i = 0; while (x > pts[i + 1][0]) i++;
      const t = (x - pts[i][0]) / h[i], t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * pts[i][1] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * pts[i + 1][1] + (t3 - t2) * h[i] * m[i + 1];
    };
  }

  /* годовой поток по сценариям: факт/оценка до 2026, дальше рост из flowFc */
  const flowAnnual = scen => {
    const pts = HIST.flow.map(p => [mid(p.y), Math.log(p.v)]);
    let last = HIST.flow[HIST.flow.length - 1].v, y = HIST.flow[HIST.flow.length - 1].y;
    for (const fy of Object.keys(HIST.flowFc).map(Number).sort()) {
      last *= 1 + HIST.flowFc[fy][scen] / 100; y = fy; pts.push([mid(fy), Math.log(last)]);
    }
    return pchip(pts);
  };
  const _flow = [0, 1, 2].map(s => { const f = flowAnnual(s); return months.map((_, i) => Math.exp(f(i)) / 12); });

  /* вид каждого месяца: src / est / fc — по ближайшему годовому якорю */
  const kindAt = i => {
    if (i > nowIdx) return "fc";
    const y = +months[i].slice(0, 4), p = HIST.flow.find(q => q.y === y);
    return p ? p.k : "est";
  };
  const kinds = months.map((_, i) => kindAt(i));

  /* месячный поток модели на «сегодня» — точка привязки масштаба к нашим данным: в этот месяц
     модель выдаёт столько вакансий, сколько опубликовано за последние 30 дней (VAC.last30) */
  const refNow = _flow[1][nowIdx];

  /* доли уровней: линейно между годовыми точками, 2026-12 — измеренные, дальше сдвиг levelsFc */
  const lvAnch = HIST.levels.map(p => [mid(p.y), p.v.map(x => x / 100)]);
  function marketNowLevels() {
    const c = VAC.levels && VAC.levels.total, s = c ? c[0] + c[1] + c[2] : 0;
    return s ? c.map(x => x / s) : [0.05, 0.38, 0.57];
  }
  const lvNow = marketNowLevels();
  lvAnch.push([nowIdx, lvNow]);
  const norm = v => { const s = v[0] + v[1] + v[2]; return v.map(x => x / s); };
  function levels(i, mode) {
    let v;
    if (i <= lvAnch[0][0]) v = lvAnch[0][1];
    else if (i >= nowIdx) {
      const yrs = (i - nowIdx) / 12, d = AIFC.modes[mode] ? AIFC.modes[mode].levelsFc : HIST.levelsFc;
      v = lvNow.map((x, k) => Math.max(0.01, x + d[k] / 100 * yrs));
    } else {
      let j = 0; while (i > lvAnch[j + 1][0]) j++;
      const t = (i - lvAnch[j][0]) / (lvAnch[j + 1][0] - lvAnch[j][0]);
      v = lvAnch[j][1].map((x, k) => x + (lvAnch[j + 1][1][k] - x) * t);
    }
    return norm(v);
  }

  /* медианы вилок: линейно между якорями, после 2026-12 — сложный процент payFc (± сценарий) */
  const payAnch = HIST.pay.map(p => [idx(p.t), p.v]);
  function pay(k, i, scen, mode) {
    const a = payAnch, last = a[a.length - 1];
    if (i <= a[0][0]) return a[0][1][k];
    if (i >= last[0]) {
      const adj = [0.6, 1, 1.3][scen == null ? 1 : scen], g = (AIFC.modes[mode] ? AIFC.modes[mode].payFc : HIST.payFc)[k];
      return last[1][k] * Math.pow(1 + g * adj / 100, (i - last[0]) / 12);
    }
    let j = 0; while (i > a[j + 1][0]) j++;
    const t = (i - a[j][0]) / (a[j + 1][0] - a[j][0]);
    return a[j][1][k] + (a[j + 1][1][k] - a[j][1][k]) * t;
  }
  const payKind = i => {
    if (i > nowIdx) return "fc";
    const near = HIST.pay.filter(p => p.k === "src").some(p => Math.abs(idx(p.t) - i) <= 9);
    return near && i <= pubIdx ? "src" : "est";
  };

  /* множитель доли направления по годам (shareTrend) → по месяцам, линейно */
  function trendAt(id, i) {
    const tr = HIST.shareTrend[id];
    if (!tr) return 1;
    const ys = Object.keys(tr).filter(k => /^\d+$/.test(k)).map(Number).sort((a, b) => a - b);
    const pts = ys.map(y => [mid(y), tr[y]]);
    if (i <= pts[0][0]) return pts[0][1];
    if (i >= pts[pts.length - 1][0]) return pts[pts.length - 1][1];
    let j = 0; while (i > pts[j + 1][0]) j++;
    return pts[j][1] + (pts[j + 1][1] - pts[j][1]) * (i - pts[j][0]) / (pts[j + 1][0] - pts[j][0]);
  }

  /* ставка режима ИИ для исходной ставки r: положительные и отрицательные масштабируются по-разному
     (в пессимистичном режиме ещё и общий сдвиг вниз) */
  const modeRate = (r, mode) => { const m = AIFC.modes[mode]; return m ? (r >= 0 ? r * m.pos : r * m.neg) + m.shift : 0; };

  /* множитель роста от ИИ-сценария: ставка (% в год) накапливается по месяцам после «сегодня»,
     эффект нарастает по годам (ramp режима); dr — сдвиг ставки для границ коридора */
  function aiFactor(r, i, dr, mode) {
    const m = AIFC.modes[mode];
    if (i <= nowIdx || !m) return 1;
    const rate = modeRate(r, mode);
    let f = 1;
    for (let j = nowIdx + 1; j <= i; j++) {
      const y = +months[j].slice(0, 4), ramp = m.ramp[y] == null ? 1.5 : m.ramp[y];
      f *= Math.pow(Math.max(0.01, 1 + ((rate + (dr || 0)) * ramp) / 100), 1 / 12);
    }
    return f;
  }


  /* ряды для графика.
     ent  = { n30: вакансий за последние 30 дней (наши данные), real?: [..] — реальные числа по месяцам VAC.months,
              id?, lvl?: [j,m,s] — измеренные уровни,
              payNow?: [j,m,s] — зарплаты направления в 2026 (UoP), aiRate?: ставка ИИ-сценария, % в год,
              lk?: 0/1/2 — ряд только для этого уровня: n30 и real уже посчитаны по нему, а форма
                   кривой учитывает, как менялась доля уровня,
              aiMix?: [[вес, ставка], …] — для рынка в целом, trend?: false }
     mode = "base" (по текущим данным) | "soft" (умеренный ИИ) | "hard" (сильный ИИ, пессимистичный)
     Столбцы = новые вакансии в месяц: форма — модель, масштаб — «вакансий за последние 30 дней»
     (ent.n30); текущий месяц (нестрогий факт, месяц не закончен) = реальное число из списка. */
  function series(ent, mode) {
    mode = AIFC.modes[mode] ? mode : mode === "ai" ? "soft" : "base";
    const scale = ent.n30 / refNow;
    const trend = i => (ent.id && ent.trend !== false ? trendAt(ent.id, i) / trendAt(ent.id, nowIdx) : 1);
    const ai = (i, dr) => {
      if (mode === "base") return 1;
      if (ent.aiMix) { let w = 0, f = 0; for (const [wt, r] of ent.aiMix) { w += wt; f += wt * aiFactor(r, i, dr, mode); } return w ? f / w : 1; }
      return aiFactor(ent.aiRate || 0, i, dr, mode);
    };
    const bandDr = AIFC.modes[mode] ? AIFC.modes[mode].band : 0;
    const adjL = ent.lvl ? (() => { const s = ent.lvl[0] + ent.lvl[1] + ent.lvl[2]; return s ? ent.lvl.map((x, k) => (x / s) / lvNow[k]) : [1, 1, 1]; })() : [1, 1, 1];
    const share = i => norm(levels(i, mode).map((x, k) => x * adjL[k]));
    const lk = ent.lk, sh0 = lk != null ? share(nowIdx)[lk] : 0;
    const lvF = i => (sh0 ? share(i)[lk] / sh0 : 1);
    const mk = (scen, dr) => months.map((_, i) => _flow[scen][i] * scale * trend(i) * ai(i, dr) * lvF(i));
    const base = mk(1, 0), lo = mk(0, -bandDr), hi = mk(2, bandDr);
    /* реальные числа по месяцам публикации (то, что лежит в списке вакансий) */
    const real = months.map(() => null);
    if (ent.real) VAC.months.forEach((ym, k) => { const i = idx(ym); if (i >= 0) real[i] = ent.real[k]; });
    /* привязка к данным: до декабря 2025 — кривая модели (опубликованные годовые итоги);
       декабрь 2025 → декабрь 2026 — интерполяция между этими двумя точками (без «горба» над фактом);
       после декабря 2026 — прогноз растёт от факта декабря 2026, а не от модельной кривой */
    const A0 = base[pubIdx], A1 = real[nowIdx] > 0 ? real[nowIdx] : base[nowIdx];
    for (let i = pubIdx + 1; i < nowIdx; i++) {
      const t = (i - pubIdx) / (nowIdx - pubIdx);
      base[i] = lo[i] = hi[i] = A0 > 0 && A1 > 0 ? A0 * Math.pow(A1 / A0, t) : A0 + (A1 - A0) * t;
    }
    const m0 = [lo[nowIdx], base[nowIdx], hi[nowIdx]];
    for (let i = nowIdx + 1; i < months.length; i++) {
      lo[i] = m0[0] ? A1 * lo[i] / m0[0] : 0; base[i] = m0[1] ? A1 * base[i] / m0[1] : 0; hi[i] = m0[2] ? A1 * hi[i] / m0[2] : 0;
    }
    base[nowIdx] = lo[nowIdx] = hi[nowIdx] = real[nowIdx] != null ? real[nowIdx] : A1;
    const bars = [0, 1, 2].map(() => []);
    months.forEach((_, i) => {
      const sh = share(i);
      for (let k = 0; k < 3; k++) bars[k][i] = base[i] * sh[k];
    });
    const pn = ent.payNow;
    const payS = (k, i, sc) => { const m = pay(k, i, sc, mode), m0 = pay(k, nowIdx, 1, mode); return pn && pn[k] ? pn[k] * m / m0 : m; };
    return {
      months, nowIdx, mode, real, kinds: months.map((_, i) => (i === nowIdx && real[i] != null ? "fact" : kindAt(i))), payKinds: months.map((_, i) => payKind(i)),
      total: base, lo, hi,
      /* столбцы: стопка снизу вверх — senior, mid, junior */
      stacks: [2, 1, 0].map(k => ({ key: "lv" + k, lv: k, data: bars[k] })),
      pay: [0, 1, 2].map(k => months.map((_, i) => Math.round(payS(k, i, 1) / 10) * 10)),
      payLo: [0, 1, 2].map(k => months.map((_, i) => Math.round(payS(k, i, 0) / 10) * 10)),
      payHi: [0, 1, 2].map(k => months.map((_, i) => Math.round(payS(k, i, 2) / 10) * 10)),
      anchorsFlow: HIST.flow.filter(p => p.k === "src").map(p => mid(p.y)),
      anchorsPay: HIST.pay.filter(p => p.k === "src").map(p => idx(p.t)),
    };
  }

  /* рынок «по направлениям»: стопка — группы CATS, внутри считается каждое направление отдельно
     (со своим трендом доли и поправкой на риск ИИ в прогнозе); линии зарплат — по рынку.
     city — город из CITYVAC, lk — только один уровень (0/1/2; тогда и линия зарплат одна) */
  function seriesCats(mode, city, lk) {
    const mk = () => months.map(() => 0);
    const groups = CATS.map(c => ({ key: c.id, cat: c.id, data: mk() }));
    const tot = mk(), lo = mk(), hi = mk(), real = months.map(() => null);
    for (const r of ROLES) {
      const s = series(histEntRole(r, city, lk), mode), g = groups.find(x => x.cat === r.cat);
      months.forEach((_, i) => { g.data[i] += s.total[i]; tot[i] += s.total[i]; lo[i] += s.lo[i]; hi[i] += s.hi[i];
        if (s.real[i] != null) real[i] = (real[i] || 0) + s.real[i]; });
    }
    const m = series(histEntMarket(city), mode);
    return Object.assign({}, m, { total: tot, lo, hi, real, stacks: groups, payOnly: lk });
  }

  return { months, nowIdx, idx, series, seriesCats, modeRate, levels, pay, kinds, flow: s => _flow[s], refNow, mid };
})();
