/* =============================================================
   Мелкие утилиты
   $        — короткий getElementById.
   fmt      — число → строка с разделителями (12 345).
   esc      — экранирование HTML перед вставкой через innerHTML.
   srcLabel — подпись источника цифр по Польше.
   meter    — полоска-индикатор из закрашенных делений.
   cut      — аккуратно обрезать длинный текст по границе предложения.
   plCount / wawCount — число вакансий направления без дублей за выбранный
                        период (state.period) — из js/data/vacancies.js (VAC).
   wawPay   — вилка для Варшавы: медиана варшавских объявлений (PAY), а если их мало —
              польская × коэффициент WAW_K; wawReal — ячейка PAY с настоящими данными или null.
   senior / junior   — быстрый доступ к зарплате для сортировки.
   ============================================================= */

const $ = id => document.getElementById(id);
// навесить обработчик, если элемент есть (не роняет скрипт при устаревшем index.html из кэша)
const on = (id, ev, fn) => { const el = $(id); if (el) el.addEventListener(ev, fn); };
const fmt = n => n == null ? "—" : Math.round(n).toLocaleString("ru-RU");
const esc = s => String(s == null ? "" : s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
const srcLabel={jh:{t:"JobHunt "+PAY.asOf.split("-").reverse().join("."),c:C.lime},jjit:{t:"justjoin.it 2026",c:C.lime},nfj:{t:"No Fluff Jobs 2025/26",c:C.lime},
  proxy:{t:"по смежной категории",c:C.amber},est:{t:"рыночная оценка",c:"#FF9A6C"}};
const meter=(v,color,max)=>{max=max||5;let h='<span class="meter">';
  for(let i=0;i<max;i++)h+=i<v?`<i style="background:${color};box-shadow:0 0 8px ${color}99"></i>`:"<i></i>";return h+"</span>";};
const cut=(s,n)=>{s=String(s||"");if(s.length<=n)return s;const p=s.slice(0,n);
  const k=Math.max(p.lastIndexOf(". "),p.lastIndexOf("; "));return k>40?p.slice(0,k+1):p.trim()+"…";};
/* вакансии без дублей за выбранный период (данные — js/data/vacancies.js, VAC):
   «m» — только этот месяц, «3» — последние 3 месяца, «6» — весь срез (до полугода) */
const PERIODS=["m","3","6"];
const periodMonths=()=>{const n=VAC.months.length, k=state.period==="m"?1:state.period==="3"?3:n; return [Math.max(0,n-k),n];};
const sumPeriod=a=>{const [i,j]=periodMonths();let s=0;for(let x=i;x<j;x++)s+=a[x]||0;return s;};
const plCount=r=>{const v=VAC.roles[r.id];return v?sumPeriod(v.pl):0;};
const wawCount=r=>{const v=VAC.roles[r.id];return v?sumPeriod(v.waw):0;};
/* подпись месяца из данных: "2026-12" → «декабрь 2026» (на языке интерфейса) */
const monthName=(ym,withYear)=>{try{const d=new Date(ym+"-15T12:00:00Z");
  return d.toLocaleDateString(state.lang==="ru"?"ru-RU":state.lang,{month:"long",timeZone:"UTC"})+(withYear?" "+d.getUTCFullYear():"");}catch(e){return ym;}};
const periodLabel=p=>{const m=VAC.months,n=m.length;
  return p==="m"?`${t("p_m")} (${monthName(m[n-1],true)})`:p==="3"?`${t("p_3")} (${monthName(m[n-3])}–${monthName(m[n-1])})`:`${t("p_6")}`;};
// lvl: "jun" | "mid" | "sen", i: 0 = UoP, 1 = B2B
const wawReal=(r,lvl,i)=>{const p=PAY.roles[r.id];return (p&&p.waw[lvl][i])||null;};
const wawPay=(r,lvl,i)=>{const real=wawReal(r,lvl,i);if(real)return real[0];const v=r.pl[lvl]&&r.pl[lvl][i];return v==null?null:Math.round(v*WAW_K[lvl][i]/50)*50;};
/* город: id из CITYVAC.cities, "all" или "other" → подпись */
const cityName=id=>{
  if(id==="all")return t("mk_city_all"); if(id==="remote")return t("of_remote"); if(id==="other")return t("mk_city_other"); if(id==="waw")return t("waw");
  const c=CITYVAC.cities.find(x=>x.id===id); return c?(state.lang==="ru"?c.ru:c.n):id;};
const CITY_IDS=["all"].concat(CITYVAC.cities.map(c=>c.id),"other");
/* вакансии в городе по месяцам (VAC.months) + последним числом «за 30 дней»;
   roleId — направление или null (все), lv — 0/1/2 или null (все, включая «не указан») */
function cityVac(city,roleId,lv){
  const out=CITYVAC.months.map(()=>0).concat(0), by=CITYVAC.by[city]||{};
  for(const id of roleId?[roleId]:Object.keys(by)) (by[id]||[]).forEach((a,k)=>{
    if(a&&(lv==null||k===lv)) a.forEach((v,i)=>{out[i]+=v;});});
  return out;}
/* диапазоны для фильтров: [id, от, до) */
const PERIOD_RANGES={
  m:{vsum:[["1",0,500],["2",500,1500],["3",1500,2500],["4",2500,Infinity]],vavg:[["1",0,200],["2",200,400],["3",400,600],["4",600,Infinity]]},
  3:{vsum:[["1",0,1000],["2",1000,3000],["3",3000,5000],["4",5000,Infinity]],vavg:[["1",0,500],["2",500,1000],["3",1000,1500],["4",1500,Infinity]]},
  6:{vsum:[["1",0,1000],["2",1000,3000],["3",3000,5000],["4",5000,Infinity]],vavg:[["1",0,500],["2",500,1000],["3",1000,1500],["4",1500,Infinity]]},
};
const RANGES={
  /* пороги «вакансий» зависят от периода: за месяц цифры в разы меньше, чем за полгода */
  get vsum(){return PERIOD_RANGES[state.period].vsum;},
  get vavg(){return PERIOD_RANGES[state.period].vavg;},
  nroles:[["1",1,2],["2",2,4],["3",4,6],["4",6,Infinity]],
  ntech:[["1",0,4],["2",4,8],["3",8,Infinity]],
  entry:[["low",0,2.5],["mid",2.5,3.5],["high",3.5,Infinity]],
};
/* сворачиваемая секция: section(id, заголовок, подпись, html). Открыта или скрыта — помним в браузере
   отдельно для каждого id; SEC_CLOSED — что скрыто, пока пользователь не открыл сам */
const SEC_KEY="jobia.sections", SEC_CLOSED={note:true,ev:true};
const secState=(()=>{try{return JSON.parse(localStorage.getItem(SEC_KEY))||{};}catch(e){return {};}})();
const secOpen=id=>secState[id]!=null?!!secState[id]:!SEC_CLOSED[id];
function setSec(id,open){secState[id]=open?1:0;try{localStorage.setItem(SEC_KEY,JSON.stringify(secState));}catch(e){}}
const section=(id,title,sub,html,cls)=>`<details class="sec ${cls||""}" data-sec="${id}"${secOpen(id)?" open":""}><summary><span class="sec-t"><b>${title}</b>${sub?` <small>${sub}</small>`:""}</span><span class="sec-btn"><span class="sec-hide">${t("sec_hide")}</span><span class="sec-show">${t("sec_show")}</span></span></summary><div class="sec-b">${html}</div></details>`;
const inRange=(kind,id,v)=>{const g=RANGES[kind].find(x=>x[0]===id);return !g||(v>=g[1]&&v<g[2]);};
const VAC_STEPS_BY={m:[10,25,50,100,250,500,1000],3:[20,50,100,250,500,1000,2000],6:[20,50,100,250,500,1000,2000]};
const vacSteps=()=>VAC_STEPS_BY[state.period];
const roleVac=r=>state.region==="waw"?wawCount(r):plCount(r);
const senior=r=>(r.pl.sen&&r.pl.sen[0])||0, junior=r=>(r.pl.jun&&r.pl.jun[0])||0;
