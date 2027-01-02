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
  $("factsList").innerHTML = section("facts",t("sec_facts"),"",`<ul class="facts-list">`+trFacts(reg.id).map(f=>`<li><i>▸</i><span>${esc(f)}</span></li>`).join("")+`</ul>`);
  renderMarketChart();
}

/* окно дат графика рынка: общее для всех видов, уровней и городов */
const mkView={};

/* график всего рынка: вакансии стопкой по уровням, по направлениям или по направлениям внутри
   одного уровня (state.mkLevel) + вилки + прогноз до 2030; всё — по выбранному городу (state.mkCity) */
function renderMarketChart(){
  const box=$("marketChart"); if(!box) return;
  if(state.region!=="pl"&&state.region!=="waw"){box.style.display="none";box.innerHTML="";return;}
  box.style.display="";
  const city=state.mkCity, byLevel=state.mkMode==="lvcat", lk=byLevel?state.mkLevel:null;
  const n30=id=>cityVac(id,null,lk).pop();
  const pill=(on,attr,label,color)=>`<button type="button" class="ch-pre ${on?"on":""}" aria-pressed="${on}" ${attr}${color?` style="--on:${color}"`:""}>${label}</button>`;
  box.innerHTML=`<div class="mchart-head"><h4>${t("mk_title")} · ${esc(cityName(city))}</h4>
    <span class="seg">${[["lv","mk_lv"],["cat","mk_cat"],["lvcat","mk_lvcat"]].map(([v,k])=>`<button type="button" class="${state.mkMode===v?"on":""}" data-mk="${v}">${t(k)}</button>`).join("")}</span></div>
    <div class="mk-all"><button type="button" class="ch-pre" data-secall></button></div>
    ${byLevel?`<div class="ch-mode mk-lv" role="group" aria-label="${t("of_level")}"><span>${t("mk_level")}:</span>${CH_LV.map((l,k)=>pill(lk===k,`data-mklv="${k}"`,t("ch_"+l.k),l.color)).join("")}</div>`:""}
    <div class="ch-mode mk-city" role="group" aria-label="${t("of_city")}"><span>${t("mk_city")}:</span>${CITY_IDS.map(id=>pill(city===id,`data-mkcity="${id}"`,`${esc(cityName(id).replace(/^./,x=>x.toLocaleUpperCase()))} <small>${fmt(n30(id))}</small>`)).join("")}</div>
    <div id="marketChartBody"></div>${evidenceHtml()}`;
  const build=m=>state.mkMode==="lv"?HM.series(histEntMarket(city),m):HM.seriesCats(m,city,lk);
  const note=m=>(byLevel?t("mk_note_lvcat")+" ":"")+t("mk_note_city")+" "+t("dyn_note_mk")+(m!=="base"?" "+t("dyn_note_"+m):"");
  mountChart($("marketChartBody"),build,{view:mkView,sections:true,between:byLevel?levelRanking(city,lk):"",note,label:t("mk_title")+" · "+cityName(city)+(byLevel?" · "+t("ch_"+CH_LV[lk].k):""),aiPanel:aiPanelMarket,
    onMonth:ym=>openOffersMonth("all",ym,city,lk)});
  updateSecAll();
}

/* кнопка «Свернуть всё / Развернуть всё» в карточке рынка */
const factSecs=()=>[...$("facts").querySelectorAll("[data-sec]")];
function updateSecAll(){const b=document.querySelector("[data-secall]");if(b)b.textContent=t(factSecs().some(d=>d.open)?"sec_all_hide":"sec_all_show");}

/* на чём основан прогноз: свежие данные об ИИ и найме со ссылками (AIEV в history.js) */
function evidenceHtml(){
  return section("ev",t("ev_title"),t("ev_sub"),`<ul>${
    AIEV.map(x=>{const [name,text]=x[state.lang]||x.en;
      return `<li><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(name)}</a> — ${esc(text)}</li>`;}).join("")}</ul>`,"mk-ev");
}

/* рейтинг: какие именно направления нанимают на этом уровне в этом городе (за 30 дней, реальные вакансии) */
function levelRanking(city,lk){
  const rows=ROLES.map(r=>[r,cityVac(city,r.id,lk).pop()]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]);
  const wrap=html=>section("rank",`${t("mk_rank")} ${t("ch_"+CH_LV[lk].k)} · ${esc(cityName(city))}`,t("mk_rank_s"),html,"mk-rank");
  if(!rows.length) return wrap(`<p class="fine">${t("mk_rank_none")}</p>`);
  const sum=rows.reduce((s,x)=>s+x[1],0), max=rows[0][1];
  return wrap(`<div class="mk-rank-l">${rows.map(([r,n])=>
    `<button type="button" class="mk-r" data-mkrole="${r.id}" style="--w:${(n/max*100).toFixed(1)}%;--c:${CH_CAT_COLORS[r.cat]||C.dim}"><span>${esc(tr(r,"name"))}</span><b>${fmt(n)}</b><small>${n/sum<0.01?"<1":Math.round(n/sum*100)}%</small></button>`).join("")}</div>`);
}
