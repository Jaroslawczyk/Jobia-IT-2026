/* =============================================================
   Режим «Вакансии» — полный список вакансий без дублей
   -------------------------------------------------------------
   Данные (js/data/offers.js, объект OFFERS) грузятся лениво — при первом открытии режима:
   файл около 2 МБ (≈ 0,5 МБ по сети со сжатием), поэтому в обычный запуск страницы не входит.
   Каждая строка — одна вакансия с датой публикации, компанией, городом, уровнем и ссылкой
   на jobhunt.pl; дубли уже склеены (компания + название + город).

   loadOffers      — подгрузить offers.js (один раз)
   renderOffers    — каркас фильтров + список (вызывается из renderChrome, когда режим открыт)
   renderOfferList — отфильтровать и нарисовать список (быстро, на каждый ввод)
   openOffers      — перейти в режим «Вакансии» из карточки направления (с фильтром по нему)
   applyOfferPreset / resetOffers — быстрые периоды и сброс
   offersTotalFor  — сколько всего вакансий у направления за весь срез (для кнопки в карточке)
   ============================================================= */

let _offersState = "idle";        // idle → loading → ready | error
let _offerIdx = null;             // подготовленные данные: даты, признаки городов, подписи

const offersTotalFor = r => { const v = VAC.roles[r.id]; return v ? v.pl.reduce((s, x) => s + x, 0) : 0; };

function loadOffers(cb) {
  if (typeof OFFERS !== "undefined") { _offersState = "ready"; return cb(); }
  if (_offersState === "loading") return;
  _offersState = "loading";
  const s = document.createElement("script");
  s.src = "js/data/offers.js?v=20261231b";
  s.onload = () => { _offersState = "ready"; cb(); };
  s.onerror = () => { _offersState = "error"; cb(); };
  document.head.appendChild(s);
}

/* ГГГГ-ММ-ДД ↔ номер дня от OFFERS.since */
const _dayMs = 864e5;
const _isoMs = iso => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
const dayOf = iso => Math.round((_isoMs(iso) - _isoMs(OFFERS.since)) / _dayMs);
const isoOf = d => new Date(_isoMs(OFFERS.since) + d * _dayMs).toISOString().slice(0, 10);

function prepOffers() {
  if (_offerIdx) return _offerIdx;
  /* города каждой строки OFFERS.cities по шаблонам CITYVAC — те же, что у графика рынка (tools/vacancies/cities.py) */
  const fold = s => s.toLowerCase().replace(/ł/g, "l").normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
  const rx = CITYVAC.cities.filter(c => c.rx).map(c => [c.id, new RegExp(c.rx)]), rem = new RegExp(CITYVAC.remoteRx);
  const cityIds = OFFERS.cities.map(c => { const f = fold(c); return rx.filter(x => x[1].test(f)).map(x => x[0]); });
  const isRemote = r => r[9] === 2 || (!(r[9] >= 0) && rem.test(fold(OFFERS.cities[r[3]] + " " + r[6])));
  const inCity = (r, id) => id === "waw" ? !!r[5] : id === "remote" ? isRemote(r) : id === "other" ? !r[5] && !cityIds[r[3]].length && !isRemote(r) : cityIds[r[3]].includes(id);
  const lastDay = dayOf(OFFERS.asOf);
  _offerIdx = { inCity, lastDay, counts: OFFERS.roles.map(() => 0) };
  for (const r of OFFERS.rows) _offerIdx.counts[r[1]]++;
  return _offerIdx;
}

const offerRoleName = id => { const r = ROLES.find(x => x.id === id); return r ? tr(r, "name") : t("of_other"); };
const LEVEL_KEYS = ["junior", "mid", "senior"];

function offerPresets() {
  const last = OFFERS.asOf, d = n => isoOf(dayOf(last) - n);
  const m0 = VAC.months[VAC.months.length - 1] + "-01", m3 = VAC.months[VAC.months.length - 3] + "-01";
  return [["7", t("of_p7"), d(6), last], ["30", t("of_p30"), d(29), last], ["m", t("p_m"), m0, last], ["3", t("p_3"), m3, last], ["all", t("of_pall"), "", ""]];
}

