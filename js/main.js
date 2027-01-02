/* =============================================================
   Точка входа: обработчики событий и первичный рендер
   -------------------------------------------------------------
   renderAll  — перерисовать всё сразу (при смене языка).
   applyLang  — сменить язык: лениво подгрузить его файл перевода,
                выставить <html lang/dir>, перерисовать.
   Дальше — слушатели на переключатели, фильтры, поиск, сетки
   и модальное окно. В конце — первый рендер.
   Этот файл подключается ПОСЛЕДНИМ.
   ============================================================= */

/* «сбросить фильтры»: возвращает фильтры, поиск и сортировку режима к исходным,
   снимает все звёздочки этого режима (жёлтые и красные) и выключает «только избранные» */
function resetFilters(mode){
  if(mode==="roles"){
    Object.assign(state,{cat:"all",q:"",tech:"all",sort:"demand",fAi:"all",fEntry:"all",fLearn:"all",fNTech:"all",fVac:"all",period:"m"});
    $("q").value="";
  } else {
    Object.assign(state,{kind:"all",tq:"",tGroup:"all",tSort:"name",tVSum:"all",tVAvg:"all",tNRoles:"all",tEntry:"all",period:"m"});
    $("tq").value="";
  }
  const pre=mode==="roles"?"r:":"t:";
  for(const set of [state.fav,state.marked]) for(const k of [...set]) if(k.startsWith(pre)) set.delete(k);
  state.onlyFav=false; saveFav(); saveMarks(); savePeriod();
  /* карточка фактов: свёрнута или развёрнута — запоминаем */
(()=>{const f=$("facts");if(!f)return;
  try{if(localStorage.getItem("jobia.factsOpen")==="0")f.open=false;}catch(e){}
  f.addEventListener("toggle",()=>{try{localStorage.setItem("jobia.factsOpen",f.open?"1":"0");}catch(e){}});})();

renderAll();
}

function closeModal(){state.open=null;state.openTech=null;renderModal();}

function renderAll(){renderChrome();renderRegions();renderCats();renderGrid();renderKinds();renderTech();}

/* смена языка с ленивой подгрузкой перевода */
function applyLang(code){
  loadLang(code, () => {
    state.lang = code;
    const meta = LANG_BY_CODE[code] || {};
    document.documentElement.lang = code;
    document.documentElement.dir = meta.dir || "ltr";
    /* карточка фактов: свёрнута или развёрнута — запоминаем */
(()=>{const f=$("facts");if(!f)return;
  try{if(localStorage.getItem("jobia.factsOpen")==="0")f.open=false;}catch(e){}
  f.addEventListener("toggle",()=>{try{localStorage.setItem("jobia.factsOpen",f.open?"1":"0");}catch(e){}});})();

renderAll();
    if (state.open) renderModal();
  });
}

on("lang","change",e=>applyLang(e.target.value));
on("modes","click",e=>{const b=e.target.closest("[data-m]");if(!b)return;state.mode=b.dataset.m;renderChrome();});
on("regions","click",e=>{const b=e.target.closest("[data-r]");if(!b)return;
  state.region=b.dataset.r;state.mkCity=state.region==="waw"?"waw":"all";renderRegions();renderMarkBtns();renderGrid();renderTech();if(state.open)renderModal();});
on("cats","click",e=>{const b=e.target.closest("[data-c]");if(!b)return;state.cat=b.dataset.c;renderCats();renderGrid();});
on("kinds","click",e=>{const b=e.target.closest("[data-k]");if(!b)return;state.kind=b.dataset.k;renderKinds();renderTech();});
on("q","input",e=>{state.q=e.target.value;renderGrid();});
on("tq","input",e=>{state.tq=e.target.value;renderTech();});
on("tech","change",e=>{state.tech=e.target.value;renderGrid();});
on("sort","change",e=>{state.sort=e.target.value;renderGrid();});

/* дополнительные фильтры (режим «По направлениям») */
on("fai","change",e=>{state.fAi=e.target.value;renderGrid();});
on("fentry","change",e=>{state.fEntry=e.target.value;renderGrid();});
on("flearn","change",e=>{state.fLearn=e.target.value;renderGrid();});
on("fvac","change",e=>{state.fVac=e.target.value;renderGrid();});
/* период вакансий (этот месяц / 3 месяца / весь срез): общий для обоих режимов и карточки */
function onPeriod(e){state.period=e.target.value;savePeriod();renderChrome();renderGrid();renderTech();if(state.open)renderModal();}
/* сворачиваемые секции: запоминаем состояние (toggle не всплывает — слушаем на погружении) */
document.addEventListener("toggle",e=>{const d=e.target;if(!d.dataset||!d.dataset.sec)return;
  setSec(d.dataset.sec,d.open);updateSecAll();},true);
on("marketChart","click",e=>{
  if(e.target.closest("[data-secall]")){const all=factSecs(),open=!all.some(d=>d.open);all.forEach(d=>{d.open=open;setSec(d.dataset.sec,open);});updateSecAll();return;}
  const b=e.target.closest("[data-mk],[data-mklv],[data-mkcity],[data-mkrole]");if(!b)return;const d=b.dataset;
  if(d.mkrole){openOffers30(d.mkrole,state.mkCity,state.mkLevel);return;}
  if(d.mk)state.mkMode=d.mk;else if(d.mklv)state.mkLevel=+d.mklv;else state.mkCity=d.mkcity;
  renderMarketChart();
  /* кнопки перерисованы — вернуть фокус на ту же, чтобы работала клавиатура */
  const sel=d.mk?`[data-mk="${d.mk}"]`:d.mklv?`[data-mklv="${d.mklv}"]`:`[data-mkcity="${d.mkcity}"]`;
  const f=$("marketChart").querySelector(sel);if(f)f.focus({preventScroll:true});});
