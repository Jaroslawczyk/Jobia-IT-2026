"""Классификатор «вакансия → направление атласа» по заголовку и навыкам (правила, без ML)."""
import re
def R(p): return re.compile(p, re.I)
# порядок важен: более специфичные роли выше
RULES = [
 ("devrel",   R(r"developer advocate|devrel|developer relations|evangelist")),
 ("techwriter",R(r"technical writer|tech(nical)? author|documentation (specialist|engineer)|dokumentacj|content writer.*(tech|software)")),
 ("blockchain",R(r"blockchain|web3|solidity|smart contract|\bdefi\b|crypto(currency)? (engineer|developer)")),
 ("xr",       R(r"\b(ar|vr|xr)\b|augmented reality|virtual reality|mixed reality|metaverse|\bhololens|\bopenxr")),
 ("gamedev",  R(r"\bgame|gameplay|unreal|\bunity\b|\bgodot\b")),
 ("robotics", R(r"robot|\bplc\b|scada|mechatron|industrial automation|automatyk|\bcnc\b|\bhmi\b|control systems? engineer|automation engineer \(plc")),
 ("embedded", R(r"embedded|firmware|\biot\b|\bfpga\b|microcontroller|\brtos\b|yocto|autosar|\bbsp\b|device driver|\basic\b|vhdl|verilog|systemc|silicon|hardware engineer")),
 ("mlops",    R(r"mlops|ml ops|llmops|ml platform|machine learning platform|ai platform engineer|ml infrastructure")),
 ("grc",      R(r"\bgrc\b|compliance|governance|\bdpo\b|data protection|privacy|iso ?27001|it audit|auditor|risk (analyst|manager|officer|and)|\bisms\b|third[- ]party risk")),
 ("security", R(r"security|cyber|\bsoc\b|pentest|penetration|infosec|\biam\b|\bsiem\b|appsec|vulnerab|\bciso\b|bezpiecze|threat|malware|\bdfir\b|red team|blue team|cissp|\bpam\b|identity (and|&) access|\bedr\b|\bdlp\b|incident response|forensic|fraud")),
 ("data-science",R(r"data scien|statistician|quantitative (analyst|researcher|developer)|\bquant\b|research scientist|applied scientist")),
 ("data-eng", R(r"data engineer|\betl\b|\belt\b|\bdwh\b|data ?warehouse|big ?data|databricks|snowflake|data platform|analytics engineer|\bspark|bigquery|data pipeline|dataops|data architect|data lake|data modell?er|data integration|informatica|talend|\bdbt\b|data developer|data ops|master data|data governance|data steward|data quality|data management|\bmdm\b|data product")),
 ("data-analyst",R(r"data analy|\bbi\b|business intelligence|power ?bi|tableau|reporting|analityk dan|looker|analytics|insight|\bsql analyst|qlik|\bkpi\b|data visuali")),
 ("dba",      R(r"(mysql|postgres\w*|oracle|sql|mongo\w*|database|db2|sybase|redis|elastic\w*)\b.{0,12}(administrator|admin)\b|(administrator|admin)\b.{0,12}(mysql|postgres\w*|oracle|sql|mongo\w*|database|db2)|\bdba\b|database admin|database engineer|administrator baz|baz danych|database (specialist|developer|reliability)|oracle (admin|dba)|sql server (admin|dba)|postgres(ql)? (admin|dba|engineer)")),
 ("qa-auto",  R(r"(qa|test|testing|quality).{0,25}automat|automat.{0,25}(qa|test|testing|quality)|\bsdet\b|developer in test|engineer in test|test automation|automated test|\bselenium|cypress|playwright")),
 ("qa-manual",R(r"\bqa\b|quality assurance|\btester|test engineer|\btesting\b|test analyst|test lead|test manager|test coordinator|testów|testow|quality engineer|\buat\b|test specialist|\btest\b")),
 ("uxui",     R(r"\bux\b|\bui\b|\bui ?/ ?ux|\bux ?/ ?ui|product designer|web designer|graphic designer|visual designer|interaction designer|design system|\bdesigner|figma|service designer|\bux research|user experience|user interface|creative")),
 ("product",  R(r"product owner|product manager|\bpo\b|product lead|head of product|product director|chief product|\bcpo\b|product analyst|product operations|product specialist|product strategist|product management|product marketing")),
 ("pm",       R(r"project manager|scrum master|delivery manager|program(me)? manager|agile coach|release manager|\bpmo\b|kierownik|engineering manager|\bit manager|delivery lead|portfolio manager|project lead|project coordinator|project management|agile (delivery|lead|master)|\bcto\b|head of (engineering|it|development|delivery|technology)|\bvp\b|director|team manager|development manager|program lead|technical program|\btpm\b|transformation manager|account manager|delivery owner")),
 ("architect",R(r"architect|architekt|principal (engineer|consultant)|technical lead (architect)|enterprise|solution(s)? (design|lead)|chief engineer|distinguished")),
 ("aiml",     R(r"\bai\b|\ba\.i\.|machine learning|\bml\b|\bllm|genai|gen ai|generative|\bnlp\b|computer vision|deep learning|prompt|agentic|artificial intelligence|\brag\b|speech|\bcv engineer")),
 ("sre",      R(r"\bsre\b|site reliability|reliability engineer|platform engineer|production engineer")),
 ("devops",   R(r"devops|devsecops|\bci ?/ ?cd\b|release engineer|build engineer|build (and|&) release|infrastructure (engineer|developer|automation|as code)|\biac\b|terraform|kubernetes|\bk8s\b|\bgitops|observability|monitoring engineer|infrastructure specialist")),
 ("cloud",    R(r"(cloud|aws|azure|gcp|google cloud|m365|microsoft 365|office 365).{0,30}(engineer|architect|administrator|admin|specialist|consultant|expert|operations|ops|platform|infrastructure|migration|solution)|(engineer|architect|administrator|admin|specialist|consultant|expert|operations).{0,25}(cloud|aws|azure|gcp|google cloud|m365|microsoft 365)|finops|cloud (engineer|architect)")),
 ("network",  R(r"network|networking|\bccna\b|\bccnp\b|\bccie\b|\bnoc\b|sieci|telecom|\bvoip\b|wireless|firewall|\bwan\b|\blan\b|\bsd-wan|5g|\bran\b|radio")),
 ("sysadmin", R(r"sys ?admin|system administrator|systems administrator|administrator (systemów|it|sieci|windows|linux|infrastruktury)|windows (admin|engineer|server)|linux (admin|engineer|system)|\bwintel\b|vmware|\bit admin|(system|it|network|linux|windows|unix|server|infrastructure|application|platform|sccm|intune|jira|atlassian|teamcenter|sharepoint|m365|ad|active directory|vmware|citrix)\b.{0,15}administrator|administrator.{0,15}(sccm|intune|jira|atlassian|sharepoint|m365|vmware|citrix)|infrastructure (administrator|admin|support)|\bunix\b|\bad ?(admin|engineer)|active directory|exchange (admin|engineer)|\bendpoint|\bmdm (admin|engineer)|intune|storage (engineer|admin)|backup|virtualization|datacenter|data center|\bopenshift|mainframe|\bit operations|it operator")),
 ("support",  R(r"help ?desk|service ?desk|1st line|2nd line|3rd line|first line|second line|l[123]|level [123]|wsparci|technical assistance|it technician|technik it|it specialist|it service|service manager|incident manager|problem manager|change manager|itil|application management|monitoring (specialist|analyst)|(it|technical|application|software|production|desktop|infrastructure|user|product|platform|integration|systems?|support) support|support (engineer|specialist|analyst|technician|agent|lead|consultant|expert)|customer (service|support) engineer")),
 ("lowcode",  R(r"low[- ]?code|no[- ]?code|\brpa\b|power platform|power apps|power automate|outsystems|mendix|appian|uipath|automation anywhere|\bpega\b|robotic process|servicenow|\bbpm\b|workflow|zapier|\bkore\b|salesforce|\bsfdc\b|\bapex\b|dynamics 365 (power|ce)")),
 ("erp",      R(r"\bsap\b|\berp\b|dynamics|navision|\bd365\b|netsuite|abap|odoo|oracle (ebs|fusion|erp|apps|e-business|cloud)|workday|\binfor\b|\bifs\b|\bs/4|\bfico\b|\bmm\b|\bsd\b module|\bmes\b|\bwms\b|\bcrm\b|\bsap\b|\bpeoplesoft|\bjd edwards|\bsiebel|\bcpq\b|\bplm\b|\bmrp\b|\bhcm\b|\bpayroll|\bbc/|\bbw\b|\bhana\b|business central")),
 ("ba",       R(r"business analy|system(s)? analy|requirements|\bit analyst|functional analyst|process analyst|analityk|analyst|\bba\b|business consultant|functional consultant|consultant|techno-functional|process (owner|engineer|specialist)|business process|\bbpa\b|solution analyst|domain expert|business architect")),
]
FE = {"react","angular","vue","vue.js","javascript","typescript","html","css","next.js","svelte","redux","sass","tailwind","jquery","webpack","react native"}
BE = {"java","python",".net","c#","go","golang","php","node.js","nodejs","spring","kotlin","scala","ruby","c++","asp.net","sql","postgresql","mysql","kafka","hibernate","django","flask","fastapi","spring boot","mongodb","rest","microservices","rust","elixir"}
GENERIC = R(r"software|developer|programist|engineer|\bdev\b|\bswe\b|\bsde\b|coder|full ?stack|front ?end|back ?end|tech(nical)? lead|team lead|principal|\bstaff\b|\blead\b|\bexpert\b|\bit specialist|specialist|specjalist|inżynier|konsultant|c\+\+|\bjava|\.net|python|node|golang|\bphp|ruby|scala|kotlin|\bc#|rust|typescript|javascript|react|angular")
MOBILE = R(r"android|\bios\b|iphone|\bmobile|flutter|react native|\bswift|xamarin|kmp|kotlin multiplatform|\bmaui\b|mobil")
DESKTOP = R(r"\bdesktop (app|developer|software|engineer|dev)|\bwpf\b|winforms|\bqt\b|electron|macos (developer|engineer)|windows (developer|application)|\bwinui|\bgui\b|\bc\+\+ developer|\bc\+\+ engineer|\bmfc\b|\bc\+\+")
PHP  = R(r"\bphp\b|laravel|symfony|wordpress|drupal|magento|prestashop|\bcms developer|shopify")
GO   = R(r"golang|\bgo\b ?(developer|engineer|backend|programmer|\(|/|,|\|)|\(go\)|\bgo\b$|\bgo/|/go\b")
SCALA= R(r"\bscala\b|\bakka\b|functional programming|\bhaskell|\berlang|\belixir|\bclojure")
RUBY = R(r"\bruby\b|\brails\b")
FRONT= R(r"front ?end|\breact|angular|\bvue|\bui developer|javascript|typescript|\bhtml|\bcss\b|next\.?js|svelte|web developer|web ui|\bjs\b|\bts\b|frontend|\bweb engineer|\bwebdev")
FULL = R(r"full[ -]?stack")
BACK = R(r"back[ -]?end|\bjava\b|\.net|python|\bc#|node|kotlin|rust|c\+\+|\bapi\b|microservice|\bphp\b|\bgo\b|software (engineer|developer)|developer|programist|\bswe\b|\bsde\b|engineer")

