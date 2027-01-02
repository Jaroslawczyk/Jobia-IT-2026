[English](README.md) · [Русский](README.ru.md) · **Polski**

# Atlas IT — „wybór klasy”

Jednostronicowa aplikacja-przewodnik po ścieżkach i technologiach w IT: rynek w Polsce /
Warszawie / Europie / na świecie, zarobki, popyt i ryzyko zastąpienia roli przez AI.
Interfejs jest dostępny w 16 językach.

Początkowo wszystko było w jednym pliku `Jobia.html`. Teraz kod jest rozdzielony: znaczniki,
style zorganizowane według **SMACSS** i skrypty podzielone na logiczne moduły. Nie ma etapu
budowania.

## Jak uruchomić

Wystarczy otworzyć `index.html` w przeglądarce (dwuklik). Nic nie trzeba budować: skrypty są
zwykłe (nie modułowe), a style wczytuje jeden plik `css/main.css`.

## Oferty: skąd liczby i jak je odświeżyć

Liczby ofert na kartach to **zliczenie rzeczywistych ogłoszeń**, a nie szacunek z udziału
(`js/data/vacancies.js`, obiekt `VAC`). Źródło — JobHunt.pl, agregator portali z ofertami
pracy; dla każdego ogłoszenia analizowane są data publikacji, firma i miasto.

- **Duplikaty usunięte.** Ta sama oferta tej samej firmy (firma + tytuł + miasto) liczy się
  raz; przy ponownej publikacji zostaje pierwsza data.
- **Tylko świeże.** Liczą się aktywne ogłoszenia nie starsze niż pół roku.
- **Filtr „Oferty z okresu”** (w obu trybach): *ten miesiąc* (domyślnie) / *ostatnie 3
  miesiące* / *całość (do pół roku)*. Zmienia liczby na kartach, filtr „ofert od N”,
  sortowanie wg udziału w rynku i sumy przy technologiach.
- Na karcie roli (zakładka „Popyt”) widać sześć najnowszych ofert z linkami do jobhunt.pl.

Uwaga: ogłoszenie jest aktywne ok. 30 dni, więc większość aktywnych ofert pochodzi z
ostatniego miesiąca — okno półroczne dodaje do „tego miesiąca” jeszcze ok. połowę.

Odświeżanie (co miesiąc–dwa):

```bash
mkdir -p /tmp/jh && cd /tmp/jh
curl -sLO https://jobhunt.pl/sitemap/2.xml && curl -sLO https://jobhunt.pl/sitemap/3.xml   # → jh2.xml / jh3.xml
mv 2.xml jh2.xml; mv 3.xml jh3.xml
python3 -I <repo>/tools/vacancies/crawl.py /tmp/jh /tmp/jh/offers.jsonl      # ≈ 40 minut, można przerwać
python3 -I <repo>/tools/vacancies/build.py /tmp/jh/offers.jsonl 2026-12-31 <repo>/js/data/vacancies.js
python3 -I <repo>/tools/vacancies/apply_shares.py                            # udziały ról i Warszawy
```

`build.py` zapisuje też `js/data/offers.js` (pełna lista) obok `vacancies.js`; po odświeżeniu podbij `?v=` tego pliku w `js/render/offers.js`, aby przeglądarka nie zwracała starej kopii.

`classify.py` zawiera reguły „tytuł oferty → rola w atlasie”; `build.py` wypisuje statystyki
(ile duplikatów scalono, ile ofert nie pasuje do żadnej roli). `apply_shares.py` przelicza
`pl.share` i `pl.waw` w `js/data/roles.js` z tych samych danych. Widełki pochodzą
z tych samych ofert: `pay.py` (wywoływany z `build.py`) zapisuje `js/data/pay.js` z medianami osobno dla
UoP i B2B; pola z mniej niż 15 widełkami zachowują wartości z raportów za 2025 rok z `js/data/roles.js`
i są oznaczone *. `robots.txt` portalu
zabrania korzystania z jego API, dlatego skrypty używają tylko sitemapy i zwykłych stron,
po sześć zapytań równolegle.

## Tryb „Oferty” — pełna lista

