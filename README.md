# Valida tu nombre (chile-name-validator)

Before you commit to a name for a business in Chile, check whether it is already taken **in your
line of business**:

- **Trademarks (INAPI):** live marks with the same or a similar name in the Nice classes of your category.
- **Companies (SII):** active companies with a similar razón social and the same activity codes.
- **Domains:** the `.cl` (WHOIS at NIC Chile) and other TLDs you pick (RDAP).
- **Web presence:** a ready-made Google search. Automatic search via the Brave Search API is
  wired in but off: Brave dropped its free tier in February 2026.
- **Social handles:** prefilled links, because no platform offers an availability API.

Also: compare up to 4 names at once (separate them with commas), ideas for free names when one is
taken, the steps to secure the name with their official fees, share and save-as-PDF, and one static
page per category (`site/rubro/`) for search engines.

The answer is a traffic light per source (red, amber, green) with every hit linked to its source.
It is guidance, not legal advice: confirm with INAPI or a lawyer before filing a trademark.

**Runs for free:** the site and its search index are static files on GitHub Pages; a small
Cloudflare Worker on the free plan does the two things a browser cannot (WHOIS for `.cl`, and
calls that need a secret key or have no CORS).

## How it works

```
GitHub Pages ─ site/ (HTML, CSS, ES modules)
             └ site/index/ (trademark + company index, JSON shards, rebuilt monthly)
                   ▲ the browser fetches only the 1 to 4 shards a name points to
browser ───────────┘
   └──> Cloudflare Worker (free) ─┬─> whois.nic.cl:43   .cl availability
                                  ├─> RDAP              other TLDs
                                  └─> Brave Search      web presence (optional)
```

Matching runs in the browser: a Spanish sound-alike key per word ("Kafé" finds "Café") picks the
shards, then spelling and sound similarity score each candidate, and the category decides how much
a hit matters. Design notes and why: [`docs/PLAN.md`](docs/PLAN.md).

| Path | What it is |
|---|---|
| `site/` | The page: plain HTML, CSS and ES modules, no build step |
| `site/js/core/` | Normalisation, phonetic keys, similarity, traffic-light rules, categories (shared with the Worker and the index builder) |
| `site/js/core/categories.js` | Business categories mapped to Nice classes and SII activity codes. **Edit freely.** |
| `site/js/search.js`, `check.js` | Index lookup and the full check, in the browser |
| `worker/` | The Cloudflare Worker: `/api/domains` and `/api/web` |
| `scripts/seo/pages.mjs` | Writes `site/rubro/*/` and `site/sitemap.xml` from the categories (`npm run seo`; `npm test` fails if they are stale) |
| `site/js/analytics.js` | GoatCounter visit counts on the live domain only: no cookies, no query strings, nothing with DNT/GPC |
| `scripts/build-index/` | Builds `site/index/` from datos.gob.cl (INAPI, CC0) and the SII nóminas |
| `test/` | Tests and sample data (`node --test`, no framework) |

## Run it locally

Needs Node 20 or newer.

```bash
npm install
npm run dev          # builds a tiny sample index, serves site + Worker at http://localhost:8787
npm test             # try "Kumelen" with "Software" for a red result
```

With real data: `npm run index:trial` (2,000 rows per INAPI file plus 2,000 companies) or
`npm run index` (everything: downloads about 100 MB, writes a few hundred MB of JSON), then
`npx wrangler dev`.

## Deploy (one time)

Live at **https://nombre.neorgon.org**. GitHub Pages publishes the page and the index; the
Worker answers on `nombre.neorgon.org`, runs `/api/*` and proxies every other path from Pages
(`PAGES_ORIGIN` in `wrangler.jsonc`), cached at the edge. So the page and the index have one
deploy path (the Pages workflow), the API is same-origin, and the 105,000 index files never
hit the Workers static-assets limit (20,000 free, 100,000 paid).

1. **Pages:** the repository must be public (free GitHub Pages). In Settings > Pages, set
   Source to "GitHub Actions". The first run of the "Site (GitHub Pages)" workflow builds the index
   (20 to 40 minutes) and publishes the site.
2. **Worker** (free Cloudflare account that holds the `neorgon.org` zone):
   `npx wrangler login`, then `npx wrangler deploy`. The `routes` entry makes `nombre.neorgon.org`
   a Workers custom domain, so Cloudflare creates its DNS record and certificate.
3. Optional: secrets `CLOUDFLARE_API_TOKEN` (template "Edit Cloudflare Workers") and
   `CLOUDFLARE_ACCOUNT_ID` in GitHub, so pushes that touch `worker/` redeploy the Worker.
4. Optional web search: get a key at https://brave.com/search/api/ and run
   `npx wrangler secret put BRAVE_API_KEY`. Without it the page offers a "Buscar en Google" link.

`npm run dev` runs the Worker with `--env dev`, which serves `site/` and the sample index locally.

Free-plan limits that matter: Cloudflare Workers 100,000 requests a day (every proxied file counts: a visit
with one check is about 20); GitHub Pages 1 GB site and 100 GB a month of transfer.

## Maintaining it

- **A category maps badly?** Edit `site/js/core/categories.js`; the tests check its shape.
- **Too many or too few red results?** Thresholds live in `site/js/core/score.js`; words that never
  count live in `site/js/core/normalize.js` (`LEGAL_FORMS`, `STOPWORDS`, `DESCRIPTIVE`). Changing
  normalisation changes the keys; the Pages workflow's cache key includes a hash of those files, so
  the next push rebuilds the index by itself.
- **Index caching:** shards are fetched as `index/…json?v=<build date>` and cached for a month at the
  edge; `meta.json` (which names the build) for 5 minutes. A rebuild shows up within minutes.
- **The monthly rebuild** runs on the 5th (06:17 UTC; GitHub often starts it hours late). GitHub
  pauses scheduled workflows after 60 days without repository activity, so the scheduled run
  re-enables its own workflow through the API each month. If it ever shows as disabled anyway,
  enable it in the Actions tab. A failed build keeps the last good index online.
- **The monthly build fails after the SII or INAPI changes a file:** the builder finds columns by
  header name and fails with the headers it saw; the fix is usually one alias in
  `scripts/build-index/sii.mjs` or one field name in `scripts/build-index/inapi.mjs`. The site
  keeps serving the last good index.
- **NIC Chile changes its WHOIS text:** update `parseNicWhois` in `worker/whois.js` and its test.

## Data sources and terms

| Source | Access | Licence / terms |
|---|---|---|
| INAPI trademarks | [datos.gob.cl CKAN datastore](https://datos.gob.cl/dataset/registros-de-marcas), applications and registrations since 2009 | CC0 |
| SII companies | [Nóminas de personas jurídicas](https://www.sii.cl/sobre_el_sii/nominapersonasjuridicas.html) | Public statistics files |
| .cl domains | WHOIS `whois.nic.cl`, one query per check, cached 6 hours | [NIC Chile data policy](https://www.nic.cl/normativa/politica-publicacion-de-datos-cl.pdf) |
| Other domains | RDAP via the [IANA bootstrap](https://data.iana.org/rdap/dns.json) | Per registry |
| Web | [Brave Search API](https://brave.com/search/api/) | Paid per query after the free credit |

Known gaps: marks filed before 2009 that are still in force are not in the open data; sole traders
(personas naturales) and fantasy names are not in the SII files.

## Licence

MIT
