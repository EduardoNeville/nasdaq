# nasdaq — free stand-in

Replaces the paid `nasdaq` listing in the Openoid catalog (20 endpoints,
$0.01/call) with native free handlers hosted at
`https://gateway.openoid.eduardoneville.com` as provider `nasdaq` (keyless).
Every call runs anonymously against Nasdaq's own public JSON endpoints — no key,
no payment, no proxy, no browser session.

The canonical endpoint list, runtime contract, agent metadata and hosting facts
live in [BRIEF.md](BRIEF.md); the historical reverse-engineering brief and input
schemas are in [UPSTREAM.md](UPSTREAM.md).

`handler.mjs` exports `{ PROVIDER, ENDPOINTS, HANDLERS }` and `server.mjs`
exposes them over HTTP. Handlers are grouped in `endpoints/<handler-id>.mjs`;
`lib/nasdaq.mjs` is the shared transport (product User-Agent, 20 s timeout, 60 s
in-memory cache of at most 200 URLs, concurrent identical URLs coalesced onto a
single in-flight fetch, 4 MB cap on upstream response bodies, one upstream
request per call, Nasdaq's HTTP-200-with-`rCode:400` envelopes turned into
`ToolError`).

## Run it

Node 22+, no dependencies.

```sh
node server.mjs            # PORT=8787 by default (the container sets 8080)
node test/smoke.mjs        # live origin, prints "<N> ok" (~1900 shape assertions)
node test/contract.mjs     # offline contract check (no network), prints "contract ok"

curl -s -X POST localhost:8787/v1/run \
  -H 'content-type: application/json' \
  -d '{"endpoint":"nasdaq--get_stock_quote","input":{"symbol":"AAPL"}}'
```

## What is missing versus the paid version

Fields are typed (display strings such as `"$338.65"`, `"1,234,567"`, `"0.32%"`
and accounting `"(1,234)"` become numbers; `N/A` becomes `null`), HTML is
stripped, and nothing is guessed. Where the free source cannot supply a field,
the field is absent or `null` and the gap is listed here.

- **Search (`search_symbols`)** — the only keyless
  endpoint, `slookup`, returns symbol metadata (name, exchange, asset class,
  industry, region). There is **no relevance score**, **no `top_hit`** and **no
  last sale / change / market cap** in the response. Results keep upstream order.
- **Screener** — the paginated payload carries only symbol, name, last sale, net
  change, percent change, market cap and the stock URL. `volume`, `country`,
  `ipoyear`, `industry` and `sector` exist only in the `download=true` form,
  which ignores `limit`/`offset` and ships ~2.3 MB of all 7,321 rows, so it is
  deliberately not used. Upstream's filter-options list is always `null`.
- **Earnings** — `/eps` gives reported EPS versus consensus by quarter. It does
  **not** include the next earnings date or the analyst-estimate count/range the
  paid description implies; adding them would need a second upstream request per
  call, which the contract forbids.
- **Institutional holdings** — `type=SOLD_OUT` is kept in the schema (it is in the
  BRIEF/catalog enum) but Nasdaq rejects it with `Bad Type: SOLD_OUT`; the
  call surfaces `invalid_input`. `TOTAL`, `INCREASED`, `DECREASED`, `NEW` work.
- **Dividends** — `asset_class=mutualfunds` is accepted by the schema and by
  `historical`, but Nasdaq's dividends endpoint rejects it
  (`Invalid or no asset.`). Stocks and ETFs work.
- **Indices / crypto** — index `volume` and crypto `volume`/`bid`/`ask` are empty
  upstream and returned as `null`. `get_market_indices` has no `limit` in the
  brief and upstream ignores one; the full fixed list is returned.
- **Option chain** — the upstream response includes one null expiry-group header
  row per expiry; only real contracts are returned. `limit` is honoured
  server-side.
- **News** — upstream caps a symbol+asset-class feed at 500 records, and small
  `offset` values are rounded to page starts (an upstream quirk, not hidden).
- **Market movers** — the brief's three sections are returned for `stocks`; upstream's
  `MostActiveByDollarVolume` and `Nasdaq100Movers` sections are not. Upstream also
  serves ETF movers byte-identical to stock movers (same symbols and values, only
  the envelope key differs), so `asset_class=etf` changes the label, not the data.
- **Retail trading activity** — only the tracker's published top 5 rows exist.
- **Everything** is delayed/exchange-timestamped as Nasdaq publishes it; there
  is no streaming, websocket, or intraday tick feed. A 60s in-process cache
  serves repeated identical calls.
- **Licensing/ToS** — this is a self-hosted, keyless read of Nasdaq's public web
  API. Nasdaq's terms still apply to the data; do not resell it.

## One origin constraint worth knowing

Nasdaq's CDN silently drops HTTP/1.1 requests whose `User-Agent` contains `bot`
or `http` (verified 2026-12-14: 20s hang, zero bytes). `lib/nasdaq.mjs` sends
`nasdaq-free-standin/0.1 (openoid.eduardoneville.com)` — a descriptive product identifier, not
a spoofed browser or a forged session. No CAPTCHA, proxy rotation, or stealth
technique is used anywhere.

## Status

`node test/smoke.mjs` makes one live request per endpoint and asserts the shape
of every returned object, array and number (plus a local server round-trip);
measured `1900 ok` on 2026-12-15. The hosted runtime contract is in
[BRIEF.md](BRIEF.md).
