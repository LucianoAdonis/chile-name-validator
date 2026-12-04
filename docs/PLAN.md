# Plan and decisions

Research behind this: the "Chilean name validator: data sources and architecture" report
(December 2026). This file records what was built and why, so a later change can tell a
deliberate choice from an accident.

## Goal

Answer one question fast: "if I name my business X, in category Y, will I collide with someone?"
The value over the government's own combined check (Tu Empresa en un Día) is the category view and
fuzzy matching; the official searches are exact-string and category-blind.

## Decisions

1. **One platform: Cloudflare Workers + D1.** The research suggested Convex for the index; D1 won
   on maintenance: the page, the API, the database and WHOIS sockets all live in one Worker and one
   `wrangler.jsonc`, deployed by one command. No second service to keep in sync.
2. **No build step, no framework, one dev dependency (wrangler).** Plain ES modules in the browser
   and the Worker; tests on `node --test`. Nothing to upgrade but wrangler.
3. **Index the bulk data, query the rest live.** INAPI (datos.gob.cl, CC0, JSON datastore) and the
   SII nóminas have no search API worth calling per request, so a monthly job loads them into D1.
   Domains and web search change by the minute, so they are live and cached for 6 hours.
4. **INAPI from datos.gob.cl, not the INAPI search page.** The open data is CC0 and machine
   readable; the INAPI search page sits behind reCAPTCHA. The page links to INAPI for confirmation.
5. **Phonetic keys in an FTS5 index, scoring in code.** D1 returns up to 300 candidates that share a
   Spanish sound-alike word (contentless FTS5 stores only the index), then `src/match/` scores
   spelling, sound and containment. Easy to tune without touching the database.
6. **Imports swap tables atomically.** Rows load into `*_next` tables; the last SQL file renames them
   over the live ones, so a failed import leaves yesterday's data in place.
7. **Social handles are links only.** Probing Instagram or TikTok breaks their terms and gets the
   Worker's IP blocked; a link per platform is honest and free.
8. **Rate limit and cache.** 20 checks a minute per visitor IP, results cached 6 hours, so one
   visitor cannot get the Worker blocked by NIC Chile.

## Cost

Workers Paid, USD 5 a month, covers the Worker, D1 storage (index well under 5 GB) and the
monthly import's writes. Brave Search is optional, about USD 5 per 1,000 searches after USD 5 of
free monthly credit.

## Not done yet (in order of value)

1. Confirm NIC Chile's WHOIS wording for a free and a taken name on the live Worker, and adjust
   `parseNicWhois` if needed (the sandbox this was built in could not reach port 43).
2. First full import on GitHub Actions; check row counts and D1 size in the job log.
3. A per-class view: let the user tick extra Nice classes beyond the category's defaults.
4. Google Places lookup for same-name shops in the same comuna.
5. CMF entity list, only if financial names become a use case.
