// Live shape check: every handler once against api.nasdaq.com, then a server
// round-trip. `node test/smoke.mjs` prints "<N> ok" and exits 0.
import { ENDPOINTS, HANDLERS } from '../handler.mjs';
import { createServer } from '../server.mjs';

let n = 0;
const ok = (cond, label) => {
  if (!cond) throw new Error(label);
  n++;
};

const numOrNull = (v) => v === null || (typeof v === 'number' && Number.isFinite(v));
const keys = (obj, names, label) => {
  for (const k of names) ok(Object.hasOwn(obj ?? {}, k), `${label}: missing key ${k}`);
};
const rows = (v, label) => {
  ok(Array.isArray(v), `${label}: not an array`);
  ok(v.length > 0, `${label}: empty`);
  return v;
};

const day = (d) => d.toISOString().slice(0, 10);
const weekday = (count) => {
  const out = [];
  const d = new Date();
  while (out.length < count) {
    if (d.getUTCDay() !== 0 && d.getUTCDay() !== 6) out.push(day(d));
    d.setUTCDate(d.getUTCDate() - 1);
  }
  return out;
};
const thirtyDaysAgo = day(new Date(Date.now() - 30 * 86_400_000));

// [id, input] in handler order; each block below asserts the live shape.
const calls = [
  ['nasdaq--get_cryptocurrency_quote', { symbol: 'BTC' }],
  ['nasdaq--get_earnings_calendar', null],
  ['nasdaq--get_etf_quote', { symbol: 'QQQ' }],
  ['nasdaq--get_index_detail', { symbol: 'COMP' }],
  ['nasdaq--get_market_indices', {}],
  ['nasdaq--get_market_movers', { asset_class: 'stocks' }],
  ['nasdaq--get_mutual_fund_quote', { symbol: 'VFIAX' }],
  ['nasdaq--get_retail_trading_activity', {}],
  ['nasdaq--get_stock_dividend_history', { symbol: 'AAPL' }],
  ['nasdaq--get_stock_earnings', { symbol: 'AAPL' }],
  ['nasdaq--get_stock_financials', { symbol: 'AAPL', frequency: 1 }],
  ['nasdaq--get_stock_historical_quotes', { symbol: 'AAPL', from_date: thirtyDaysAgo, to_date: day(new Date()) }],
  ['nasdaq--get_stock_institutional_holdings', { symbol: 'AAPL' }],
  ['nasdaq--get_stock_news', { symbol: 'AAPL' }],
  ['nasdaq--get_stock_option_chain', { symbol: 'AAPL', limit: 10 }],
  ['nasdaq--get_stock_quote', { symbol: 'AAPL' }],
  ['nasdaq--get_stock_screener', { market_cap: 'mega', limit: 5 }],
  ['nasdaq--get_stock_sec_filings', { symbol: 'AAPL', limit: 5 }],
  ['nasdaq--get_stock_short_interest', { symbol: 'AAPL' }],
  ['nasdaq--search_symbols', { query: 'apple', limit: 5 }],
];

