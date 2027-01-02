/* =============================================================
   Интерактивный график «как в трейдинге» (чистый SVG, без библиотек)
   -------------------------------------------------------------
   mountChart(el, S, opts) рисует в контейнер el ряды S (их строит HM.series / HM.seriesCats):
     • столбцы — новые вакансии в месяц, стопкой (по уровням junior / mid / senior
       или по группам направлений);
     • линии — медианы вилок по уровням (правая ось, в выбранной валюте);
     • коридор прогноза (пессимистичный ↔ оптимистичный сценарий) после «сегодня»;
     • точки-маркеры — опубликованные данные; остальное — оценка и прогноз (см. легенду);
     • окно по датам: кнопки 6 мес / 1 год / 3 года / 5 лет / 2020–26 / прогноз / всё,
       колесо мыши — масштаб, перетаскивание — сдвиг, ползунок-навигатор внизу.
   opts — { note: пояснение под графиком (HTML), label: подпись для скринридера,
            sections: true — сам график тоже в сворачиваемой секции, between: HTML между графиком и
            секциями «сценарий ИИ» и «как посчитано»,
            view: объект, в котором окно дат переживает пересоздание графика }.
   S.payOnly — показывать линию зарплат только этого уровня (0/1/2).
   Вход для рядов: histEntMarket / histEntRole / histEntTech (внизу файла).
   ============================================================= */

const CH_LV = [{ k: "jun", color: "#7CF08A" }, { k: "mid", color: "#4DE8FF" }, { k: "sen", color: "#FF5C9A" }];
const CH_CAT_COLORS = { dev: "#4DE8FF", data: "#7CF08A", infra: "#FFC65C", sec: "#FF5C9A", qa: "#9BB4FF", prod: "#C79BFF", biz: "#FF9A6C" };

