# nasdaq — hosted server brief

Brief v1, 2026-12-15. Hosted server `nasdaq` in the shared `openoid-servers` image, registered at `https://gateway.openoid.eduardoneville.com` as provider `nasdaq` (keyless).

## Identity

- provider id: `nasdaq`
- directory: `~/projects/openoid-servers/nasdaq`
- display name: Nasdaq
- replaces: the paid `nasdaq` catalog listing (20 endpoints, $0.01/call, x402)
- category: `equities`

## Agent metadata

- keywords: stock quote, ticker, stock price, equity quote, etf quote, mutual fund quote, crypto quote, market index, earnings calendar, stock financials, option chain, stock screener, dividends, short interest, market movers
- aliases: stocks, shares, nasdaq, equities, price history, symbol search, corporate earnings, institutional holders
- not_for: no streaming or intraday ticks; no order execution or trading; no VIN, vehicle or non-market data; `asset_class` values differ per endpoint (inspect before run); some upstream-listed enum values are rejected (`type=SOLD_OUT` on institutional holdings, `asset_class=mutualfunds` on dividends)

## Endpoints

20 endpoints, canonical ids `nasdaq--<operation>`; backend keys are identical (no
`~` here). Table generated from `handler.mjs` (first sentence of each description;
input schemas live in `UPSTREAM.md` and the gateway `/v1/inspect`).

| canonical id | name | one-line |
|---|---|---|
| `nasdaq--get_cryptocurrency_quote` | Get cryptocurrency quote | Real-time cryptocurrency price and daily change. |
| `nasdaq--get_earnings_calendar` | Get earnings calendar | Earnings calendar for a specified date. |
| `nasdaq--get_etf_quote` | Get ETF quote | Real-time quote and details for an ETF including price, net change, percentage change, volume, and market status. |
| `nasdaq--get_index_detail` | Get index detail | Detailed quote data for a specific market index including price, net change, percentage change, daily high/low, previous close, and market status (index volume is null upstream). |
| `nasdaq--get_market_indices` | Get market indices | Returns the full fixed list of Nasdaq indices including the NASDAQ Composite (COMP), with last price, net change, percentage change, daily high/low, and previous close; index volume is null where absent upstream. |
| `nasdaq--get_market_movers` | Get market movers | Top market movers: most active by share volume, most advanced, and most declined. |
| `nasdaq--get_mutual_fund_quote` | Get mutual fund quote | Quote and details for a mutual fund including NAV and daily change. |
| `nasdaq--get_retail_trading_activity` | Get retail trading activity | Retail Trading Activity Tracker (RTAT) showing the top 5 stocks by percent of retail equity flow, with activity percentage change and buy/sell sentiment. |
| `nasdaq--get_stock_dividend_history` | Get dividend history | Dividend history for a stock including ex-dividend date, current yield, annualized dividend, payout ratio, and historical dividend payment records. |
| `nasdaq--get_stock_earnings` | Get earnings results | Earnings data for a stock: reported versus consensus EPS history by quarter. |
| `nasdaq--get_stock_financials` | Get company financials | Financial statements for a stock: Income Statement, Balance Sheet, Cash Flow, and Financial Ratios. |
| `nasdaq--get_stock_historical_quotes` | Get historical quotes | Historical OHLCV price data for a symbol. |
| `nasdaq--get_stock_institutional_holdings` | Get institutional holdings | Institutional holders of a stock, with share counts and a position date per holder row. |
| `nasdaq--get_stock_news` | Get stock news | Latest news headlines for a stock symbol. |
| `nasdaq--get_stock_option_chain` | Get option chain | Options chain data for a stock including calls and puts with strike prices, bid/ask, volume, and open interest. |
| `nasdaq--get_stock_quote` | Get stock quote | Real-time quote for a single equity including last sale price, net change, percentage change, bid/ask, volume, 52-week range, and market status. |
| `nasdaq--get_stock_screener` | Run stock screener | Screen stocks by exchange and market capitalization. |
| `nasdaq--get_stock_sec_filings` | Get SEC filings | SEC filings for a stock symbol including 10-K, 10-Q, 8-K, and other filing types. |
| `nasdaq--get_stock_short_interest` | Get short interest | Short interest history for a stock: settlement dates, short interest counts, average daily share volume, and days to cover. |
| `nasdaq--search_symbols` | Search ticker symbols | Full-text search across stocks, ETFs, funds, and indices by symbol or company name. |

## Runtime contract