Trzeci tryb pokazuje **każdą ofertę** (15 394 bez duplikatów) z linkiem do jej strony na
jobhunt.pl, dzięki czemu liczby na kartach można sprawdzić. Filtry: ścieżka, data publikacji
(szybkie okresy 7 dni / 30 dni / ten miesiąc / 3 miesiące / całość lub własne daty od–do),
miasto (Warszawa / zdalnie / Kraków … / inne), poziom oraz wyszukiwanie po tytule, firmie i mieście;
sortowanie wg daty lub firmy. Lista wczytuje się leniwie z `js/data/offers.js` (ok. 2 MB,
≈ 0,5 MB w sieci po kompresji) dopiero po otwarciu trybu. Z karty roli przycisk „Wszystkie
oferty” lub kliknięcie plakietki „PL N ofert” otwiera listę tej roli z tym samym okresem.
Data to `datePosted` ze znaczników JobHunt, czyli data publikacji w agregatorze; na portalu
źródłowym oferta mogła pojawić się wcześniej.

## Wykresy 2020 → 2030 (rynek, rola, technologia)

Wykres rynku jest w karcie faktów, wykres roli — w zakładce „Dynamika 2020–2030”, a wykres
technologii otwiera się po kliknięciu jej karty. Słupki to nowe oferty w miesiącu (ułożone
wg poziomów junior / mid / senior, a na wykresie rynku — wg grup ról), linie to mediany
widełek. Okno dat wybierasz przyciskami (6 mies. … całość), kółkiem myszy (skala),
przeciąganiem (przesuwanie) lub paskiem nawigatora pod wykresem. Podpowiedź pokazuje wartości
i oznacza każdy miesiąc jako *opublikowane / szacunek / prognoza*.

**Co jest prawdziwe, a co nie.** Nie ma opublikowanych serii dla pojedynczych zawodów od 2020
roku, dlatego każdy punkt jest oznaczony w `js/data/history.js`: `src` — opublikowana liczba
(roczne sumy justjoin.it 2021–2025, mediany widełek z 2023 i 2025, udziały poziomów), `est` —
szacunek autora, `fc` — prognoza. Dla roli kształt krzywej wynika z rynku, a udział roli jest
stały (poza AI/ML, frontendem i PM, gdzie opublikowano zmianę); skala jest powiązana z naszymi danymi (w bieżącym miesiącu krzywa daje tyle ofert, ile opublikowano w ostatnich 30 dniach; grudzień to fakt na 31.12 i zgadza się z listą ofert). W podpowiedzi „na liście ofert za miesiąc” to, co jest jeszcze aktywne dla tego miesiąca (starsze ogłoszenia zniknęły); kliknięcie słupka otwiera listę za ten miesiąc.

**Trzy widoki wykresu rynku:** wg poziomu, wg obszaru oraz „Obszary wg poziomu” — wybierasz
junior / middle / senior i widzisz grupy ról tylko w tym poziomie, a niżej ranking konkretnych
kierunków z ostatnich 30 dni. **Filtr miast** (wszystkie, Warszawa, zdalnie, Kraków, Wrocław,
Trójmiasto i inne) działa we wszystkich widokach. Dane: `js/data/cities.js` (GENEROWANE przez
`tools/vacancies/cities.py` z `offers.js`); lista ofert używa tych samych miast. Historii dla miast
nikt nie publikuje: rzeczywiste są liczby z listy ofert, a kształt krzywej jest ogólnopolski.

**Prognoza ma trzy tryby.** „Wg obecnych danych” (trzy scenariusze wzrostu, bez korekty o AI);
„umiarkowane AI” (wariant łagodny: asystenci przyspieszają pracę i przejmują część rutyny,
rekrutacja się nie załamuje) oraz „silne AI” (pesymistyczny dla ofert we wszystkich zawodach:
agenci i narzędzia rozwijają się bardzo szybko, rekrutacja kurczy się wszędzie, juniorzy
prawie znikają). Oba tryby AI (`AIFC.modes` w `history.js`) używają dla każdej roli i ponad 40
technologii rocznej stawki odchylenia w % z uzasadnieniem oraz przesunięcia udziałów poziomów
i widełek. To scenariusze autora, a nie wyliczenia z danych. Na czym się opierają (nowe
modele, zamknięte AI w firmach, dane o rekrutacji) — lista `AIEV` w `history.js`, widoczna pod wykresem rynku.

