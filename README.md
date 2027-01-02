**English** · [Русский](README.ru.md) · [Polski](README.pl.md)

# IT Atlas — “choose your class”

A single-page reference app for IT career tracks and technologies: the market in
Poland / Warsaw / Europe / the world, salaries, demand, and how exposed each role is to
AI replacement. The interface is available in 16 languages.

It started as a single `Jobia.html` file. The code is now split up: markup, styles
organised with **SMACSS**, and scripts grouped into logical modules. There is no build
step.

## Run it

Open `index.html` in a browser (double-click). Nothing to build: the scripts are plain
(non-module) scripts and the styles are pulled in through one file, `css/main.css`.

## Openings: where the numbers come from and how to refresh them

The opening counts on the cards are **counts of real postings**, not estimates from a
share (`js/data/vacancies.js`, object `VAC`). The source is JobHunt.pl, an aggregator of
job portals; for every posting the publication date, company and city are parsed.

- **Duplicates removed.** The same opening at the same company (company + title + city)
  is counted once; if it was reposted, the first date is kept.
- **Recent only.** Only active postings no older than six months are counted.
- **“Openings from” filter** (both modes): *this month* (default) / *last 3 months* /
  *everything (up to 6 months)*. It changes the numbers on the cards, the “openings from N”
  filter, sorting by market share and the sums on technologies.
- On a role card (the “Demand” tab) the six latest openings are listed, with links to
  jobhunt.pl.

Heads-up: a posting stays live for about 30 days, so most active openings were posted in
the last month — the six-month window adds about half as much again on top of “this month”.

Refreshing (every month or two):

```bash
mkdir -p /tmp/jh && cd /tmp/jh
curl -sLO https://jobhunt.pl/sitemap/2.xml && curl -sLO https://jobhunt.pl/sitemap/3.xml   # → jh2.xml / jh3.xml
mv 2.xml jh2.xml; mv 3.xml jh3.xml
python3 -I <repo>/tools/vacancies/crawl.py /tmp/jh /tmp/jh/offers.jsonl      # ≈ 40 minutes, can be interrupted
python3 -I <repo>/tools/vacancies/build.py /tmp/jh/offers.jsonl 2026-12-31 <repo>/js/data/vacancies.js
python3 -I <repo>/tools/vacancies/apply_shares.py                            # role shares and Warsaw shares
```

`build.py` also writes `js/data/offers.js` (the full list) next to `vacancies.js`; bump the `?v=` of that file in `js/render/offers.js` after a refresh so browsers do not serve the old copy.

`classify.py` holds the rules “posting title → role of the atlas”; `build.py` prints
statistics (how many duplicates were merged, how many postings fit no role).
`apply_shares.py` recomputes `pl.share` and `pl.waw` in `js/data/roles.js` from the same
data. Pay ranges come from the same postings: `pay.py` (called by `build.py`) writes
`js/data/pay.js` with medians for UoP and B2B separately; cells with fewer than 15 ranges keep the
2025 report figures from `js/data/roles.js`, marked with *. The portal’s `robots.txt` disallows its API, so the scripts use only the
sitemap and ordinary pages, six requests in parallel.

## “Openings” mode — the full list

The third mode lists **every opening** (15,394 without duplicates), each with a link to its
page on jobhunt.pl, so the counts on the cards can be checked. Filters: track, publication
date (quick periods 7 days / 30 days / this month / 3 months / everything, or your own
from–to dates), city (Warsaw / remote / Kraków … / other), level, and text search over title, company
and city; sorting by date or company. The list is loaded lazily from `js/data/offers.js`
(about 2 MB, ≈ 0.5 MB over the network with compression), only when the mode is opened. From
a role card, the “All openings” button or a click on the “PL N openings” badge opens the list
for that role with the same period. The date is JobHunt’s `datePosted` — the publication
date at the aggregator; the opening may have appeared earlier on the original portal.

## Charts 2020 → 2030 (market, role, technology)