on("fperiod","change",onPeriod);
on("tperiod","change",onPeriod);
on("fntech","change",e=>{state.fNTech=e.target.value;renderGrid();});

/* фильтры режима «По технологиям» */
on("tgroup","change",e=>{state.tGroup=e.target.value;renderTech();});
on("treset","click",()=>resetFilters("tech"));
on("tsort","change",e=>{state.tSort=e.target.value;renderTech();});
on("tvsum","change",e=>{state.tVSum=e.target.value;renderTech();});
on("tvavg","change",e=>{state.tVAvg=e.target.value;renderTech();});
on("tnroles","change",e=>{state.tNRoles=e.target.value;renderTech();});
on("tentry","change",e=>{state.tEntry=e.target.value;renderTech();});

/* выбор валюты — пересчитываем зарплаты в списке, техно-режиме и модалке */
on("cur","change",e=>{state.cur=e.target.value;renderGrid();renderTech();if(state.open)renderModal();});

on("reset","click",()=>resetFilters("roles"));

/* режим «Вакансии» */
on("oq","input",e=>{state.oQ=e.target.value;state.oShown=100;renderOfferList();});
on("osort","change",e=>{state.oSort=e.target.value;state.oShown=100;renderOfferList();});
on("orole","change",e=>{state.oRole=e.target.value;state.oShown=100;renderOfferList();});
on("ofrom","change",e=>{state.oFrom=e.target.value;state.oShown=100;renderOfferList();});
on("oto","change",e=>{state.oTo=e.target.value;state.oShown=100;renderOfferList();});
on("ocity","change",e=>{state.oCity=e.target.value;state.oShown=100;renderOfferList();});
on("olevel","change",e=>{state.oLevel=e.target.value;state.oShown=100;renderOfferList();});
on("opresets","click",e=>{const b=e.target.closest("[data-op]");if(b)applyOfferPreset(b.dataset.op);});
on("omore","click",e=>{if(e.target.closest("[data-more]")){state.oShown+=200;renderOfferList();}});
on("oreset","click",resetOffers);

/* красная звёздочка: отметить «убрать» / снять отметку */
function onStar(e){const s=e.target.closest("[data-star],[data-fav]");if(!s)return false;
  e.stopPropagation();e.preventDefault();
  if(s.dataset.fav!=null) toggleFav(s.dataset.fav); else toggleMark(s.dataset.star);
  renderMarkBtns();renderGrid();renderTech();return true;}
function onPlBtn(){state.plMode=state.plMode==="hide"?"dim":"hide";savePlMode();renderMarkBtns();renderGrid();renderTech();}
on("plmode","click",onPlBtn);
on("tplmode","click",onPlBtn);
function onFavBtn(){state.onlyFav=!state.onlyFav;saveFav();renderMarkBtns();renderGrid();renderTech();}
on("fav","click",onFavBtn);
on("tfav","click",onFavBtn);
function onMarkBtn(){state.hideMarked=!state.hideMarked;saveMarks();renderMarkBtns();renderGrid();renderTech();}
on("mark","click",onMarkBtn);
on("tmark","click",onMarkBtn);

on("grid","click",e=>{if(onStar(e))return;
  const o=e.target.closest("[data-offers]"); if(o){e.stopPropagation();openOffers(o.dataset.offers);return;}
  const b=e.target.closest("[data-id]");if(!b)return;
  state.open=b.dataset.id;state.tab="about";renderModal();});
on("tgrid","click",e=>{if(onStar(e))return;const b=e.target.closest("[data-id]");
  if(b){state.open=b.dataset.id;state.tab="about";renderModal();return;}
  const c=e.target.closest("[data-techcard]"); if(c){state.openTech=c.dataset.techcard;renderModal();}});
on("modal","click",e=>{
  if(e.target.closest("#closeBtn")){closeModal();return;}
  const oo=e.target.closest("[data-offers]"); if(oo){const id=oo.dataset.offers;closeModal();openOffers(id);return;}
  const rc=e.target.closest("[data-role]"); if(rc){state.openTech=null;state.open=rc.dataset.role;state.tab="dyn";renderModal();return;}
  const tb=e.target.closest("[data-t]"); if(tb){state.tab=tb.dataset.t;renderModal();return;}
  const tc=e.target.closest("[data-tech]");
  if(tc){closeModal();state.mode="tech";state.kind="all";state.tq=tc.dataset.tech;
    $("tq").value=tc.dataset.tech;renderChrome();renderKinds();renderTech();window.scrollTo(0,0);}});
on("ov","click",e=>{if(e.target.id==="ov")closeModal();});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&(state.open||state.openTech))closeModal();});

/* карточка фактов: свёрнута или развёрнута — запоминаем */
(()=>{const f=$("facts");if(!f)return;
  try{if(localStorage.getItem("jobia.factsOpen")==="0")f.open=false;}catch(e){}
  f.addEventListener("toggle",()=>{try{localStorage.setItem("jobia.factsOpen",f.open?"1":"0");}catch(e){}});})();

renderAll();