Zakładka roli pokazuje też, jak zmieniały się wymagania w latach 2020 → 2027
(`js/data/requirements.js`; to przegląd autorski, etap 2027+ to prognoza).

## Struktura

```
index.html                — znaczniki + kolejność wczytywania stylów i skryptów

css/
  main.css                — agregator: @import wszystkich części w kolejności SMACSS
  theme/
    _colors.css           — paleta (zmienne CSS)
  base/                    — gołe znaczniki
    _reset.css             — model pudełkowy, reset marginesów
    _page.css              — tło i czcionka <body>
    _typography.css        — h1, p
    _forms.css             — input, select, fokus
    _tables.css            — tabele (zakładka „Zarobki”)
  layout/                  — duże bloki strony
    _wrap.css              — kontener, górny wiersz
    _grid.css              — siatki kart, dwie kolumny
    _responsive.css        — poprawki dla wąskich ekranów (importowany ostatni)
  modules/                 — samodzielne komponenty
    _intro.css             — tekst wstępny
    _mode-switch.css       — przełącznik trybów
    _region-picker.css     — przyciski regionów
    _card.css              — panel-karta
    _facts.css             — blok faktów
    _chips.css             — chipy-filtry i zakładki
    _toolbar.css           — pasek narzędzi
    _role-card.css         — karta w siatce
    _metrics.css           — plakietka ofert, czas nauki, linki „dokąd prowadzi”, najnowsze oferty
    _chart.css             — wykresy, panel scenariusza AI, oś czasu wymagań
    _section.css           — zwijane sekcje
    _offers.css            — tryb „Oferty”
    _sources.css           — blok „Źródła”
    _modal.css             — okno modalne
    _notes.css             — .note / .fine
    _skill.css             — pozycja umiejętności
    _pros-cons.css         — plusy/minusy, wskaźniki
    _regbox.css            — blok regionalny
    _track.css             — gałąź roli, przycisk-link
  state/
    _is-active.css         — stany aktywne/wybrane (.on, .now, …)

js/
  data/                    — surowe dane (tylko obiekty i tablice)
    config.js              — paleta C, grupy CATS, poziomy L, stałe rynku
    currency.js            — CURRENCY: waluty i kursy do PLN
    learning.js            — LEARN: bazowe szacunki czasu nauki
    roles.js               — ROLES: 39 ścieżek
    vacancies.js           — VAC: oferty bez duplikatów wg miesięcy (GENEROWANY, patrz wyżej)
    offers.js              — OFFERS: pełna lista ofert (GENEROWANY, ładowany leniwie)
    cities.js              — CITYVAC: miasto × rola × poziom (GENEROWANY)
    pay.js                 — PAY: widełki wg ról i technologii (GENEROWANY przez tools/vacancies/pay.py)
    history.js             — HIST: opublikowane punkty i szacunki 2020–2026, scenariusze
                             prognozy do 2030; AIFC — scenariusz „z perspektywą AI”
    requirements.js        — REQ: jak zmieniały się wymagania, 2020 → 2027
    regions.js             — REGIONS: 4 przekroje rynku
    warsaw.js              — WAW_PAY: rzeczywiste warszawskie punkty odniesienia zarobków wg ról
    role-extra.js          — EXTRA: języki, certyfikaty, rynek UE/USA
    alternatives.js        — ALT: alternatywy dla technologii
    ai-risk.js             — AI: ryzyko zastąpienia przez AI
    tools-hardware.js      — TOOLS: sprzęt i narzędzia na start
    tracks.js              — TRACKS: gałęzie w obrębie roli
    frameworks.js          — FW: wybór frameworka
    technologies.js        — TECHS: 71 technologii
    day-in-life.js         — DAY: „Jeden dzień” — spojrzenie na pracę od środka
    i18n/                  — podstawowe tłumaczenia (ru/en/pl, ładowane od razu)
      registry.js          — LANGS: rejestr wszystkich 16 języków (code, name, dir, file)
      ui-strings.js        — I18N: napisy interfejsu ru/en/pl
      langs.js             — CATN, AIWORD (ru/en/pl)
      roles-en.js          — EN: tłumaczenia kart (część czołowa)
      roles-pl.js          — PL: tłumaczenia kart
      kinds.js             — KINDS_EN, KINDS_PL: rodzaje technologii
      tech-i18n.js         — TT: tłumaczenia opisów technologii
      facts-i18n.js        — FACTS: tłumaczenia faktów o rynku
      sources.js           — SOURCES + SRC_RU: blok „Źródła”

js/i18n/                   — pozostałe języki, ładowane LENIWIE po wybraniu
  <code>.js                — TL["<code>"] = { ready, ui, catn, aiword, kinds, … }
                             uk be de fr pt it cs zh hi ar am ti om
                             (ar — RTL). Na razie przetłumaczony jest interfejs;
                             teksty kart — awaryjnie po angielsku.
  core/                    — logika na danych
    state.js               — obiekt state (cały stan interfejsu)
    data-assembly.js       — dołącza EXTRA/AI/TOOLS/TRACKS/FW do ROLES
    helpers.js             — $, fmt, esc, meter, cut, liczba ofert i okresy…
    i18n.js                — t, tr, kindName, aiColor, catOf…
    metrics.js             — money/conv (waluta) + skillWeeks/roleWeeks (czas nauki)
    history-model.js       — miesięczne serie i scenariusze z HIST/AIFC (HM.series)
  render/                  — funkcje rysujące (piszą do kontenerów po id)
    chart.js               — interaktywny wykres SVG (okno dat, podpowiedź, scenariusze)
    offers.js              — tryb „Oferty”: filtry + lista
    chrome.js              — renderChrome: szkielet strony
    regions.js             — renderRegions: regiony + fakty + wykres rynku
    categories.js          — renderCats: chipy grup
    role-grid.js           — visible + cardMoney + renderGrid
    modal-tabs.js          — zawartość zakładek karty roli
    modal.js               — renderModal: okno modalne (rola i technologia)
    tech-view.js           — renderKinds + renderTech
  main.js                  — renderAll, obsługa zdarzeń, pierwsze rysowanie

tools/vacancies/           — odświeżanie danych o ofertach (strona ich nie wczytuje)
  crawl.py                 — sitemap → strony ofert → JSON-LD
  classify.py              — tytuł oferty → rola w atlasie
  cities.py                — js/data/cities.js z offers.js (wywoływane przez build.py)
  build.py                 — scalanie duplikatów, agregacja, js/data/vacancies.js
  apply_shares.py          — przelicza pl.share / pl.waw w roles.js
```

