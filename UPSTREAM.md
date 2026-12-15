# Nasdaq (`nasdaq`) — UPSTREAM — reverse-engineering brief (historical)

Generated 2026-12-14 from `~/projects/openoid/data/catalog.json` and
`data/harvest/details.jsonl`. Everything below was measured from this host; re-verify before trusting it.

## What the paid listing sells

Stock, ETF and fund quotes, company financials, earnings, options chains, screeners and market movers from Nasdaq.

- catalog: **20 endpoints**, `access: x402`, billed x402 on eip155:8453, eip155:143
- price range: 0.01 – 0.01 USD per call
- the marketplace documents it at `https://parse.bot/marketplace/nasdaq-com-api` — a generated scraper page, not an API

## The origin

- base URLs: `https://api.nasdaq.com`, `https://www.nasdaq.com`
- wall: none — plain JSON API

| url | measured 2026-12-14 | note |
|---|---|---|
| `https://api.nasdaq.com/api/quote/AAPL/info?assetclass=stocks` | 200 application/json 1436B | quote envelope { data: { symbol, companyName, primaryData } } |
| `https://api.nasdaq.com/api/analyst/AAPL/earnings-forecast` | 200 application/json 2023B | quarterlyForecast |
| `https://www.nasdaq.com/robots.txt` | 200 text/plain | 35 disallows, none blocking /api/ |

## What the workspace already verified

- verdict: **keyless** — Stock/ETF/crypto quotes, earnings, indices, market movers, options

- `keyless` Nasdaq Public API — https://api.nasdaq.com/api/quote/AAPL/info?assetclass=stocks (200, 1139B) Requires assetclass parameter (stocks/etf/fund); works with browser User-Agent; covers quotes, indices, movers

## The specification you must reproduce