The market chart lives in the facts card, a role’s chart is on its “Trend 2020–2030” tab,
and a technology’s chart opens when you click its card. Bars are new openings per month
(stacked by junior / mid / senior, or by group of roles on the market chart); lines are
median pay bands. Choose the date window with the buttons (6 mo … all), the mouse wheel
(zoom), dragging (pan) or the navigator strip below. The tooltip shows the values and tags
each month as *published / estimate / forecast*.

**What is real and what is not.** No published series exist for individual professions
since 2020, so every point is tagged in `js/data/history.js`: `src` — a published figure
(justjoin.it annual totals for 2021–2025, pay medians for 2023 and 2025, level shares),
`est` — the author’s estimate, `fc` — forecast. For a role the shape of the curve follows
the market and the role’s share is held constant (except AI/ML, frontend and PM, where a
shift has been published); the scale is tied to our data (the curve gives as many openings in the current month as were posted in the last 30 days; December is the fact as of 31 Dec and matches the openings list). In the tooltip, “in the openings list for the month” shows what is still active for that month — older postings are already gone — and clicking a bar opens the list for that month.

**Three views of the market chart:** by level, by field, and “Fields by level” — pick junior /
middle / senior to see the groups of roles within that level only, with a ranking of individual
tracks for the last 30 days below. The **city filter** (all, Warsaw, remote, Kraków, Wrocław,
Tricity and others) applies to all three. Data: `js/data/cities.js` (GENERATED by
`tools/vacancies/cities.py` from `offers.js`); the openings list uses the same cities. No history is
published per city: the numbers from the openings list are real, the curve’s shape is Poland-wide.

**The forecast has three modes.** “On current data” (three growth scenarios, no AI
adjustment); “moderate AI” (the lenient case: assistants speed work up and take part of the
routine, hiring does not collapse); and “strong AI” (pessimistic for openings in every
profession: agents and tools advance very fast, hiring shrinks everywhere, juniors almost
vanish). Both AI modes (`AIFC.modes` in `history.js`) use, for each role and 40+ technologies,
a yearly deviation rate in % with a rationale, plus a shift in level shares and in pay. They are
the author’s scenarios, not calculations from data. What they rest on (new models, private corporate
AI, hiring data) is the `AIEV` list in `history.js`, shown under the market chart.

The role tab also shows how requirements changed, 2020 → 2027 (`js/data/requirements.js`;
an editorial overview, the 2027+ stage is a forecast).

## Structure