const checks = {
  'nasdaq--get_cryptocurrency_quote'(d) {
    keys(d, ['symbol', 'companyName', 'lastSalePrice', 'netChange', 'percentageChange', 'marketStatus'], 'crypto');
    ok(d.symbol === 'BTC', 'crypto: symbol');
    ok(numOrNull(d.lastSalePrice) && typeof d.lastSalePrice === 'number', 'crypto: lastSalePrice not a number');
  },

  'nasdaq--get_earnings_calendar'(d) {
    keys(d, ['date', 'asOf', 'headers', 'rows'], 'calendar');
    ok(/^\d{4}-\d{2}-\d{2}$/.test(d.date), 'calendar: date');
    for (const r of rows(d.rows, 'calendar.rows')) {
      keys(r, ['time', 'symbol', 'name', 'marketCap', 'epsForecast', 'eps', 'surprise', 'lastYearEPS'], 'calendar row');
      ok(typeof r.symbol === 'string' && r.symbol.length > 0, 'calendar row: symbol');
      ok(numOrNull(r.marketCap) && numOrNull(r.epsForecast) && numOrNull(r.surprise), 'calendar row: not num/null');
    }
  },

  'nasdaq--get_etf_quote'(d) {
    keys(d, ['symbol', 'lastSalePrice', 'netChange', 'percentageChange', 'volume', 'marketStatus'], 'etf');
    ok(d.symbol === 'QQQ', 'etf: symbol');
    ok(typeof d.lastSalePrice === 'number', 'etf: lastSalePrice not a number');
  },

  'nasdaq--get_index_detail'(d) {
    keys(d, ['symbol', 'lastSalePrice', 'netChange', 'percentageChange', 'dayLow', 'dayHigh', 'previousClose'], 'index detail');
    ok(d.symbol === 'COMP', 'index detail: symbol');
    ok(typeof d.lastSalePrice === 'number', 'index detail: lastSalePrice not a number');
    ok(numOrNull(d.dayLow) && numOrNull(d.dayHigh), 'index detail: day range not num/null');
  },

  'nasdaq--get_market_indices'(d) {
    ok(typeof d.count === 'number' && d.count > 0, 'indices: count');
    ok(Array.isArray(d.indices) && d.indices.length === d.count, 'indices: count/array mismatch');
    ok(d.indices.some((i) => i.symbol === 'COMP'), 'indices: COMP missing');
    for (const i of d.indices.slice(0, 5)) {
      keys(i, ['symbol', 'lastSalePrice', 'netChange', 'percentageChange', 'high', 'low'], 'index row');
      ok(typeof i.lastSalePrice === 'number' && numOrNull(i.netChange) && numOrNull(i.high), 'index row: not num/null');
    }
  },

  'nasdaq--get_market_movers'(d) {
    keys(d, ['assetClass', 'asOf', 'tables'], 'movers');
    ok(d.assetClass === 'stocks', 'movers: assetClass');
    for (const name of ['mostActiveByShareVolume', 'mostAdvanced', 'mostDeclined']) {
      ok(rows(d.tables[name].rows, `movers.${name}.rows`), `movers.${name}`);
      const r = d.tables[name].rows[0];
      keys(r, ['symbol', 'name', 'lastSalePrice', 'lastSaleChange', 'change', 'deltaIndicator'], `movers ${name} row`);
      ok(typeof r.symbol === 'string' && numOrNull(r.lastSalePrice) && numOrNull(r.change), `movers ${name} row: shape`);
    }
  },

  'nasdaq--get_mutual_fund_quote'(d) {
    keys(d, ['symbol', 'companyName', 'lastSalePrice', 'netChange', 'percentageChange', 'bidPrice', 'askPrice', 'volume'], 'fund');
    ok(d.symbol === 'VFIAX', 'fund: symbol');
    ok(typeof d.lastSalePrice === 'number' && d.bidPrice === null && d.volume === null, 'fund: NAV/null bid/volume');
  },

  'nasdaq--get_retail_trading_activity'(d) {
    keys(d, ['title', 'date', 'rows'], 'retail');
    for (const r of rows(d.rows, 'retail.rows')) {
      keys(r, ['symbol', 'activity', 'sentiment', 'deltaIndicator'], 'retail row');
      ok(typeof r.symbol === 'string' && numOrNull(r.activity), 'retail row: shape');
    }
  },

  'nasdaq--get_stock_dividend_history'(d) {
    keys(d, ['symbol', 'exDividendDate', 'dividendYield', 'annualizedDividend', 'payoutRatio', 'dividends'], 'dividends');
    ok(d.symbol === 'AAPL', 'dividends: symbol');
    ok(numOrNull(d.dividendYield) && numOrNull(d.annualizedDividend), 'dividends: yield not num/null');
    for (const r of rows(d.dividends, 'dividends.dividends')) {
      keys(r, ['exOrEffDate', 'type', 'amount', 'paymentDate'], 'dividend row');
      ok(typeof r.exOrEffDate === 'string' && numOrNull(r.amount), 'dividend row: shape');
    }
  },

  'nasdaq--get_stock_earnings'(d) {
    keys(d, ['symbol', 'earningsPerShare'], 'earnings');
    ok(d.symbol === 'AAPL', 'earnings: symbol');
    const eps = rows(d.earningsPerShare, 'earnings.earningsPerShare');
    ok(eps.some((q) => q.type === 'PreviousQuarter' && typeof q.earnings === 'number' && typeof q.surprise === 'number'), 'earnings: no reported quarter');
    for (const q of eps) {
      keys(q, ['type', 'period', 'consensus', 'earnings', 'surprise'], 'earnings row');
      ok(numOrNull(q.consensus) && numOrNull(q.earnings) && numOrNull(q.surprise), 'earnings row: not num/null');
    }
  },

  'nasdaq--get_stock_financials'(d) {
    keys(d, ['symbol', 'frequency', 'incomeStatementTable', 'balanceSheetTable', 'cashFlowTable', 'financialRatiosTable'], 'financials');
    ok(d.frequency === 1 && d.symbol === 'AAPL', 'financials: symbol/frequency');
    for (const table of ['incomeStatementTable', 'balanceSheetTable', 'cashFlowTable', 'financialRatiosTable']) {
      for (const r of rows(d[table].rows, `financials.${table}.rows`)) {
        ok(typeof r.value1 === 'string', `financials.${table}: value1 label`);
        ok(numOrNull(r.value2), `financials.${table}: value2 not num/null`);
      }
    }
  },

  'nasdaq--get_stock_historical_quotes'(d) {
    keys(d, ['symbol', 'from_date', 'to_date', 'totalRecords', 'rows'], 'historical');
    ok(d.symbol === 'AAPL' && typeof d.totalRecords === 'number', 'historical: symbol/totalRecords');
    const bars = rows(d.rows, 'historical.rows');
    ok(bars.some((b) => typeof b.close === 'number'), 'historical: no numeric close');
    for (const b of bars) {
      keys(b, ['date', 'close', 'volume', 'open', 'high', 'low'], 'historical row');
      ok(typeof b.date === 'string' && /^\d{2}\/\d{2}\/\d{4}$/.test(b.date), 'historical row: date');
      ok([b.close, b.volume, b.open, b.high, b.low].every(numOrNull), 'historical row: not num/null');
    }
  },

  'nasdaq--get_stock_institutional_holdings'(d) {
    keys(d, ['symbol', 'type', 'ownershipSummary', 'activePositions', 'holdingsTransactions'], 'holdings');
    ok(d.symbol === 'AAPL' && d.type === 'TOTAL', 'holdings: symbol/type');
    ok(Array.isArray(d.ownershipSummary) && d.ownershipSummary.length > 0, 'holdings: ownershipSummary empty');
    const h = d.holdingsTransactions;
    keys(h, ['totalRecords', 'headers', 'rows'], 'holdings holdingsTransactions');
    ok(typeof h.totalRecords === 'number', 'holdings: totalRecords');
    for (const r of rows(h.rows, 'holdings.rows')) {
      keys(r, ['ownerName', 'date', 'sharesHeld', 'sharesChange', 'marketValue'], 'holder row');
      ok(typeof r.ownerName === 'string' && numOrNull(r.sharesHeld) && numOrNull(r.marketValue), 'holder row: shape');
    }
  },

  'nasdaq--get_stock_news'(d) {
    keys(d, ['symbol', 'assetClass', 'totalRecords', 'rows'], 'news');
    ok(d.symbol === 'AAPL' && typeof d.totalRecords === 'number', 'news: symbol/totalRecords');
    for (const r of rows(d.rows, 'news.rows')) {
      keys(r, ['title', 'publisher', 'created', 'url', 'relatedSymbols', 'primaryTopic'], 'news row');
      ok(typeof r.title === 'string' && typeof r.publisher === 'string', 'news row: title/publisher');
      ok(Array.isArray(r.relatedSymbols) && (r.url === null || typeof r.url === 'string'), 'news row: url/relatedSymbols');
    }
  },

  'nasdaq--get_stock_option_chain'(d) {
    keys(d, ['symbol', 'assetClass', 'totalRecords', 'rows'], 'options');
    ok(d.symbol === 'AAPL' && typeof d.totalRecords === 'number', 'options: symbol/totalRecords');
    for (const r of rows(d.rows, 'options.rows')) {
      keys(r, ['expiryDate', 'strike', 'call', 'put'], 'option row');
      ok(typeof r.expiryDate === 'string' && typeof r.strike === 'number', 'option row: expiry/strike');
      for (const leg of [r.call, r.put]) {
        keys(leg, ['last', 'change', 'bid', 'ask', 'volume', 'openInterest'], 'option leg');
        ok(Object.values(leg).every(numOrNull), 'option leg: not num/null');
      }
    }
  },

  'nasdaq--get_stock_quote'(d) {
    keys(d, ['symbol', 'companyName', 'lastSalePrice', 'netChange', 'percentageChange', 'bidPrice', 'askPrice', 'volume', 'marketStatus', 'keyStats'], 'quote');
    ok(d.symbol === 'AAPL', 'quote: symbol');
    ok(typeof d.lastSalePrice === 'number', 'quote: lastSalePrice not a number');
    keys(d.keyStats, ['fiftyTwoWeekHighLow', 'dayrange'], 'quote.keyStats');
    ok(numOrNull(d.keyStats.fiftyTwoWeekHighLow.low) && numOrNull(d.keyStats.dayrange.high), 'quote: ranges not num/null');
  },

  'nasdaq--get_stock_screener'(d) {
    keys(d, ['marketCap', 'exchange', 'asOf', 'totalRecords', 'limit', 'headers', 'rows'], 'screener');
    ok(d.marketCap === 'mega' && typeof d.totalRecords === 'number', 'screener: marketCap/totalRecords');
    ok(d.rows.length <= d.limit, 'screener: rows exceed limit');
    for (const r of rows(d.rows, 'screener.rows')) {
      keys(r, ['symbol', 'name', 'lastsale', 'netchange', 'pctchange', 'marketCap', 'url'], 'screener row');
      ok(typeof r.symbol === 'string' && numOrNull(r.lastsale) && numOrNull(r.marketCap), 'screener row: shape');
    }
  },

  'nasdaq--get_stock_sec_filings'(d) {
    keys(d, ['symbol', 'totalRecords', 'latest', 'headers', 'rows'], 'filings');
    ok(d.symbol === 'AAPL' && typeof d.totalRecords === 'number', 'filings: symbol/totalRecords');
    ok(Array.isArray(d.latest) && d.latest.length > 0, 'filings: latest empty');
    for (const r of rows(d.rows, 'filings.rows')) {
      keys(r, ['formType', 'filed', 'period', 'htmlLink', 'docLink'], 'filing row');
      ok(typeof r.formType === 'string' && typeof r.filed === 'string', 'filing row: formType/filed');
    }
  },

  'nasdaq--get_stock_short_interest'(d) {
    keys(d, ['symbol', 'asset_class', 'headers', 'rows'], 'short interest');
    ok(d.symbol === 'AAPL', 'short interest: symbol');
    for (const r of rows(d.rows, 'short interest.rows')) {
      keys(r, ['settlementDate', 'interest', 'avgDailyShareVolume', 'daysToCover'], 'short interest row');
      ok(typeof r.settlementDate === 'string' && /^\d{2}\/\d{2}\/\d{4}$/.test(r.settlementDate), 'short interest row: date');
      ok(numOrNull(r.interest) && numOrNull(r.daysToCover), 'short interest row: not num/null');
    }
  },

  'nasdaq--search_symbols'(d) {
    keys(d, ['query', 'limit', 'results'], 'search');
    ok(d.query === 'apple', 'search: query echo');
    const results = rows(d.results, 'search.results');
    ok(results.some((r) => r.symbol === 'AAPL'), 'search: AAPL missing');
    for (const r of results) {
      keys(r, ['symbol', 'name', 'asset', 'exchange', 'industry'], 'search row');
      ok(typeof r.symbol === 'string' && r.name !== undefined, 'search row: shape');
    }
  },
};