function renderOffers() {
  const list = $("olist");
  if (typeof OFFERS === "undefined") {
    $("ocount").textContent = "";
    list.innerHTML = `<div class="of-note">${_offersState === "error" ? t("of_err") : t("of_loading")}</div>`;
    $("omore").innerHTML = "";
    loadOffers(() => { if (state.mode === "offers") renderOffers(); });
    return;
  }
  const ix = prepOffers();
  $("oq").placeholder = t("of_search"); $("oreset").textContent = t("reset"); $("onote").textContent = t("of_src");
  $("osort").innerHTML = optionList(state.oSort, [["new", `${t("t_gsort")}: ${t("of_s_new")}`], ["old", `${t("t_gsort")}: ${t("of_s_old")}`], ["co", `${t("t_gsort")}: ${t("of_s_co")}`]]);
  const rc = offerRoleCounts();
  $("orole").innerHTML = optionList(state.oRole, [["all", `${t("of_role")}: ${t("allDirs")} (${fmt(rc.all)})`]].concat(
    OFFERS.roles.map((id, i) => [id, `${offerRoleName(id)} (${fmt(rc.counts[i])})`]).sort((a, b) => a[0] === "other" ? 1 : b[0] === "other" ? -1 : a[1].localeCompare(b[1], state.lang))));
  $("ocity").innerHTML = optionList(state.oCity, [["all", `${t("of_city")}: ${t("any")}`], ...CITY_IDS.slice(1).map(id => [id, cityName(id)])]);
  $("olevel").innerHTML = optionList(state.oLevel, [["all", `${t("of_level")}: ${t("any")}`], ["0", "junior"], ["1", "mid"], ["2", "senior"], ["-1", t("of_nolevel")]]);
  $("ofrom").min = $("oto").min = OFFERS.since; $("ofrom").max = $("oto").max = OFFERS.asOf;
  $("ofrom").value = state.oFrom; $("oto").value = state.oTo; $("oq").value = state.oQ;
  $("ofrom").title = t("of_from"); $("oto").title = t("of_to");
  $("ofrom").setAttribute("aria-label", t("of_from")); $("oto").setAttribute("aria-label", t("of_to"));
  renderOfferList();
}

/* предикат фильтров вакансий (период, уровень, город, поиск); skipRole — не учитывать направление:
   так считаются числа в списке направлений под уже выставленные остальные фильтры */
function offerPredicate(skipRole) {
  const ix = prepOffers(), roleIdx = skipRole || state.oRole === "all" ? -2 : OFFERS.roles.indexOf(state.oRole);
  const a = state.oFrom ? dayOf(state.oFrom) : -1e9, b = state.oTo ? dayOf(state.oTo) : 1e9;
  const q = state.oQ.trim().toLowerCase(), lv = state.oLevel === "all" ? null : +state.oLevel;
  return r => {
    if (r[0] < a || r[0] > b) return false;
    if (roleIdx !== -2 && r[1] !== roleIdx) return false;
    if (lv !== null && r[4] !== lv) return false;
    if (state.oCity !== "all" && !ix.inCity(r, state.oCity)) return false;
    if (q && !(r[6] + " " + OFFERS.companies[r[2]] + " " + OFFERS.cities[r[3]]).toLowerCase().includes(q)) return false;
    return true;
  };
}
/* вакансий по каждому направлению (индекс как в OFFERS.roles) и всего — при текущих остальных фильтрах */
function offerRoleCounts() {
  const ok = offerPredicate(true), counts = OFFERS.roles.map(() => 0); let all = 0;
  for (const r of OFFERS.rows) if (ok(r)) { counts[r[1]]++; all++; }
  return { counts, all };
}
/* обновить подписи в списке направлений на месте (не пересобирая select, чтобы открытый список не закрылся) */
function updateRoleCounts() {
  const sel = $("orole"); if (!sel) return;
  const { counts, all } = offerRoleCounts();
  for (const o of sel.options) {
    if (o.value === "all") o.textContent = `${t("of_role")}: ${t("allDirs")} (${fmt(all)})`;
    else { const i = OFFERS.roles.indexOf(o.value); if (i >= 0) o.textContent = `${offerRoleName(o.value)} (${fmt(counts[i])})`; }
  }
}