```
index.html                — markup + the order in which styles and scripts are loaded

css/
  main.css                — aggregator: @import of every part in SMACSS order
  theme/
    _colors.css           — palette (CSS variables)
  base/                    — bare tags
    _reset.css             — box model, margin reset
    _page.css              — <body> background and font
    _typography.css        — h1, p
    _forms.css             — input, select, focus
    _tables.css            — tables (the “Salaries” tab)
  layout/                  — large page blocks
    _wrap.css              — container, top row
    _grid.css              — card grids, two columns
    _responsive.css        — narrow-screen fixes (imported last)
  modules/                 — self-contained components
    _intro.css             — intro text
    _mode-switch.css       — mode switch
    _region-picker.css     — region buttons
    _card.css              — panel card
    _facts.css             — facts block
    _chips.css             — filter chips and tabs
    _toolbar.css           — toolbar row
    _role-card.css         — card in the grid
    _metrics.css           — openings badge, study time, “where it leads” links, latest openings
    _chart.css             — charts, scenario panel, requirements timeline
    _section.css           — collapsible sections
    _offers.css            — the “Openings” mode
    _sources.css           — “Sources” block
    _modal.css             — modal window
    _notes.css             — .note / .fine
    _skill.css             — skill item
    _pros-cons.css         — pros/cons, indicators
    _regbox.css            — regional block
    _track.css             — role branch, link button
  state/
    _is-active.css         — active/selected states (.on, .now, …)

js/
  data/                    — raw data (objects and arrays only)
    config.js              — palette C, groups CATS, levels L, market constants
    currency.js            — CURRENCY: currencies and PLN exchange rates
    learning.js            — LEARN: baseline study-time estimates
    roles.js               — ROLES: 39 career tracks
    vacancies.js           — VAC: de-duplicated openings by month (GENERATED, see above)
    offers.js              — OFFERS: the full list of openings (GENERATED, loaded lazily)
    cities.js              — CITYVAC: city × role × level (GENERATED)
    pay.js                 — PAY: pay ranges per role and technology (GENERATED by tools/vacancies/pay.py)
    history.js             — HIST: published points and estimates 2020–2026, forecast
                             scenarios to 2030; AIFC — the “with AI outlook” scenario
    requirements.js        — REQ: how requirements changed, 2020 → 2027
    regions.js             — REGIONS: 4 market slices
    warsaw.js              — WAW_PAY: real Warsaw pay reference points per role
    role-extra.js          — EXTRA: languages, certificates, EU/US market
    alternatives.js        — ALT: alternatives to technologies
    ai-risk.js             — AI: risk of replacement by AI
    tools-hardware.js      — TOOLS: hardware and tools to get started
    tracks.js              — TRACKS: branches inside a role
    frameworks.js          — FW: choosing a framework
    technologies.js        — TECHS: 71 technologies
    day-in-life.js         — DAY: “A day in the life” — a view of the work from inside
    i18n/                  — base translations (ru/en/pl, loaded immediately)
      registry.js          — LANGS: registry of all 16 languages (code, name, dir, file)
      ui-strings.js        — I18N: interface strings ru/en/pl
      langs.js             — CATN, AIWORD (ru/en/pl)
      roles-en.js          — EN: card translations (front part)
      roles-pl.js          — PL: card translations
      kinds.js             — KINDS_EN, KINDS_PL: technology kinds
      tech-i18n.js         — TT: technology description translations
      facts-i18n.js        — FACTS: translations of market facts
      sources.js           — SOURCES + SRC_RU: the “Sources” block

js/i18n/                   — other languages, loaded LAZILY on selection
  <code>.js                — TL["<code>"] = { ready, ui, catn, aiword, kinds, … }
                             uk be de fr pt it cs zh hi ar am ti om
                             (ar — RTL). Only the interface is translated so far;
                             card texts fall back to English.
  core/                    — logic on top of the data
    state.js               — the state object (all UI state)
    data-assembly.js       — merges EXTRA/AI/TOOLS/TRACKS/FW into ROLES
    helpers.js             — $, fmt, esc, meter, cut, opening counts and periods…
    i18n.js                — t, tr, kindName, aiColor, catOf…
    metrics.js             — money/conv (currency) + skillWeeks/roleWeeks (study time)
    history-model.js       — monthly series and scenarios from HIST/AIFC (HM.series)
  render/                  — render functions (write into containers by id)
    chart.js               — interactive SVG chart (date window, tooltip, scenarios)
    offers.js              — the “Openings” mode: filters + list
    chrome.js              — renderChrome: page frame
    regions.js             — renderRegions: regions + facts + market chart
    categories.js          — renderCats: group chips
    role-grid.js           — visible + cardMoney + renderGrid
    modal-tabs.js          — contents of the role card tabs
    modal.js               — renderModal: modal window (role and technology)
    tech-view.js           — renderKinds + renderTech
  main.js                  — renderAll, event handlers, first render

tools/vacancies/           — refreshing the openings data (not loaded by the page)
  crawl.py                 — sitemap → posting pages → JSON-LD
  classify.py              — posting title → role of the atlas
  cities.py                — js/data/cities.js from offers.js (called by build.py)
  build.py                 — de-duplication, aggregation, js/data/vacancies.js
  apply_shares.py          — recomputes pl.share / pl.waw in roles.js
```

## Script load order

It matters and is set in `index.html`:

1. `js/data/*` — data and translations first (`vacancies.js` before `config.js`)
2. `js/core/state.js` → `data-assembly.js` → `helpers.js` → `i18n.js` → `metrics.js` → `history-model.js`
3. `js/render/*` — render functions
4. `js/main.js` — attaches events and runs the first render

All files share one global scope (as in the original `Jobia.html`), so each name is
declared exactly once.

## Data flow (short)

```
the user clicks → a state.* field changes → render*() is called →
render*() reads the data + state, builds an HTML string → writes it to innerHTML
```

## Languages

16 languages: ru, en, pl, uk, be, de, fr, pt, it, cs, zh, hi, ar (RTL), am, ti, om.