function mountChart(el, build, opts) {
  opts = opts || {};
  /* build(mode) → ряды; mode — «по текущим данным» (base) или «с перспективой ИИ» (ai), общий для всех графиков */
  let S = build(state.fcMode), stacks, byLv;
  const N = S.months.length, last = N - 1, now = S.nowIdx;
  const mkStacks = () => S.stacks.map(s => s.lv != null
    ? Object.assign({}, s, { color: CH_LV[s.lv].color, label: t("ch_" + CH_LV[s.lv].k) })
    : Object.assign({}, s, { color: CH_CAT_COLORS[s.cat] || C.dim, label: catName(s.cat) }));
  stacks = mkStacks(); byLv = S.stacks[0].lv != null;
  const st = { a: 0, b: last, vac: true, pay: true, sk: stacks.map(() => true), pk: [true, true, true], hover: null, preset: "all" };
  if (opts.view && opts.view.b != null) Object.assign(st, { a: opts.view.a, b: opts.view.b, preset: opts.view.preset });
  const PRESETS = [["6m", "ch_6m", [now - 5, now]], ["1y", "ch_1y", [now - 11, now]], ["3y", "ch_3y", [now - 35, now]],
    ["5y", "ch_5y", [now - 59, now]], ["hist", "ch_hist", [0, now]], ["fc", "ch_fc_r", [now - 11, last]], ["all", "ch_all", [0, last]]];
  const W0 = () => Math.max(300, Math.min(el.clientWidth || 760, 1100));
  const ml = 50, mr = 58, mt = 14, mb = 26, H = 300, NH = 54;
  const KIND = { src: "ch_src", est: "ch_est", fc: "ch_fc", fact: "ch_fact" };
  const mlabel = (i, withYear) => {
    const [y, m] = S.months[i].split("-");
    const mm = new Date(Date.UTC(+y, +m - 1, 15)).toLocaleDateString(state.lang === "ru" ? "ru-RU" : state.lang, { month: "short", timeZone: "UTC" }).replace(".", "");
    return withYear ? `${mm} ${y}` : mm;
  };
  const nice = (max, n) => { const raw = max / n, p = Math.pow(10, Math.floor(Math.log10(raw || 1))), f = raw / p;
    const s = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; return { step: s, max: Math.ceil(max / s - 1e-9) * s }; };
  const short = v => v >= 1000 ? (Math.round(v / 100) / 10).toLocaleString(state.lang) + "k" : v < 10 ? String(Math.round(v * 10) / 10) : String(Math.round(v));
  const rate = () => (typeof curObj === "function" ? curObj().rate || 1 : 1);
  /* линия зарплат уровня k показывается: в режиме «уровни» — вместе со стопкой того же уровня */
  const payOn = k => st.pay && (S.payOnly == null || S.payOnly === k) && (byLv ? st.sk[stacks.findIndex(s => s.lv === k)] : st.pk[k]);
  const stackTop = i => stacks.reduce((s, x, j) => s + (st.sk[j] ? x.data[i] : 0), 0);
  const fcRatio = i => (i > now && S.total[i] ? [S.lo[i] / S.total[i], S.hi[i] / S.total[i]] : [1, 1]);

  function draw() {
    const W = W0(), pw = W - ml - mr, ph = H - mt - mb;
    const a = Math.round(st.a), b = Math.round(st.b), n = b - a + 1, step = pw / n;
    const X = i => ml + (i - a + 0.5) * step;
    let vmax = 0, pmax = 0;
    for (let i = a; i <= b; i++) {
      vmax = Math.max(vmax, stackTop(i) * fcRatio(i)[1]);
      for (let k = 0; k < 3; k++) if (payOn(k)) pmax = Math.max(pmax, S.payHi[k][i]);
    }
    if (!st.vac) vmax = 1; if (!pmax) pmax = 1;
    const ny = nice(vmax * 1.06 || 1, 5), py = nice(pmax * 1.06, 5);
    const Yv = v => mt + ph - (v / ny.max) * ph, Yp = v => mt + ph - (v / py.max) * ph;
    let g = "";
    for (let v = 0; v <= ny.max + 1e-9; v += ny.step) {
      g += `<line x1="${ml}" x2="${W - mr}" y1="${Yv(v)}" y2="${Yv(v)}" class="ch-grid"/>` + (st.vac ? `<text x="${ml - 6}" y="${Yv(v) + 4}" text-anchor="end" class="ch-ax">${short(v)}</text>` : "");
    }
    if (st.pay) for (let v = 0; v <= py.max + 1e-9; v += py.step) g += `<text x="${W - mr + 6}" y="${Yp(v) + 4}" class="ch-ax ch-axr">${short(v * rate())}</text>`;
    let every = n <= 14 ? 1 : n <= 40 ? 3 : n <= 90 ? 6 : 12;
    while (every * step < 46 && every < 24) every = every === 1 ? 3 : every === 3 ? 6 : every === 6 ? 12 : 24;   // на узком экране подписи реже
    for (let i = a; i <= b; i++) {
      const m = +S.months[i].slice(5);
      if (every >= 12 ? m === 1 && (every === 12 || +S.months[i].slice(0, 4) % 2 === 0) : (m - 1) % every === 0) {
        const x = X(i) - step / 2;
        g += `<line x1="${x}" x2="${x}" y1="${mt + ph}" y2="${mt + ph + 4}" class="ch-tick"/><text x="${x + 3}" y="${H - 8}" class="ch-ax">${every >= 12 ? S.months[i].slice(0, 4) : (m === 1 || i === a ? mlabel(i, true) : mlabel(i))}</text>`;
      }
    }
    if (b > now) {
      const x0 = Math.max(ml, X(Math.max(a, now + 1)) - step / 2);
      g += `<rect x="${x0}" y="${mt}" width="${W - mr - x0}" height="${ph}" class="ch-fcz ${S.mode}"/><text x="${x0 + 6}" y="${mt + 12}" class="ch-lab">${t("ch_fc")}${S.mode !== "base" ? " · " + t("fc_" + S.mode + "_s") : ""}</text>`;
    }
    if (now >= a && now <= b) g += `<line x1="${X(now) + step / 2}" x2="${X(now) + step / 2}" y1="${mt}" y2="${mt + ph}" class="ch-now"/><text x="${X(now) + step / 2 - 4}" y="${mt + 12}" text-anchor="end" class="ch-lab">${t("ch_today")}</text>`;
    if (st.vac) {
      const bw = Math.max(1, step * 0.78);
      for (let i = a; i <= b; i++) {
        let acc = 0; const kd = S.kinds[i], op = kd === "src" || kd === "fact" ? 1 : kd === "est" ? 0.6 : 0.32;
        stacks.forEach((s, j) => { if (!st.sk[j]) return;
          const v = s.data[i], y1 = Yv(acc + v), y0 = Yv(acc); acc += v;
          g += `<rect x="${X(i) - bw / 2}" y="${y1}" width="${bw}" height="${Math.max(0, y0 - y1)}" fill="${s.color}" opacity="${op}"${kd === "fc" ? ` stroke="${s.color}" stroke-dasharray="2 2"` : ""}/>`; });
      }
      if (b > now) {
        const up = [], dn = [];
        for (let i = Math.max(a, now); i <= b; i++) { const top = stackTop(i), [lo, hi] = fcRatio(i); up.push(`${X(i)},${Yv(top * hi)}`); dn.unshift(`${X(i)},${Yv(top * lo)}`); }
        if (up.length > 1) g += `<polygon points="${up.concat(dn).join(" ")}" class="ch-band"/>`;
      }
      for (const i of S.anchorsFlow) if (i >= a && i <= b) g += `<circle cx="${X(i)}" cy="${Yv(stackTop(i)) - 7}" r="3.2" class="ch-dot"/>`;
    }
    for (let k = 0; k < 3; k++) if (payOn(k)) {
      const c = CH_LV[k].color, path = (from, to, dash) => { if (to <= from) return ""; let d = ""; for (let i = from; i <= to; i++) d += (i === from ? "M" : "L") + X(i) + "," + Yp(S.pay[k][i]);
        return `<path d="${d}" fill="none" stroke="${c}" stroke-width="2"${dash ? ` stroke-dasharray="${dash}"` : ""}/>`; };
      const lo = a, hi = Math.min(b, now);
      let i = lo; while (i <= hi) { const kd = S.payKinds[i]; let j = i; while (j + 1 <= hi && S.payKinds[j + 1] === kd) j++; g += path(i, Math.min(j + 1, hi), kd === "src" ? "" : "2 3"); i = j + 1; }
      if (b > now) {
        const f = Math.max(a, now); g += path(f, b, "6 4");
        let d = ""; for (let q = f; q <= b; q++) d += (q === f ? "M" : "L") + X(q) + "," + Yp(S.payHi[k][q]);
        for (let q = b; q >= f; q--) d += "L" + X(q) + "," + Yp(S.payLo[k][q]); g += `<path d="${d}Z" fill="${c}" opacity=".10"/>`;
      }
      for (const q of S.anchorsPay) if (q >= a && q <= b) g += `<circle cx="${X(q)}" cy="${Yp(S.pay[k][q])}" r="3.6" class="ch-dot" stroke="${c}"/>`;
    }
    if (st.hover != null && st.hover >= a && st.hover <= b) g += `<line x1="${X(st.hover)}" x2="${X(st.hover)}" y1="${mt}" y2="${mt + ph}" class="ch-cross"/>`;
    return `<svg class="ch-svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" data-pw="${pw}" role="img" aria-label="${esc(opts.label || "")}">${g}</svg>`;
  }

  function drawNav() {
    const W = W0(), pw = W - ml - mr, step = pw / N, mx = Math.max(...S.hi, 1);
    const X = i => ml + (i + 0.5) * step, Y = v => NH - 6 - (v / mx) * (NH - 12);
    let d = `M${X(0)},${NH - 6}`; for (let i = 0; i < N; i++) d += `L${X(i)},${Y(S.total[i])}`; d += `L${X(N - 1)},${NH - 6}Z`;
    const x1 = ml + st.a * step, x2 = ml + (st.b + 1) * step;
    let yrs = ""; for (let i = 0; i < N; i += 12) yrs += `<text x="${ml + i * step + 2}" y="${NH - 1}" class="ch-ax ch-nav-y">${S.months[i].slice(2, 4)}</text>`;
    return `<svg class="ch-nav" viewBox="0 0 ${W} ${NH}" width="${W}" height="${NH}" data-pw="${pw}">
      <path d="${d}" class="ch-navarea"/>${yrs}
      <line x1="${ml + (now + 1) * step}" x2="${ml + (now + 1) * step}" y1="0" y2="${NH - 8}" class="ch-now"/>
      <rect x="${x1}" y="1" width="${Math.max(6, x2 - x1)}" height="${NH - 10}" class="ch-win" data-nav="move"/>
      <rect x="${x1 - 4}" y="1" width="8" height="${NH - 10}" class="ch-handle" data-nav="l"/>
      <rect x="${x2 - 4}" y="1" width="8" height="${NH - 10}" class="ch-handle" data-nav="r"/></svg>`;
  }

  const chip = (key, label, color, on, line) => `<button type="button" class="ch-chip ${on ? "on" : ""}${line ? " ch-chip--line" : ""}" data-tg="${key}" style="--c:${color}">${label}</button>`;
  const legend = () => `<div class="ch-legend">${chip("vac", t("ch_vac"), "#E8F0FC", st.vac)}` +
    stacks.map((s, j) => chip("s" + j, esc(s.label), s.color, st.sk[j])).join("") +
    chip("pay", t("ch_pay"), "#FFC65C", st.pay, true) +
    (byLv || S.payOnly != null ? "" : CH_LV.map((l, k) => chip("p" + k, t("ch_" + l.k), l.color, st.pk[k], true)).join("")) + `</div>`;
  const modeHtml = () => `<div class="ch-mode" role="group"><span>${t("fc_mode")}:</span>` +
    [["base", "fc_base"], ["soft", "fc_soft"], ["hard", "fc_hard"]].map(([v, k]) => `<button type="button" class="ch-pre ${S.mode === v ? "on" : ""} fm-${v}" data-fm="${v}">${t(k)}</button>`).join("") + `</div>`;
  const presetsHtml = () => `<div class="ch-presets" role="group">` + PRESETS.map(([id, key]) => `<button type="button" class="ch-pre ${st.preset === id ? "on" : ""}" data-pre="${id}">${t(key)}</button>`).join("") +
    `<span class="ch-range">${mlabel(Math.round(st.a), true)} — ${mlabel(Math.round(st.b), true)}</span></div>`;
  const keyHtml = () => `<div class="ch-key"><span><i class="ch-k-src"></i>${t("ch_src")}</span><span><i class="ch-k-est"></i>${t("ch_est")}</span><span><i class="ch-k-fc"></i>${t("ch_fc")}</span></div>`;

  function render() {
    const chart = `<div class="ch-in">${modeHtml()}${presetsHtml()}<div class="ch-main">${draw()}<div class="ch-tip" hidden></div></div>${drawNav()}${legend()}${keyHtml()}</div>`;
    el.innerHTML = `<div class="ch">${opts.sections ? section("chart", t("sec_chart"), "", chart) : chart}${opts.between || ""}${S.mode !== "base" && opts.aiPanel ? section("ai", t("ai_head_" + S.mode), "", opts.aiPanel(S.mode), "ch-ai " + S.mode) : ""}${opts.note ? section("note", t("sec_note"), "", `<div class="fine ch-note">${typeof opts.note === "function" ? opts.note(S.mode) : opts.note}</div>`) : ""}</div>`;
  }
  const redrawMain = () => { const w = el.querySelector(".ch-main"); if (!w) return; const tmp = document.createElement("div"); tmp.innerHTML = draw(); w.querySelector("svg").replaceWith(tmp.firstChild); };

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  function setWin(a, b, pre) {
    a = Math.round(a); b = Math.round(b);
    if (b - a < 5) { const c = (a + b) / 2; a = Math.round(c - 2.5); b = a + 5; }
    if (a < 0) { b -= a; a = 0; } if (b > last) { a -= b - last; b = last; }
    st.a = Math.max(0, a); st.b = Math.min(last, b); st.preset = pre || null; st.hover = null;
    if (opts.view) Object.assign(opts.view, { a: st.a, b: st.b, preset: st.preset });
    render();
  }
  const localX = (svg, clientX) => { const r = svg.getBoundingClientRect(); return (clientX - r.left) * (svg.viewBox.baseVal.width / r.width); };
  const idxAt = (svg, clientX) => { const a = Math.round(st.a), b = Math.round(st.b); return clamp(a + Math.floor((localX(svg, clientX) - ml) / (+svg.dataset.pw / (b - a + 1))), a, b); };

  function tip(i, clientX) {
    const box = el.querySelector(".ch-tip"), main = el.querySelector(".ch-main"); if (!box) return;
    const kd = S.kinds[i];
    const vrows = st.vac ? stacks.map((s, j) => st.sk[j] ? `<tr><td><i style="background:${s.color}"></i>${esc(s.label)}</td><td>${fmt(s.data[i])}</td></tr>` : "").reverse().join("") : "";
    const prow = st.pay ? [2, 1, 0].filter(payOn).map(k => `<tr><td><i style="background:${CH_LV[k].color}"></i>${t("ch_" + CH_LV[k].k)}</td><td>${money(S.pay[k][i])}</td></tr>`).join("") : "";
    const tot = stackTop(i), [lo, hi] = fcRatio(i);
    box.innerHTML = `<b>${mlabel(i, true)}</b> <em class="ch-tag ch-tag-${kd}">${t(KIND[kd])}</em>` +
      (vrows ? `<table>${vrows}</table><div class="ch-tip-s">${t("ch_total")}: <b>${fmt(tot)}</b>${kd === "fc" ? ` · ${t("ch_corr")}: ${fmt(tot * lo)}–${fmt(tot * hi)}` : ""}</div>` : "") +
      (prow ? `<table class="ch-tip-pay">${prow}</table>` : "") +
      (S.real && S.real[i] != null && kd !== "fact" ? `<div class="ch-tip-s ch-tip-real">${t("ch_real")}: <b>${fmt(S.real[i])}</b>${opts.onMonth ? " · " + t("ch_click") : ""}</div>` : "") +
      (kd === "fact" && opts.onMonth ? `<div class="ch-tip-s ch-tip-real">${t("ch_click")}</div>` : "");
    box.hidden = false;
    const mr_ = main.getBoundingClientRect(), bw = box.offsetWidth;
    let left = clientX - mr_.left + 14; if (left + bw > mr_.width) left = clientX - mr_.left - bw - 14;
    box.style.left = Math.max(0, left) + "px"; box.style.top = "10px";
  }

  let drag = null;
  el.addEventListener("click", e => {
    const p = e.target.closest("[data-pre]"), tg = e.target.closest("[data-tg]"), fm = e.target.closest("[data-fm]");
    if (fm) { state.fcMode = fm.dataset.fm; saveFcMode(); S = build(state.fcMode); stacks = mkStacks(); render(); return; }
    if (p) { const pr = PRESETS.find(x => x[0] === p.dataset.pre); setWin(pr[2][0], pr[2][1], pr[0]); return; }
    if (!tg) return;
    const k = tg.dataset.tg;
    if (k === "vac") st.vac = !st.vac; else if (k === "pay") st.pay = !st.pay;
    else if (k[0] === "s") st.sk[+k.slice(1)] = !st.sk[+k.slice(1)]; else st.pk[+k.slice(1)] = !st.pk[+k.slice(1)];
    if (!st.vac && !st.pay) st.vac = true;
    if (!st.sk.some(Boolean)) st.sk = stacks.map(() => true);
    render();
  });
  el.addEventListener("pointermove", e => {
    if (drag) {
      const dx = localX(drag.svg, e.clientX) - drag.x0, pw = +drag.svg.dataset.pw;
      if (Math.abs(dx) > 4) drag.moved = true;
      if (drag.type === "pan") { const di = -dx / (pw / (drag.b0 - drag.a0 + 1)); setWin(drag.a0 + di, drag.b0 + di); }
      else { const di = dx / (pw / N);
        if (drag.type === "move") setWin(drag.a0 + di, drag.b0 + di);
        else if (drag.type === "l") setWin(Math.min(drag.a0 + di, drag.b0 - 5), drag.b0);
        else setWin(drag.a0, Math.max(drag.b0 + di, drag.a0 + 5)); }
      drag.svg = el.querySelector(drag.type === "pan" ? ".ch-svg" : ".ch-nav"); return;
    }
    const svg = e.target.closest(".ch-svg"); if (!svg) return;
    const i = idxAt(svg, e.clientX);
    if (i !== st.hover) { st.hover = i; redrawMain(); }
    tip(i, e.clientX);
  });
  el.addEventListener("pointerleave", () => { if (drag) return; st.hover = null; const box = el.querySelector(".ch-tip"); if (box) box.hidden = true; redrawMain(); });
  el.addEventListener("pointerdown", e => {
    const nav = e.target.closest("[data-nav]"), navSvg = e.target.closest(".ch-nav"), svg = e.target.closest(".ch-svg");
    if (nav) drag = { type: nav.dataset.nav, x0: localX(navSvg, e.clientX), a0: st.a, b0: st.b, svg: navSvg };
    else if (navSvg) { const c = (localX(navSvg, e.clientX) - ml) / (+navSvg.dataset.pw / N), half = (st.b - st.a) / 2; setWin(c - half, c + half); return; }
    else if (svg) { drag = { type: "pan", x0: localX(svg, e.clientX), a0: st.a, b0: st.b, svg }; const box = el.querySelector(".ch-tip"); if (box) box.hidden = true; }
    if (drag) e.preventDefault();
  });
  /* клик по столбцу (без перетаскивания) в месяце, для которого есть реальные вакансии, открывает список за этот месяц */
  const endDrag = e => {
    const d = drag; drag = null;
    if (d && d.type === "pan" && !d.moved && opts.onMonth && e && e.type === "pointerup") {
      const svg = el.querySelector(".ch-svg");
      if (svg) { const i = idxAt(svg, e.clientX); if (S.real && S.real[i] != null) opts.onMonth(S.months[i]); }
    }
  };
  el.addEventListener("pointerup", endDrag); el.addEventListener("pointercancel", endDrag);
  el.addEventListener("wheel", e => {
    const svg = e.target.closest(".ch-svg"); if (!svg) return; e.preventDefault();
    const i = idxAt(svg, e.clientX), f = e.deltaY < 0 ? 0.8 : 1.25;
    setWin(i - (i - st.a) * f, i + (st.b - i) * f);
  }, { passive: false });
  const onResize = () => { if (!el.isConnected) { window.removeEventListener("resize", onResize); return; } render(); };
  window.addEventListener("resize", onResize);
  render();
}

