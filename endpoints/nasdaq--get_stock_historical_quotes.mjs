import { nasdaqJson, symbolParam, num, clampLimit, ymd, text, rowsOf, ToolError } from '../lib/nasdaq.mjs';

const ID = 'nasdaq--get_stock_historical_quotes';
const ASSET_CLASSES = ['stocks', 'etf', 'mutualfunds', 'crypto'];

const day = (d) => d.toISOString().slice(0, 10);

export const ENDPOINTS = [{
  id: ID,
  provider: 'nasdaq',
  name: 'Get historical quotes',
  description: 'Historical OHLCV price data for a symbol. Without explicit date range, defaults to one year ending today. Each row contains date, close, volume, open, high, and low.',
  price_micros: 0,
  category: 'equities',
  tags: ['finance', 'free', 'no-markup'],
  handler: ID,
  input: {
    type: 'object',
    additionalProperties: false,
    properties: {
      symbol: { type: 'string', description: 'Stock symbol (e.g. AAPL).' },
      from_date: { type: 'string', description: 'Start date in YYYY-MM-DD format. Omitting defaults to one year ago.' },
      to_date: { type: 'string', description: 'End date in YYYY-MM-DD format. Omitting defaults to today.' },
      asset_class: { type: 'string', enum: ASSET_CLASSES, description: 'Asset class: stocks, etf, mutualfunds, crypto.' },
      limit: { type: 'integer', description: 'Number of records to return.' },
    },
    required: ['symbol'],
  },
}];

export const HANDLERS = {
  async [ID](input = {}) {
    const symbol = symbolParam(input.symbol);

    const assetClass = String(input.asset_class ?? 'stocks').trim().toLowerCase();
    if (!ASSET_CLASSES.includes(assetClass)) {
      throw new ToolError('invalid_input', `asset_class must be one of ${ASSET_CLASSES.join(', ')}`);
    }

    const today = new Date();
    const yearAgo = new Date(today);
    yearAgo.setUTCFullYear(today.getUTCFullYear() - 1);
    const toDate = ymd(input.to_date, day(today));
    const fromDate = ymd(input.from_date, day(yearAgo));

    // Upstream returns 15 rows when limit is absent and never sends more than the
    // range holds (250 for a year); 250 is our cap so a call cannot grow unbounded.
    const limit = clampLimit(input.limit, 15, 250);

    const json = await nasdaqJson(`/api/quote/${symbol}/historical`, {
      assetclass: assetClass,
      fromdate: fromDate,
      todate: toDate,
      limit,
    });
    const table = json.data?.tradesTable;

    // Upstream date strings stay MM/DD/YYYY; only the numeric display strings are parsed.
    return {
      symbol: decodeURIComponent(symbol),
      from_date: fromDate,
      to_date: toDate,
      totalRecords: num(json.data?.totalRecords),
      headers: table?.headers ?? null,
      rows: rowsOf(table).map((r) => ({
        date: text(r?.date),
        close: num(r?.close),
        volume: num(r?.volume),
        open: num(r?.open),
        high: num(r?.high),
        low: num(r?.low),
      })),
    };
  },
};
