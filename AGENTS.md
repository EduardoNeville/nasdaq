# AGENTS — hosted server repo (`nasdaq`)

`nasdaq` is a hosted free stand-in for the paid `nasdaq` listing: a Node 22 ESM
HTTP service (built-ins only) that the gateway at
`https://gateway.openoid.eduardoneville.com` calls as provider `nasdaq`.
`BRIEF.md` is normative for hosting, runtime and agent metadata; `UPSTREAM.md`
holds the historical reverse-engineering brief and input schemas; `README.md`
lists the measured gaps vs the paid listing.

## Commands

- `node --check handler.mjs server.mjs endpoints/*.mjs lib/*.mjs test/*.mjs` — syntax check changed files
- `node --check handler.mjs server.mjs endpoints/*.mjs lib/*.mjs` — syntax check changed files
- `node test/transport.mjs` — offline transport check (stubbed fetch: cache, single-flight, byte cap, error map); prints `transport ok`
- `node test/contract.mjs` — offline contract check, prints `contract ok`
- `node test/smoke.mjs` — live api.nasdaq.com smoke test (all 20 endpoints + server round-trip); must exit 0 and print `<N> ok` (~1900 assertions)
- `node server.mjs` — run locally (`PORT` defaults to 8787; set `PORT=8080` to match the container)
- Contract spot check while running: `GET /health`, `GET /openapi.json`, one `POST /v1/run`

## Never change

- Endpoint ids. Handler keys equal the canonical `nasdaq--<operation>` ids
  (`nasdaq--get_stock_quote`; no `~` here). Keep provider id `nasdaq`.
- Input field names, enums and validation semantics (`ENDPOINTS[].input`),
  including `asset_class` values per endpoint, date formats, limits and offsets.
- Response envelope: `POST /v1/run` → `{ok:true,endpoint,data}` or
  `{ok:false,error:{code,message}}`; `/health` and `/openapi.json` shapes in `BRIEF.md`.
- The upstream hosts (`api.nasdaq.com`, `www.nasdaq.com` news) and the
  `lib/nasdaq.mjs` User-Agent. Nasdaq's CDN blackholes UAs containing `bot` or
  `http`; never replace it with a spoofed browser UA, CAPTCHA, proxy rotation or
  forged session, and never add a path outside Nasdaq's public API.

## Rules

- Node 22 built-ins only: no npm dependencies, no build step, ESM.
- One upstream request per handler call; keep the 60 s cache bounded (max 200
  entries); no streaming or intraday tick feed.
- Typed JSON only: parse Nasdaq's display strings (`"$338.65"`, `"1,234"`,
  `"0.32%"`, `"(1,234)"`) via `lib/nasdaq.mjs`, strip HTML, map `N/A` to `null`,
  never guess; treat non-200 `status.rCode` envelopes as typed errors.
- New endpoint: add `endpoints/…mjs`, list it in `handler.mjs` `GROUPS`, add its
  table row to `BRIEF.md` and its `calls` + `checks` entry in `test/smoke.mjs`.

## Where facts live

- `BRIEF.md` — identity, agent metadata, endpoint table, runtime contract, upstream, hosting, verification
- `UPSTREAM.md` — paid listing spec, origin probing, input schemas
- `README.md` — what it replaces, how to run/smoke, measured gaps vs paid
- `test/smoke.mjs` — the live assertions; `lib/nasdaq.mjs` — transport, parsing, cache

## Done

- `node --check` passes on changed files
- `node test/smoke.mjs` exits 0 and prints `<N> ok` (live Nasdaq)
- `git status` is clean and the commit message names the change