function renderOfferList() {
  if (typeof OFFERS === "undefined") return;
  let rows = OFFERS.rows.filter(offerPredicate(false));
  updateRoleCounts();
  if (state.oSort === "old") rows = rows.slice().sort((x, y) => x[0] - y[0]);
  else if (state.oSort === "co") rows = rows.slice().sort((x, y) => OFFERS.companies[x[2]].localeCompare(OFFERS.companies[y[2]]) || y[0] - x[0]);
  const total = rows.length, shown = rows.slice(0, state.oShown);
  $("ocount").textContent = `${t("shown")} ${fmt(shown.length)} / ${fmt(total)} · ${t("of_total")}: ${fmt(OFFERS.rows.length)} · ${t("of_asof")} ${OFFERS.asOf}`;
  // быстрые периоды: подсветить совпавший
  $("opresets").innerHTML = offerPresets().map(([id, label, f, to]) =>
    `<button class="chip ${state.oFrom === f && state.oTo === (id === "all" ? "" : to) ? "on" : ""}" data-op="${id}" style="color:${C.cyan};border-color:${C.cyan}55">${esc(label)}</button>`).join("");
  let prev = null, html = "";
  for (const r of shown) {
    const iso = isoOf(r[0]);
    if (state.oSort !== "co" && iso !== prev) { html += `<div class="of-day">${esc(offerDate(iso))}</div>`; prev = iso; }
    const co = OFFERS.companies[r[2]], city = OFFERS.cities[r[3]];
    html += `<a class="offer" href="https://jobhunt.pl/oferta/${encodeURIComponent(r[7])}" target="_blank" rel="noopener noreferrer">
      <span class="of-t">${esc(r[6])}</span>
      <span class="of-m">${esc(co || "—")}${city ? " · " + esc(city) : ""}${state.oSort === "co" ? " · " + esc(iso) : ""}</span>
      <span class="of-tags">${r[4] >= 0 ? `<span class="of-tag lv${r[4]}">${LEVEL_KEYS[r[4]]}</span>` : ""}<span class="of-tag">${esc(offerRoleName(OFFERS.roles[r[1]]))}</span>${r[8] ? `<span class="of-tag dup" title="${esc(t("of_dups_tip"))}">${t("of_dups")} ${r[8]}</span>` : ""}</span></a>`;
  }
  $("olist").innerHTML = total ? html : `<div class="of-note">${t("of_none")}</div>`;
  $("omore").innerHTML = total > shown.length ? `<button type="button" class="of-open" data-more="1">${t("of_more")} (${fmt(total - shown.length)})</button>` : "";
}

const offerDate = iso => { try { return new Date(iso + "T12:00:00Z").toLocaleDateString(state.lang === "ru" ? "ru-RU" : state.lang, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }); } catch (e) { return iso; } };

function applyOfferPreset(id) {
  const p = offerPresets().find(x => x[0] === id); if (!p) return;
  state.oFrom = p[2]; state.oTo = id === "all" ? "" : p[3]; state.oShown = 100;
  $("ofrom").value = state.oFrom; $("oto").value = state.oTo; renderOfferList();
}

function resetOffers() {
  Object.assign(state, { oRole: "all", oQ: "", oFrom: "", oTo: "", oCity: "all", oLevel: "all", oSort: "new", oShown: 100 });
  renderOffers();
}

/* из рейтинга под графиком рынка: направление + город + уровень за последние 30 дней */
function openOffers30(roleId, city, level) {
  Object.assign(state, { mode: "offers", oRole: roleId, oQ: "", oCity: city, oLevel: String(level), oSort: "new", oShown: 100, oFrom: VAC.last30.since, oTo: VAC.asOf });
  renderChrome();
  window.scrollTo(0, 0);
}

/* из графика: клик по столбцу месяца → список за этот месяц (для направления или для всех);
   city, level — если график отфильтрован по городу или уровню */
function openOffersMonth(roleId, ym, city, level) {
  const asOf = VAC.asOf, [y, m] = ym.split("-").map(Number), last = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  Object.assign(state, { mode: "offers", oRole: roleId, oQ: "", oCity: city || "all", oLevel: level == null ? "all" : String(level), oSort: "new", oShown: 100 });
  state.oFrom = ym + "-01"; state.oTo = last < asOf ? last : asOf;
  renderChrome();
  window.scrollTo(0, 0);
}

/* из карточки направления / плашки «PL N вакансий»: открыть список этого направления;
   период берём тот же, что выбран фильтром «Вакансии за» */
function openOffers(roleId) {
  Object.assign(state, { mode: "offers", oRole: roleId, oQ: "", oCity: "all", oLevel: "all", oSort: "new", oShown: 100 });
  const n = VAC.months.length;
  state.oFrom = state.period === "m" ? VAC.months[n - 1] + "-01" : state.period === "3" ? VAC.months[n - 3] + "-01" : "";
  state.oTo = "";
  renderChrome();
  window.scrollTo(0, 0);
}