// Calendar rows come from live listings, so a market holiday on the most recent
// weekday leaves the table empty; walk back a few days before calling it a gap.
async function earningsCalendar() {
  const dates = weekday(5);
  for (const date of dates) {
    const data = await HANDLERS['nasdaq--get_earnings_calendar']({ date });
    if (data.rows.length) return data;
  }
  return HANDLERS['nasdaq--get_earnings_calendar']({ date: dates[0] });
}

const serverAssertions = async () => {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const health = await fetch(`${base}/health`).then((r) => r.json());
    ok(health.ok === true && health.provider === 'nasdaq' && health.endpoints === 20, 'server: /health');

    const run = await fetch(`${base}/v1/run`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ endpoint: 'nasdaq--get_stock_quote', input: { symbol: 'AAPL' } }),
    });
    const roundTrip = await run.json();
    ok(run.status === 200 && roundTrip.ok === true, 'server: /v1/run status');
    ok(roundTrip.endpoint === 'nasdaq--get_stock_quote' && roundTrip.data.symbol === 'AAPL', 'server: /v1/run payload');

    const missing = await fetch(`${base}/v1/run`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ endpoint: 'nope', input: {} }),
    });
    const missingBody = await missing.json();
    ok(missing.status === 404 && missingBody.error.code === 'unknown_endpoint', 'server: unknown endpoint');
  } finally {
    server.close();
  }
};

try {
  for (const [id, input] of calls) {
    const data = id === 'nasdaq--get_earnings_calendar' ? await earningsCalendar() : await HANDLERS[id](input);
    ok(data && typeof data === 'object', `${id}: no object`);
    checks[id](data);
  }
  await serverAssertions();
  console.log(`${n} ok`);
} catch (e) {
  console.error(`FAIL: ${e.message}`);
  process.exit(1);
}
