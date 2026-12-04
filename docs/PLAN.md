# Plan and decisions

Research behind this: the "Chilean name validator: data sources and architecture" report
(December 2026). This file records what was built and why, so a later change can tell a
deliberate choice from an accident.

## Goal

Answer one question fast: "if I name my business X, in category Y, will I collide with someone?"
The value over the government's own combined check (Tu Empresa en un Día) is the category view and
fuzzy matching; the official searches are exact-string and category-blind.

## Decisions

1. **Free hosting: GitHub Pages for the site and the index, a free Cloudflare Worker for the rest.**
   First built on Workers Paid + D1 (USD 5 a month); moved on 2026-12-04 when the owner chose free
   hosting. Convex was considered and rejected: its free plan caps storage at 0.5 GB and database
   I/O at 1 GB a month, and the index plus its monthly reload exceed both.
2. **No build step, no framework, one dev dependency (wrangler).** Plain ES modules in the browser
   and the Worker; tests on `node --test`. Nothing to upgrade but wrangler.
3. **The index is static JSON shards.** Every name gets phonetic keys; a record is written into the
   shard of each key's first 4 characters. A query fetches 1 to 4 shards and scores in the browser.
   No database to run, back up or pay for; the cost is some duplication (a record sits in up to
   4 shards) and a larger first download for very common sounds.
4. **Rebuilt monthly, swapped atomically.** The Pages workflow builds the whole index, then publishes
   it in one deployment; a failed build leaves the last good site in place. Pushes in between reuse
   the month's index from the Actions cache.
5. **INAPI from datos.gob.cl, not the INAPI search page.** The open data is CC0 and machine readable;
   the INAPI search page sits behind reCAPTCHA. The page links to INAPI for confirmation.
6. **The Worker does only what needs a server:** WHOIS over TCP for `.cl` (NIC Chile has no RDAP),
   RDAP (many registries send no CORS headers), and web search (the key must stay secret).
   Results are cached 6 hours and visitors are rate limited, so one visitor cannot get it blocked.
7. **Social handles are links only.** Probing Instagram or TikTok breaks their terms and gets the
   Worker's IP blocked; a link per platform is honest and free.

## Cost

USD 0: GitHub Pages (public repository), GitHub Actions (public repositories are free), Cloudflare
Workers free plan. Brave Search is optional, about USD 5 per 1,000 searches after USD 5 of free
monthly credit.

## Not done yet (in order of value)

1. Confirm NIC Chile's WHOIS wording for a free and a taken name on the live Worker, and adjust
   `parseNicWhois` if needed (the sandbox this was built in could not reach port 43).
2. First full index build on GitHub Actions; check row counts, size and file count in the job log
   (GitHub Pages allows 1 GB).
3. A per-class view: let the user tick extra Nice classes beyond the category's defaults.
4. Google Places lookup for same-name shops in the same comuna.
5. CMF entity list, only if financial names become a use case.