- **Lazy loading**: a language file (`js/i18n/<code>.js`) is loaded by a dynamic `<script>`
  only when the language is chosen, so opening the page does not pull in every translation.
  It also works when `index.html` is opened directly from disk.
- **Fallback chain** for every field: current language → English → the Russian base.
- **Completeness** (`ready` in the pack): `full` — everything translated, including the deep
  sections (**ru, en**); `cards` — interface + the front part of the cards, deep sections fall
  back to en (**pl**); `ui` — the interface is translated, all card content comes from English
  (uk, be, de, fr, pt, it, cs, zh, hi, ar, am, ti, om — at this stage). Untranslated tabs show
  a “section is in English” banner.
- English is split into 3 files by size: `js/i18n/en.js` (development), `en-2.js`
  (data/infra/security/quality), `en-3.js` (product/enterprise + `alt` + the flag
  `ready:"full"`). They load immediately — English is the universal fallback.
- **RTL**: for Arabic `dir="rtl"` is set on `<html>`; fixes live in `css/state/_rtl.css`. Font
  fallbacks for Arabic, Devanagari, Ethiopic and CJK are in `css/base/_page.css`.

### Adding a translation

Open `js/i18n/<code>.js`, raise `ready` to `"cards"` or `"full"` and add the keys: `roles`
(by role id: name, tag, about, path, ai, pros, cons, passive, ult, stack, extra, tracks, fw,
tools, day), `alt`, `facts`, `techW`, `techA`, the long `ui.fn_*`, `ui.lead`, `ui.sources`.
Fields left empty keep falling back to English.

## More features

- **Currency** (PLN · EUR · USD · UAH · BYN · RUB). Numeric salaries are stored in PLN and
  converted at the rates in `js/data/currency.js` (hand-entered; the date is in the `updated`
  field — currently 28.12.2026, BYN from the exchange rate rather than the official one).
- **Filters (roles)**: group, technology, search, AI risk, entry barrier, study time “from
  scratch”, openings period, “openings from N”. Sorting — by demand, salary, openings,
  ease of entry, alphabet.
- **Filters (technologies)**: kind, search, group of roles (where it leads), sorting
  (alphabet / number of roles / senior salary / openings).
- **Openings**: on a role card — “PL N” and “Warsaw N” badges; in technology mode each
  “where it leads” link shows a jun/mid/sen band and PL + Warsaw openings. These are counts
  of real postings without duplicates (see “Openings” above). Role shares (`ROLES[].pl.share`)
  do not overlap; every role has its own Warsaw share (`pl.waw`). Totals for the whole window
  are `TOTAL_OFFERS` / `WAW_SHARE` in `js/data/config.js` (computed from `VAC`).
- **Warsaw**: its own UoP/B2B bands = the Polish median × `WAW_K` (`js/data/config.js`, based
  on No Fluff Jobs, September 2026) plus real Warsaw reference points per role from
  `js/data/warsaw.js`.
- **Study time** is the author’s estimate (`js/data/learning.js` + `js/core/metrics.js`): per
  stack item and in total on the card, separately “from scratch” and “switching stack”.
- **“A day in the life” tab** — what the work looks like from inside, in the first person
  (`js/data/day-in-life.js`).

## What is still to do

- Bring the card content to `full` for the 13 languages with status `ui` (their cards are
  currently in English). One language at a time: add `roles` (per id), `alt`, the long
  `ui.fn_*`, `ui.lead`, `ui.sources` in `js/i18n/<code>.js` and raise `ready` to `"full"`.
  English (`en.js` / `en-2.js` / `en-3.js`) is a ready template of the structure.
- Bring `pl` from `cards` to `full` (deep sections).
- The “requirements” timeline and the “with AI outlook” rationales exist only in Russian;
  other languages show a banner.
- Next market refresh (data was refreshed on 31.12.2026): rebuild `VAC` (`tools/vacancies`),
  run `apply_shares.py`, check `WAW_K` (config.js), `yoy` in roles.js, the facts in
  regions.js + facts-i18n.js, the sources block (sources.js) and the points in `history.js`.
