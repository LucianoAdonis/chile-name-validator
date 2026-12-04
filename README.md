# Valida tu nombre (chile-name-validator)

Before you commit to a name for a business in Chile, check whether it is already taken **in your
line of business**:

- **Trademarks (INAPI):** live marks with the same or a similar name in the Nice classes of your category.
- **Companies (SII):** active companies with a similar razón social and the same activity codes.
- **Domains:** the `.cl` (WHOIS at NIC Chile) and other TLDs you pick (RDAP).
- **Web presence:** a web search restricted to Chile (Brave Search API, optional).
- **Social handles:** prefilled links, because no platform offers an availability API.

The answer is a traffic light per source (red, amber, green) with every hit linked to its source.
It is guidance, not legal advice: confirm with INAPI or a lawyer before filing a trademark.

## How it works

```
 browser ──> Cloudflare Worker ──> D1 index (INAPI marks + SII companies, rebuilt monthly)
               │
               ├─> whois.nic.cl (port 43)  .cl availability
               ├─> RDAP (IANA bootstrap)   other TLDs
               └─> Brave Search API        web presence (optional)
```

One Worker serves both the page (`public/`) and the API (`src/`). Matching works on a phonetic
Spanish key ("Kafé" finds "Café") plus spelling similarity, then a category decides how much a hit
matters. Design notes and the decisions behind them: [`docs/PLAN.md`](docs/PLAN.md).

| Path | What it is |
|---|---|
| `public/` | The page: plain HTML, CSS and ES modules, no build step |
| `src/worker.js` | API routes: `/api/check`, `/api/categories`, `/api/status` |
| `src/check.js` | Runs every source in parallel and builds the report |
| `src/match/` | Normalisation, phonetic keys, similarity, traffic-light rules |
| `src/data/categories.js` | Business categories mapped to Nice classes and SII activity codes. **Edit freely.** |
| `src/sources/` | One file per source |
| `scripts/import/` | Builds the index from datos.gob.cl (INAPI, CC0) and the SII nóminas |
| `schema.sql` | D1 tables |
| `test/` | Unit tests and sample data (`node --test`, no test framework) |

## Run it locally

Needs Node 20 or newer.

```bash
npm install
npm run db:init      # create the local D1 tables
npm run db:sample    # load a tiny sample index from test/fixtures
npm run dev          # http://localhost:8787  (try "Kumelen" with "Software")
npm test
```

To try the real data locally: `npm run import:trial` (2,000 rows per INAPI file plus 2,000
companies), then `scripts/import/load.sh build/sql --local`. The full import (`npm run import`)
downloads about 100 MB and writes a few hundred MB of SQL.

## Deploy (one time)

1. Cloudflare account on the **Workers Paid** plan (USD 5 a month). The free plan's D1 write limit
   (100,000 rows a day) is far below one import.
2. `npx wrangler login`, then `npx wrangler d1 create chile-name-validator` and paste the printed
   `database_id` into `wrangler.jsonc`.
3. In GitHub, Settings > Secrets and variables > Actions, add `CLOUDFLARE_API_TOKEN` (a token from
   the "Edit Cloudflare Workers" template with D1 Edit added) and `CLOUDFLARE_ACCOUNT_ID`.
4. Push to `main`: the Deploy workflow tests, creates the tables and deploys.
5. Run the **Import data** workflow once by hand (Actions > Import data > Run workflow). After that it
   runs on the 5th of every month.
6. Optional web search: get a key at https://brave.com/search/api/ and run
   `npx wrangler secret put BRAVE_API_KEY`. Without it the page shows a "Buscar en Google" link instead.

## Maintaining it

- **A category maps badly?** Edit `src/data/categories.js`; the tests check its shape.
- **Too many or too few red results?** Thresholds live in `src/match/score.js`, words that never
  count live in `src/match/normalize.js` (`LEGAL_FORMS`, `STOPWORDS`, `DESCRIPTIVE`).
- **An import fails after the SII or INAPI changes a file:** the importer finds columns by header name
  and fails with the headers it saw, so the fix is usually one alias in `scripts/import/sii.mjs`
  or one field name in `scripts/import/inapi.mjs`.
- **NIC Chile changes its WHOIS text:** update `parseNicWhois` in `src/sources/whois.js` and its test.

## Data sources and terms

| Source | Access | Licence / terms |
|---|---|---|
| INAPI trademarks | [datos.gob.cl CKAN datastore](https://datos.gob.cl/dataset/registros-de-marcas), applications and registrations since 2009 | CC0 |
| SII companies | [Nóminas de personas jurídicas](https://www.sii.cl/sobre_el_sii/nominapersonasjuridicas.html) | Public statistics files |
| .cl domains | WHOIS `whois.nic.cl`, one query per check, cached 6 hours | [NIC Chile data policy](https://www.nic.cl/normativa/politica-publicacion-de-datos-cl.pdf) |
| Other domains | RDAP via the [IANA bootstrap](https://data.iana.org/rdap/dns.json) | Per registry |
| Web | [Brave Search API](https://brave.com/search/api/) | Paid per query |

Known gaps: marks filed before 2009 that are still in force are not in the open data; sole traders
(personas naturales) and fantasy names are not in the SII files.

## Licence

MIT
