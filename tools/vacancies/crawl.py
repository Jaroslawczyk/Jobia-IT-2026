"""
Выгрузка вакансий JobHunt.pl: sitemap → страницы /oferta/… → JSON-LD (JobPosting).

  python3 -I tools/vacancies/crawl.py <каталог с sitemap/2.xml, 3.xml> <offers.jsonl>

Что нужно перед запуском: скачать https://jobhunt.pl/sitemap/2.xml и 3.xml в каталог
как jh2.xml и jh3.xml. robots.txt портала разрешает /oferta/ и sitemap; /api/ закрыт —
его не трогаем. Запросов немного (6 параллельно), скрипт можно прерывать и запускать
снова: уже скачанные вакансии пропускаются.
"""
import re, json, sys, time, threading, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor
SP=sys.argv[1].rstrip("/")+"/"; OUT=sys.argv[2]
urls=[]
for i in (2,3):
    urls+=re.findall(r"<loc>([^<]+)</loc>",open(SP+f"jh{i}.xml").read())
urls=[u for u in urls if "/oferta/" in u]
done=set()
try:
    for l in open(OUT): done.add(json.loads(l)["url"])
except FileNotFoundError: pass
todo=[u for u in urls if u not in done]
print("total",len(urls),"todo",len(todo),flush=True)
lock=threading.Lock(); out=open(OUT,"a"); cnt=[0,0]
LD=re.compile(r'<script type="application/ld\+json"[^>]*>(.*?)</script>',re.S)
def one(u):
    for a in range(3):
        try:
            req=urllib.request.Request(u,headers={"User-Agent":"Mozilla/5.0 (compatible; atlas-research/1.0)"})
            h=urllib.request.urlopen(req,timeout=30).read().decode("utf8","replace")
            rec={"url":u}
            for m in LD.finditer(h):
                try: d=json.loads(m.group(1))
                except Exception: continue
                if d.get("@type")=="JobPosting":
                    rec.update(title=d.get("title"),desc=d.get("description"),posted=d.get("datePosted"),until=d.get("validThrough"),
                        company=(d.get("hiringOrganization") or {}).get("name"),
                        city=((d.get("jobLocation") or {}).get("address") or {}).get("addressLocality") if isinstance(d.get("jobLocation"),dict) else None,
                        sal=d.get("baseSalary"),skills=d.get("skills"),exp=(d.get("experienceRequirements") or {}).get("monthsOfExperience"))
                if d.get("@type")=="BreadcrumbList":
                    its=d.get("itemListElement",[])
                    if len(its)>1: rec["bc"]=its[1].get("name")
            # уровень и статус: с декабря 2026 их нет в JSON-LD, берём из данных страницы
            m=re.search(r'\\"exp\\":\\"([^"\\]+)\\"',h); rec["level"]=m.group(1).lower() if m else None
            # режим работы: remote / hybrid / office
            m=re.search(r'data-mode="([^"]+)"',h); rec["mode"]=m.group(1) if m else None
            # договор, к которому относится вилка (b2b / permanent …); anomaly — портал считает вилку сомнительной
            m=re.search(r'\\"contract_type\\":\\"([a-z0-9_]+)',h); rec["contract"]=m.group(1) if m else None
            rec["anomaly"]=bool(re.search(r'\\"salary_anomaly\\":(?!null|false)',h))
            rec["status"]="Aktywna" if "Oferta aktywna" in h else "Nieaktywna"
            with lock: out.write(json.dumps(rec,ensure_ascii=False)+"\n"); cnt[0]+=1
            return
        except urllib.error.HTTPError as e:
            if e.code in (404,410):
                with lock: out.write(json.dumps({"url":u,"gone":e.code})+"\n"); cnt[1]+=1
                return
            time.sleep(2*(a+1))
        except Exception: time.sleep(2*(a+1))
    with lock: cnt[1]+=1
def prog():
    while True:
        time.sleep(30); 
        with lock: out.flush(); print("ok",cnt[0],"fail/gone",cnt[1],flush=True)
threading.Thread(target=prog,daemon=True).start()
with ThreadPoolExecutor(6) as ex: list(ex.map(one,todo))
out.flush(); print("DONE",cnt,flush=True)