## Kolejność wczytywania skryptów

Jest istotna i ustawiona w `index.html`:

1. `js/data/*` — najpierw dane i tłumaczenia (`vacancies.js` przed `config.js`)
2. `js/core/state.js` → `data-assembly.js` → `helpers.js` → `i18n.js` → `metrics.js` → `history-model.js`
3. `js/render/*` — funkcje rysujące
4. `js/main.js` — podpina zdarzenia i uruchamia pierwsze rysowanie

Wszystkie pliki dzielą jeden globalny zakres (jak w oryginalnym `Jobia.html`), dlatego każda
nazwa jest deklarowana dokładnie raz.

## Przepływ danych (w skrócie)

```
użytkownik klika → zmienia się pole state.* → wywoływane jest render*() →
render*() czyta dane + state, buduje łańcuch HTML → zapisuje do innerHTML
```

## Języki

16 języków: ru, en, pl, uk, be, de, fr, pt, it, cs, zh, hi, ar (RTL), am, ti, om.

- **Leniwe ładowanie**: plik języka (`js/i18n/<code>.js`) jest wczytywany dynamicznym
  `<script>` dopiero po wybraniu języka, więc otwarcie strony nie ciągnie wszystkich
  tłumaczeń. Działa także przy otwarciu `index.html` bezpośrednio z dysku.
- **Łańcuch rezerwowy** dla każdego pola: bieżący język → angielski → rosyjska baza.
- **Kompletność** (`ready` w pakiecie): `full` — przetłumaczone wszystko, także głębokie
  sekcje (**ru, en**); `cards` — interfejs + czołowa część kart, głębokie sekcje wracają do
  en (**pl**); `ui` — przetłumaczony interfejs, cała zawartość kart pochodzi z angielskiego
  (uk, be, de, fr, pt, it, cs, zh, hi, ar, am, ti, om — na tym etapie). Na nieprzetłumaczonych
  zakładkach pojawia się plakietka „sekcja po angielsku”.