def toks(skills): return {s.strip().lower() for s in (skills or "").split(",") if s.strip()}

def classify(title, skills=""):
    t = (title or "").lower()
    # Go: «Go Developer», «Golang», «(Go)» — проверяем до остальных, чтобы «go» не терялось
    if GO.search(t) and not re.search(r"go[- ]to[- ]market", t) and re.search(r"develop|engineer|programist|backend|golang|\(go\)", t) \
            and not re.search(r"devops|data|security|qa|test", t):
        return "go"
    for role, rx in RULES:
        if role == "sre" and MOBILE.search(t) and not re.search(r"back[ -]?end|front[ -]?end|analy|manager|consultant|designer|owner", t):
            return "mobile"            # мобильные — после QA/дизайна/менеджмента, до инфраструктуры
        if role == "ba":
            break                      # «аналитик/консультант» — последним, после проверки разработчиков ниже
        if role == "aiml" and rx.search(t) and re.search(r"analy|analityk|manager|menedż", t): continue
        if rx.search(t): return role
    ba = dict(RULES)["ba"]
    # разработчики
    if ba.search(t) and not re.search(r"develop|programist|software engineer", t): return "ba"
    if not GENERIC.search(t): return "other"
    if FULL.search(t): return "fullstack"
    if PHP.search(t): return "php"
    if SCALA.search(t): return "scala"
    if RUBY.search(t): return "ruby"
    if GO.search(t): return "go"
    if DESKTOP.search(t) and not re.search(r"back[ -]?end|front[ -]?end", t) and not re.search(r"\bc\+\+\b", t) : return "desktop"
    if re.search(r"back[ -]?end", t): return "backend"
    if FRONT.search(t) and not re.search(r"node", t): return "frontend"
    if re.search(r"node|java\b|\.net|python|\bc#|kotlin|rust|c\+\+", t): return "backend"
    # общее «Software Engineer/Developer» — по навыкам
    k = toks(skills)
    fe = k & FE; be = k & BE
    if fe and be: return "fullstack"
    if fe and not be: return "frontend"
    if "php" in k: return "php"
    if "go" in k or "golang" in k:  return "go"
    if be: return "backend"
    if k & {"aws","azure","gcp","docker","kubernetes","terraform","ansible","jenkins","linux"}: return "devops"
    if re.search(r"software|developer|programist|\bswe\b|\bsde\b|\bdev\b|full|coder|engineer|\bstaff\b|principal|tech(nical)? lead|team lead", t): return "backend"
    return "other"