### `nasdaq--~get_cryptocurrency_quote`
- **Get cryptocurrency quote** — `GET /get_cryptocurrency_quote`
- price: $0.0100 (fixed), category `equities`, tags `finance`
- Real-time cryptocurrency price and daily change. Coverage limited to major coins supported by Nasdaq (confirmed: BTC, ETH). Unsupported symbols return an upstream error.
- input spec (ODP, verbatim):
```json
{
 "queryParams": {
  "additionalProperties": false,
  "type": "object",
  "properties": {
   "symbol": {
    "description": "Crypto symbol (e.g. BTC, ETH).",
    "type": "string"
   }
  },
  "required": [
   "symbol"
  ]
 }
}
```
### `nasdaq--~get_earnings_calendar`
- **Get earnings calendar** — `GET /get_earnings_calendar`
- price: $0.0100 (fixed), category `equities`, tags `finance`
- Earnings calendar for a specified date. Past dates include actual EPS and surprise; future dates include EPS forecasts and analyst estimates.
- input spec (ODP, verbatim):
```json
{
 "queryParams": {
  "additionalProperties": false,
  "type": "object",
  "properties": {
   "date": {
    "description": "Calendar date in YYYY-MM-DD format. Omitting defaults to today.",
    "type": "string"
   }
  }
 }
}
```
### `nasdaq--~get_etf_quote`
- **Get ETF quote** — `GET /get_etf_quote`
- price: $0.0100 (fixed), category `equities`, tags `finance`
- Real-time quote and details for an ETF including price, net change, percentage change, volume, and market status.
- input spec (ODP, verbatim):
```json
{
 "queryParams": {
  "additionalProperties": false,
  "type": "object",
  "properties": {
   "symbol": {
    "description": "ETF symbol (e.g. QQQ).",
    "type": "string"
   }
  },
  "required": [
   "symbol"
  ]
 }
}
```
### `nasdaq--~get_index_detail`
- **Get index detail** — `GET /get_index_detail`
- price: $0.0100 (fixed), category `equities`, tags `finance`
- Detailed quote data for a specific market index including price, net change, percentage change, volume, and daily high/low.
- input spec (ODP, verbatim):
```json
{
 "queryParams": {
  "additionalProperties": false,
  "type": "object",
  "properties": {
   "symbol": {
    "description": "Index symbol (e.g. COMP, NDX, NBI).",
    "type": "string"
   }
  }
 }
}
```
### `nasdaq--~get_market_indices`
- **Get market indices** — `GET /get_market_indices`
- price: $0.0100 (fixed), category `equities`, tags `finance`
- Current values for the NASDAQ Composite index (COMP) including last price, net change, percentage change, volume, and daily high/low.
- input spec (ODP, verbatim):
```json
{
 "queryParams": {
  "additionalProperties": true,
  "type": "object",
  "properties": {}
 }
}
```
### `nasdaq--~get_market_movers`
- **Get market movers** — `GET /get_market_movers`
- price: $0.0100 (fixed), category `equities`, tags `finance`
- Top market movers: most active by share volume, most advanced, most declined, most active by dollar volume, and Nasdaq 100 movers. Each section has a table of symbols with price and change data.
- input spec (ODP, verbatim):
```json
{
 "queryParams": {
  "additionalProperties": false,
  "type": "object",
  "properties": {
   "asset_class": {
    "description": "Asset class: stocks, etf.",
    "type": "string"
   }
  }
 }
}
```
### `nasdaq--~get_mutual_fund_quote`
- **Get mutual fund quote** — `GET /get_mutual_fund_quote`
- price: $0.0100 (fixed), category `equities`, tags `finance`
- Quote and details for a mutual fund including NAV and daily change. Mutual funds show isRealTime=false and have no bid/ask/volume data.
- input spec (ODP, verbatim):
```json
{
 "queryParams": {
  "additionalProperties": false,
  "type": "object",
  "properties": {
   "symbol": {
    "description": "Mutual fund symbol (e.g. VFIAX).",
    "type": "string"
   }
  },
  "required": [
   "symbol"
  ]
 }
}
```
### `nasdaq--~get_retail_trading_activity`
- **Get retail trading activity** — `GET /get_retail_trading_activity`
- price: $0.0100 (fixed), category `equities`, tags `finance`
- Retail Trading Activity Tracker (RTAT) showing the top 5 stocks by percent of retail equity flow, with activity percentage change and buy/sell sentiment.
- input spec (ODP, verbatim):
```json
{
 "queryParams": {
  "additionalProperties": true,
  "type": "object",
  "properties": {}
 }
}
```
### `nasdaq--~get_stock_dividend_history`
- **Get dividend history** — `GET /get_stock_dividend_history`
- price: $0.0100 (fixed), category `equities`, tags `finance`
- Dividend history for a stock including ex-dividend date, current yield, annualized dividend, payout ratio, and historical dividend payment records.
- input spec (ODP, verbatim):
```json
{
 "queryParams": {
  "additionalProperties": false,
  "type": "object",
  "properties": {
   "symbol": {
    "description": "Stock symbol (e.g. AAPL).",
    "type": "string"
   },
   "asset_class": {
    "description": "Asset class: stocks, etf, mutualfunds.",
    "type": "string"
   }
  },
  "required": [
   "symbol"
  ]
 }
}
```
### `nasdaq--~get_stock_earnings`
- **Get earnings results** — `GET /get_stock_earnings`
- price: $0.0100 (fixed), category `equities`, tags `finance`
- Earnings data for a stock: EPS history (previous and upcoming quarters with consensus vs actual) and upcoming earnings date with analyst forecast information.
- input spec (ODP, verbatim):
```json
{
 "queryParams": {
  "additionalProperties": false,
  "type": "object",
  "properties": {
   "symbol": {
    "description": "Stock symbol (e.g. AAPL).",
    "type": "string"
   }
  },
  "required": [
   "symbol"
  ]
 }
}
```
### `nasdaq--~get_stock_financials`
- **Get company financials** — `GET /get_stock_financials`
- price: $0.0100 (fixed), category `equities`, tags `finance`
- Financial statements for a stock: Income Statement, Balance Sheet, Cash Flow, and Financial Ratios. Returns 4 periods of data (annual or quarterly based on frequency parameter).
- input spec (ODP, verbatim):
```json
{
 "queryParams": {
  "additionalProperties": false,
  "type": "object",
  "properties": {
   "symbol": {
    "description": "Stock symbol (e.g. AAPL).",
    "type": "string"
   },
   "frequency": {
    "description": "1 for annual, 2 for quarterly.",
    "type": "integer"
   }
  },
  "required": [
   "symbol"
  ]
 }
}
```
### `nasdaq--~get_stock_historical_quotes`
- **Get historical quotes** — `GET /get_stock_historical_quotes`
- price: $0.0100 (fixed), category `equities`, tags `finance`
- Historical OHLCV price data for a symbol. Without explicit date range, defaults to one year ending today. Each row contains date, close, volume, open, high, and low.
- input spec (ODP, verbatim):
```json
{
 "queryParams": {
  "additionalProperties": false,
  "type": "object",
  "properties": {
   "symbol": {
    "description": "Stock symbol (e.g. AAPL).",
    "type": "string"
   },
   "from_date": {
    "description": "Start date in YYYY-MM-DD format. Omitting defaults to one year ago.",
    "type": "string"
   },
   "to_date": {
    "description": "End date in YYYY-MM-DD format. Omitting defaults to today.",
    "type": "string"
   },
   "asset_class": {
    "description": "Asset class: stocks, etf, mutualfunds, crypto.",
    "type": "string"
   },
   "limit": {
    "description": "Number of records to return.",
    "type": "integer"
   }
  },
  "required": [
   "symbol"
  ]
 }
}
```
### `nasdaq--~get_stock_institutional_holdings`
- **Get institutional holdings** — `GET /get_stock_institutional_holdings`
- price: $0.0100 (fixed), category `equities`, tags `finance`
- Institutional holders of a stock, with share counts and a position date per holder row. The rows are NOT one quarter's snapshot: each holder's latest filing is returned, so one response can mix quarters (e.g. Q4 2025, Q2 2026 and Q3 2026), and an older parent manager row (e.g. Vanguard Group) can sit next to newer rows for its affiliate entities. Read each row's own period date, not a single response-level date.
- input spec (ODP, verbatim):
```json
{
 "queryParams": {
  "additionalProperties": false,
  "type": "object",
  "properties": {
   "symbol": {
    "description": "Stock symbol (e.g. AAPL).",
    "type": "string"
   },
   "limit": {
    "description": "Max records to return in holdingsTransactions.",
    "type": "integer"
   },
   "type": {
    "description": "Holdings type filter: TOTAL, INCREASED, DECREASED, NEW, SOLD_OUT.",
    "type": "string"
   }
  },
  "required": [
   "symbol"
  ]
 }
}
```
### `nasdaq--~get_stock_news`
- **Get stock news** — `GET /get_stock_news`
- price: $0.0100 (fixed), category `equities`, tags `finance`
- Latest news headlines for a stock symbol. Returns articles where the symbol appears as primary or related symbol, with title, publisher, description, and publication date.
- input spec (ODP, verbatim):
```json
{
 "queryParams": {
  "additionalProperties": false,
  "type": "object",
  "properties": {
   "symbol": {
    "description": "Stock symbol (e.g. AAPL).",
    "type": "string"
   },
   "offset": {
    "description": "Offset for pagination.",
    "type": "integer"
   },
   "asset_class": {
    "description": "Asset class: stocks, etf, mutualfunds, crypto.",
    "type": "string"
   },
   "limit": {
    "description": "Max results to return.",
    "type": "integer"
   }
  },
  "required": [
   "symbol"
  ]
 }
}
```
### `nasdaq--~get_stock_option_chain`
- **Get option chain** — `GET /get_stock_option_chain`
- price: $0.0100 (fixed), category `equities`, tags `finance`
- Options chain data for a stock including calls and puts with strike prices, bid/ask, volume, and open interest. Grouped by expiry date.
- input spec (ODP, verbatim):
```json
{
 "queryParams": {
  "additionalProperties": false,
  "type": "object",
  "properties": {
   "symbol": {
    "description": "Stock symbol (e.g. AAPL).",
    "type": "string"
   },
   "asset_class": {
    "description": "Asset class: stocks, etf.",
    "type": "string"
   },
   "limit": {
    "description": "Max records to return.",
    "type": "integer"
   }
  },
  "required": [
   "symbol"
  ]
 }
}
```
### `nasdaq--~get_stock_quote`
- **Get stock quote** — `GET /get_stock_quote`
- price: $0.0100 (fixed), category `equities`, tags `finance`
- Real-time quote for a single equity including last sale price, net change, percentage change, bid/ask, volume, 52-week range, and market status. Response shape varies by asset class (stocks show keyStats; ETFs and crypto do not).
- input spec (ODP, verbatim):
```json
{
 "queryParams": {
  "additionalProperties": false,
  "type": "object",
  "properties": {
   "symbol": {
    "description": "Stock symbol (e.g. AAPL).",
    "type": "string"
   },
   "asset_class": {
    "description": "Asset class: stocks, etf, mutualfunds, crypto.",
    "type": "string"
   }
  },
  "required": [
   "symbol"
  ]
 }
}
```
### `nasdaq--~get_stock_screener`
- **Run stock screener** — `GET /get_stock_screener`
- price: $0.0100 (fixed), category `equities`, tags `finance`
- Screen stocks by exchange and market capitalization. Returns paginated results with symbol, name, last sale, change, and market cap. Also returns available filter option values.
- input spec (ODP, verbatim):
```json
{
 "queryParams": {
  "additionalProperties": false,
  "type": "object",
  "properties": {
   "market_cap": {
    "description": "Market cap filter: mega, large, mid, small, micro, nano.",
    "type": "string"
   },
   "offset": {
    "description": "Offset for pagination.",
    "type": "integer"
   },
   "limit": {
    "description": "Max results to return.",
    "type": "integer"
   },
   "exchange": {
    "description": "Exchange filter: NASDAQ, NYSE, AMEX.",
    "type": "string"
   }
  }
 }
}
```
### `nasdaq--~get_stock_sec_filings`
- **Get SEC filings** — `GET /get_stock_sec_filings`
- price: $0.0100 (fixed), category `equities`, tags `finance`
- SEC filings for a stock symbol including 10-K, 10-Q, 8-K, and other filing types. Returns filing metadata with links to view documents.
- input spec (ODP, verbatim):
```json
{
 "queryParams": {
  "additionalProperties": false,
  "type": "object",
  "properties": {
   "symbol": {
    "description": "Stock symbol (e.g. AAPL).",
    "type": "string"
   },
   "limit": {
    "description": "Max records to return.",
    "type": "integer"
   }
  },
  "required": [
   "symbol"
  ]
 }
}
```
### `nasdaq--~get_stock_short_interest`
- **Get short interest** — `GET /get_stock_short_interest`
- price: $0.0100 (fixed), category `equities`, tags `finance`
- Short interest history for a stock: settlement dates, short interest counts, average daily share volume, and days to cover. Typically 24 biweekly data points.
- input spec (ODP, verbatim):
```json
{
 "queryParams": {
  "additionalProperties": false,
  "type": "object",
  "properties": {
   "symbol": {
    "description": "Stock symbol (e.g. AAPL).",
    "type": "string"
   },
   "asset_class": {
    "description": "Asset class: stocks, etf.",
    "type": "string"
   }
  },
  "required": [
   "symbol"
  ]
 }
}
```
### `nasdaq--~search_symbols`
- **Search ticker symbols** — `GET /search_symbols`
- price: $0.0100 (fixed), category `equities`, tags `finance`
- Full-text search across stocks, ETFs, funds, and indices by symbol or company name. Returns scored results with metadata (exchange, asset type, market cap) and real-time market data (last sale, change, percent change). Results are relevance-ranked; the top_hit field surfaces the single best match.
- input spec (ODP, verbatim):
```json
{
 "queryParams": {
  "additionalProperties": false,
  "type": "object",
  "properties": {
   "query": {
    "description": "Search keyword (symbol or company name).",
    "type": "string"
   },
   "limit": {
    "description": "Max results to return.",
    "type": "integer"
   }
  },
  "required": [
   "query"
  ]
 }
}
```