- `PORT` env: container sets `8080` (repo default `8787`); `PORT=0` binds an ephemeral port and logs the bound port; the repo does not read `HOST` — `listen(port)` binds all interfaces (IPv4/IPv6), and the container sets `HOST=0.0.0.0`
- `GET /health` → `{"ok":true,"provider":"nasdaq","endpoints":20}`
- `GET /openapi.json` → OpenAPI 3.1; one `POST /v1/run` path (endpoint `enum`, `input` required) and one `GET /health`; per-endpoint input schemas in `components.schemas` keyed by endpoint id
- `POST /v1/run` `{"endpoint":"<id>","input":{…}}` → `200 {"ok":true,"endpoint":"<id>","data":{…}}` or `{"ok":false,"error":{"code","message"}}`
- status map: `400 invalid_input` (malformed/oversized body or handler validation), `404 unknown_endpoint`, `404 not_found` (unknown route), `429 rate_limited`, `502` any other handler error code (`upstream_error`, `upstream_invalid`, `fetch_failure`), `500 internal_error` (unexpected route error)
- body limit 1 MB; no handler timeout wrapper; upstream fetch timeout 20 s
- pacing/cache: 60 s in-process cache keyed by upstream URL, max 200 entries (oldest evicted first); concurrent identical upstream URLs coalesce onto one in-flight fetch (failures are never cached or shared, the next call retries); one upstream request per handler call; upstream 2xx responses are capped at 4 MB (larger bodies abort with `upstream_error`)

## Upstream

- hosts: `https://api.nasdaq.com` (public JSON endpoints); `https://www.nasdaq.com/api/news/topic/articlebysymbol` for stock news
- UA: `nasdaq-free-standin/0.1 (openoid.eduardoneville.com)` — Nasdaq's CDN silently drops HTTP/1.1 requests whose `User-Agent` contains `bot` or `http` (measured 2026-12-14: 20 s hang, zero bytes); this is a descriptive product token, not a spoofed browser session, and no CAPTCHA, proxy rotation or forged session is used
- robots/ToS: `www.nasdaq.com/robots.txt` lists 35 disallows, none blocking `/api/`; Nasdaq's terms still apply to the data; no resale
- quirks: `GET /api/quote/{symbol}/info` requires `assetclass` (`stocks|etf|mutualfunds|crypto|index`); Nasdaq reports bad input/unknown symbols as HTTP 200 with `data:null` and a non-200 `status.rCode`, which `lib/nasdaq.mjs` turns into `invalid_input` (rCode 400) or `upstream_error`; numbers arrive as display strings (`"$338.65"`, `"1,234,567"`, `"0.32%"`, `"(1,234)"` accounting negatives) and are parsed to numbers, `N/A` to `null`; search (`slookup`) has no relevance score, top hit, last sale or market cap; screener `download=true` is not used (2.3 MB, ignores limit/offset); `search_symbols`/screener keep upstream order; news caps at 500 records and rounds small offsets; market movers returns three sections for `stocks`, and `etf` data is byte-identical to stocks; retail activity has only the top 5 rows; option chain drops null expiry header rows; data is delayed/exchange-timestamped as Nasdaq publishes it

## Secrets

None. Keyless; no API key, account or environment variable.

## Hosting

- compose service `nasdaq` in `openoid-gateway/deploy/docker-compose.yml` (project `openoid-gateway`); internal port `8080`; shared image `ghcr.io/eduardoneville/openoid-servers` (built from `deploy/Dockerfile.servers`, Node built-ins only)
- container healthcheck: `GET /health` every 15 s (Dockerfile `HEALTHCHECK`); limits 192 MB RAM / 0.5 CPU; restart `unless-stopped`; no host port published, reachable only on `openoid-gw-net`
- gateway route `https://gateway.openoid.eduardoneville.com` as provider `nasdaq`, keyless; registered from the generated registry at boot
- deploy/update: push the updated submodule commit to `openoid-gateway` `main`; CI rebuilds the image and runs `docker compose up -d`

## Verification

- `node test/smoke.mjs` → one live request per endpoint plus a local server round-trip; prints `1900 ok` (measured 2026-12-15; N varies slightly with live data) and exits 0
- `node test/contract.mjs` → offline contract check (stubbed upstream, no network); prints `contract ok` and exits 0
- contract check (`PORT=8080 node server.mjs`, or host port 8787 with the repo default):
  - `curl -s localhost:8080/health` → `{"ok":true,"provider":"nasdaq","endpoints":20}`
  - `curl -s localhost:8080/openapi.json` → OpenAPI JSON with 20 `components.schemas` entries
  - `curl -s -X POST localhost:8080/v1/run -H 'content-type: application/json' -d '{"endpoint":"nasdaq--get_stock_quote","input":{"symbol":"AAPL"}}'` → `200` with `ok:true`, `endpoint`, numeric `data.lastSalePrice`
- both pass before the gateway registers it

## Pointers

`UPSTREAM.md` (historical reverse-engineering brief, paid listing spec, input schemas), `README.md` (run it, measured gaps vs the paid listing), `AGENTS.md` (rules for editing this repo).