/* ---------- входы для рядов: рынок / направление / технология ----------
   Регион «Варшава» берёт варшавские вакансии и вилки с коэффициентом WAW_K; остальное — вся Польша. */
const histReg = () => (state.region === "waw" ? "waw" : "pl");
const histPay = (vals, kk) => vals.map((v, i) => (v ? (histReg() === "waw" ? Math.round(v * WAW_K[kk[i]][0] / 10) * 10 : v) : null));
const histRegIdx = () => (histReg() === "waw" ? 1 : 0);
/* город графика рынка → вилки: коэффициент Варшавы есть только у Варшавы, остальные города — медианы по Польше */
const cityLevels = city => [0, 1, 2].map(k => cityVac(city, null, k).slice(0, -1).reduce((s, x) => s + x, 0));
function histEntMarket(city) {
  city = city || (histReg() === "waw" ? "waw" : "all");
  const all = cityVac(city, null, null), lv = cityLevels(city);
  /* рынок в целом: ставка ИИ-сценария — средневзвешенная по направлениям (веса — вакансии) */
  const mix = ROLES.map(r => [cityVac(city, r.id, null).slice(0, -1).reduce((s, x) => s + x, 0), roleAiRate(r)]);
  return { aiMix: mix, n30: all[all.length - 1], real: all.slice(0, -1), payNow: city === "waw" ? HIST.pay[HIST.pay.length - 1].v.map((v, i) => Math.round(v * WAW_K[["jun", "mid", "sen"][i]][0] / 10) * 10) : null, lvl: lv, trend: false };
}
const roleAiRate = r => (AIFC.roles[r.id] ? AIFC.roles[r.id].r : (3 - (r.ai ? r.ai.lvl : 3)) * 3);
/* city, lk — только для графика рынка: направление в выбранном городе и на одном уровне */
function histEntRole(r, city, lk) {
  if (city) {
    const a = cityVac(city, r.id, lk);
    return { n30: a[a.length - 1], real: a.slice(0, -1), id: r.id, aiRate: roleAiRate(r), lvl: VAC.levels.roles[r.id], lk };
  }
  const v = VAC.roles[r.id], l30 = VAC.last30.roles[r.id];
  return { n30: l30 ? l30[histRegIdx()] : 0, real: v ? v[histReg()] : null, id: r.id, aiRate: roleAiRate(r), lvl: VAC.levels && VAC.levels.roles[r.id],
    payNow: histPay(["jun", "mid", "sen"].map(k => (r.pl[k] && r.pl[k][0]) || null), ["jun", "mid", "sen"]) };
}
function histEntTech(x) {
  const v = VAC.techs && VAC.techs[x.n], l30 = VAC.last30.techs[x.n];
  const rs = x.r.map(id => ROLES.find(y => y.id === id)).filter(Boolean);
  /* ставка технологии: своя из AIFC.techs, иначе среднее по направлениям, куда она ведёт, с понижающим коэффициентом */
  const aiRate = AIFC.techs[x.n] ? AIFC.techs[x.n].r : (rs.length ? rs.reduce((s, r) => s + roleAiRate(r), 0) / rs.length * 0.5 : 0);
  const pay = ["jun", "mid", "sen"].map(k => { const vals = rs.map(r => r.pl[k] && r.pl[k][0]).filter(Boolean); return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null; });
  const lv = [0, 0, 0]; rs.forEach(r => { const l = VAC.levels && VAC.levels.roles[r.id]; if (l) for (let k = 0; k < 3; k++) lv[k] += l[k]; });
  return { n30: l30 ? l30[histRegIdx()] : 0, real: v ? v[histReg()] : null, aiRate, payNow: histPay(pay, ["jun", "mid", "sen"]), lvl: lv[0] + lv[1] + lv[2] ? lv : null, trend: false };
}

