import { nasdaqJson, symbolParam, num, clampLimit, text, rowsOf, ToolError } from '../lib/nasdaq.mjs';

const ID = 'nasdaq--get_stock_option_chain';
const ASSET_CLASSES = ['stocks', 'etf'];

const leg = (r, p) => ({
  last: num(r[`${p}_Last`]),
  change: num(r[`${p}_Change`]),
  bid: num(r[`${p}_Bid`]),
  ask: num(r[`${p}_Ask`]),
  volume: num(r[`${p}_Volume`]),
  openInterest: num(r[`${p}_Openinterest`]),
});

export const ENDPOINTS = [
  {
    id: ID,
    provider: 'nasdaq',
    name: 'Get option chain',
    description:
      'Options chain data for a stock including calls and puts with strike prices, bid/ask, volume, and open interest. Grouped by expiry date.',
    price_micros: 0,
    category: 'equities',
    tags: ['finance', 'free', 'no-markup'],
    handler: ID,
    input: {
      type: 'object',
      additionalProperties: false,
      properties: {
        symbol: { type: 'string', description: 'Stock symbol (e.g. AAPL).' },
        asset_class: { type: 'string', enum: ASSET_CLASSES, description: 'Asset class: stocks, etf.' },
        limit: { type: 'integer', description: 'Max records to return.' },
      },
      required: ['symbol'],
    },
  },
];

export const HANDLERS = {
  async [ID](input = {}) {
    const symbol = decodeURIComponent(symbolParam(input.symbol));
    const assetClass = input.asset_class === undefined ? 'stocks' : String(input.asset_class);
    if (!ASSET_CLASSES.includes(assetClass)) {
      throw new ToolError('invalid_input', `asset_class must be one of ${ASSET_CLASSES.join(', ')}`);
    }
    const limit = clampLimit(input.limit, 20, 250);

    const json = await nasdaqJson(`/api/quote/${encodeURIComponent(symbol)}/option-chain`, {
      assetclass: assetClass,
      limit,
      type: 'All',
    });

    // The table interleaves an expiry-group header row (expirygroup set, strike
    // null) before each expiry's strikes; those carry no quote data.
    const dataRows = rowsOf(json?.data?.table).filter((r) => r.strike !== null && r.strike !== undefined);
    const rows = dataRows.slice(0, limit).map((r) => ({
      expiryDate: text(r.expiryDate),
      strike: num(r.strike),
      call: leg(r, 'c'),
      put: leg(r, 'p'),
    }));

    return {
      symbol,
      assetClass,
      totalRecords: num(json?.data?.totalRecord),
      lastTrade: text(json?.data?.lastTrade),
      rows,
    };
  },
};
