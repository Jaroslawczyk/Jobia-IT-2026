/* =============================================================
   renderRegions — кнопки регионов, блок фактов о рынке и график рынка
   Перерисовывается при смене региона. График (2020 → 2030) есть только
   у Польши и Варшавы: для Европы и мира рядов вакансий нет.
   ============================================================= */

function renderRegions(){
  $("regions").innerHTML = REGIONS.map(r=>
    `<button class="region ${state.region===r.id?"on":""}" data-r="${r.id}"><b>${t(r.id)}</b><span>${t(r.id+"_s")}</span></button>`).join("");
  const reg=REGIONS.find(r=>r.id===state.region);
  $("factsTitle").textContent = t("market")+": "+t(reg.id);
  $("factsList").innerHTML = trFacts(reg.id).map(f=>`<li><i>▸</i><span>${esc(f)}</span></li>`).join("");
  renderMarketChart();
}

/* график всего рынка: вакансии стопкой по уровням или по направлениям + вилки + прогноз до 2030 */
function renderMarketChart(){
  const box=$("marketChart"); if(!box) return;
  if(state.region!=="pl"&&state.region!=="waw"){box.style.display="none";box.innerHTML="";return;}
  box.style.display="";
  box.innerHTML=`<div class="mchart-head"><h4>${t("mk_title")} · ${t(state.region)}</h4>
    <span class="seg">${[["lv","mk_lv"],["cat","mk_cat"]].map(([v,k])=>`<button class="${state.mkMode===v?"on":""}" data-mk="${v}">${t(k)}</button>`).join("")}</span></div>
    <div id="marketChartBody"></div>`;
  const build=m=>state.mkMode==="cat"?HM.seriesCats(m):HM.series(histEntMarket(),m);
  mountChart($("marketChartBody"),build,{note:m=>t("dyn_note_mk")+(m!=="base"?" "+t("dyn_note_"+m):""),label:t("mk_title"),aiPanel:aiPanelMarket,onMonth:ym=>openOffersMonth("all",ym)});
}