/* ---------- панель «сценарий ИИ» под графиком (умеренный / сильный) ---------- */
const aiNum = x => (x > 0 ? "+" : x < 0 ? "−" : "") + String(Math.abs(x)).replace(".", state.lang === "en" ? "." : ",");
const aiEff = (r, mode) => Math.round(HM.modeRate(r, mode) * 10) / 10;       // ставка в выбранном режиме, % в год
const aiLine = (name, r, note) => `<li><b>${esc(name)}</b> <span class="${r >= 0 ? "up" : "down"}">${aiNum(r)}% ${t("ai_yr")}</span>${note && state.lang === "ru" ? `<small>${esc(note)}</small>` : ""}</li>`;
const aiLevelsLine = mode => { const m = AIFC.modes[mode];
  return `<p>${t("ai_lv")}: junior ${aiNum(m.levelsFc[0])}, mid ${aiNum(m.levelsFc[1])}, senior ${aiNum(m.levelsFc[2])} ${t("ai_pp")}; ${t("ai_pay")}: junior ${aiNum(m.payFc[0])}%, mid ${aiNum(m.payFc[1])}%, senior ${aiNum(m.payFc[2])}% ${t("ai_yr")}.</p>`; };
const aiHead = mode => `<p>${t("ai_intro_" + mode)}</p>`;
/* в пессимистичном режиме растущих почти нет: вместо «растут» показываем тех, кто держится лучше всех */
const aiTitles = (mode, up) => t(up ? (mode === "hard" ? "ai_best_roles" : "ai_up_roles") : (mode === "hard" ? "ai_worst_roles" : "ai_down_roles"));
const aiTitlesT = (mode, up) => t(up ? (mode === "hard" ? "ai_best_tech" : "ai_up_tech") : (mode === "hard" ? "ai_worst_tech" : "ai_down_tech"));