- Angielski jest podzielony na 3 pliki wg objętości: `js/i18n/en.js` (programowanie),
  `en-2.js` (dane/infra/bezpieczeństwo/jakość), `en-3.js` (produkt/enterprise + `alt` +
  flaga `ready:"full"`). Ładują się od razu — angielski to uniwersalna rezerwa.
- **RTL**: dla arabskiego na `<html>` ustawiane jest `dir="rtl"`; poprawki w
  `css/state/_rtl.css`. Czcionki zastępcze dla arabskiego, dewanagari, pisma etiopskiego i
  CJK są w `css/base/_page.css`.

### Jak dopisać tłumaczenie języka

Otwórz `js/i18n/<code>.js`, podnieś `ready` do `"cards"` lub `"full"` i dodaj klucze: `roles`
(wg id roli: name, tag, about, path, ai, pros, cons, passive, ult, stack, extra, tracks, fw,
tools, day), `alt`, `facts`, `techW`, `techA`, długie `ui.fn_*`, `ui.lead`, `ui.sources`.
Niewypełnione pola nadal wracają do angielskiego.

## Pozostałe funkcje

- **Waluta** (PLN · EUR · USD · UAH · BYN · RUB). Zarobki liczbowe są przechowywane w PLN i
  przeliczane po kursach z `js/data/currency.js` (wpisane ręcznie; data w polu `updated` —
  obecnie 28.12.2026, BYN wg kursu giełdowego, nie oficjalnego).
- **Filtry (role)**: grupa, technologia, wyszukiwanie, ryzyko AI, próg wejścia, czas nauki „od
  zera”, okres ofert, „ofert od N”. Sortowanie — wg popytu, zarobków, liczby ofert,
  łatwości wejścia, alfabetu.
- **Filtry (technologie)**: rodzaj, wyszukiwanie, grupa ról (dokąd prowadzi), sortowanie
  (alfabet / liczba ról / zarobki senior / oferty).
- **Liczba ofert**: na karcie roli — plakietki „PL N” i „Warszawa N”; w trybie technologii
  każdy link „dokąd prowadzi” pokazuje widełki jun/mid/sen oraz oferty PL + Warszawa. To
  zliczenie rzeczywistych ogłoszeń bez duplikatów (patrz „Oferty” wyżej). Udziały ról
  (`ROLES[].pl.share`) nie nakładają się; każda rola ma własny udział Warszawy (`pl.waw`).
  Sumy za całe okno to `TOTAL_OFFERS` / `WAW_SHARE` w `js/data/config.js` (liczone z `VAC`).
- **Warszawa**: własne widełki UoP/B2B = polska mediana × `WAW_K` (`js/data/config.js`, podstawa
  — No Fluff Jobs, wrzesień 2026) plus rzeczywiste warszawskie punkty odniesienia wg ról z
  `js/data/warsaw.js`.
- **Czas nauki** to szacunek autora (`js/data/learning.js` + `js/core/metrics.js`): dla każdej
  pozycji stosu i łącznie na karcie, osobno „od zera” i „ze zmianą stosu”.
- **Zakładka „Jeden dzień”** — jak wygląda praca od środka, w pierwszej osobie
  (`js/data/day-in-life.js`).

## Co jeszcze do zrobienia

- Doprowadzić zawartość kart do `full` dla 13 języków ze statusem `ui` (ich karty są na razie
  po angielsku). Po jednym języku: w `js/i18n/<code>.js` dodać `roles` (wg id), `alt`, długie
  `ui.fn_*`, `ui.lead`, `ui.sources` i podnieść `ready` do `"full"`. Angielski (`en.js` /
  `en-2.js` / `en-3.js`) to gotowy wzór struktury.
- Dotłumaczyć `pl` z `cards` do `full` (głębokie sekcje).
- Oś czasu „wymagań” i uzasadnienia scenariusza „z perspektywą AI” istnieją tylko po rosyjsku;
  w innych językach pojawia się plakietka.
- Następne odświeżenie rynku (dane odświeżono 31.12.2026): przebudować `VAC` (`tools/vacancies`),
  uruchomić `apply_shares.py`, sprawdzić `WAW_K` (config.js), `yoy` w roles.js, fakty w
  regions.js + facts-i18n.js, blok źródeł (sources.js) i punkty w `history.js`.