function aiPanelMarket(mode) {
  const roles = ROLES.map(r => [r, aiEff(roleAiRate(r), mode)]).sort((a, b) => b[1] - a[1]);
  const up = roles.slice(0, 6), down = roles.slice(-7).reverse();
  const techs = TECHS.map(x => [x, AIFC.techs[x.n]]).filter(x => x[1]).map(([x, v]) => [x, aiEff(v.r, mode), v.n]).sort((a, b) => b[1] - a[1]);
  const tup = techs.slice(0, 7), tdn = techs.slice(-7).reverse();
  const lst = (arr, f) => `<ul>${arr.map(f).join("")}</ul>`;
  const rl = ([r, v]) => aiLine(tr(r, "name"), v, AIFC.roles[r.id] && AIFC.roles[r.id].n), tl = ([x, v, n]) => aiLine(x.n, v, n);
  return `${aiHead(mode)}${aiLevelsLine(mode)}
    <div class="ai-cols">
      <div><h6 class="${up[0][1] >= 0 ? "up" : "mid"}">${aiTitles(mode, true)}</h6>${lst(up, rl)}</div>
      <div><h6 class="down">${aiTitles(mode, false)}</h6>${lst(down, rl)}</div>
      <div><h6 class="${tup[0][1] >= 0 ? "up" : "mid"}">${aiTitlesT(mode, true)}</h6>${lst(tup, tl)}</div>
      <div><h6 class="down">${aiTitlesT(mode, false)}</h6>${lst(tdn, tl)}</div>
    </div><p class="fine">${t("ai_caveat")}</p>`;
}
function aiPanelRole(r, mode) {
  const a = AIFC.roles[r.id];
  return `${aiHead(mode)}<ul>${aiLine(tr(r, "name"), aiEff(roleAiRate(r), mode), a && a.n)}</ul>${aiLevelsLine(mode)}<p class="fine">${t("ai_caveat")}</p>`;
}
function aiPanelTech(x, mode) {
  const a = AIFC.techs[x.n], rate = histEntTech(x).aiRate;
  return `${aiHead(mode)}<ul>${aiLine(x.n, aiEff(rate, mode), a ? a.n : "")}</ul>${aiLevelsLine(mode)}<p class="fine">${t("ai_caveat")}</p>`;
}
