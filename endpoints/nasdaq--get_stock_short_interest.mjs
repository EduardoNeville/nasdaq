import { nasdaqJson, symbolParam, num, text, rowsOf, ToolError } from '../lib/nasdaq.mjs';

const ID = 'nasdaq--get_stock_short_interest';
const ASSET_CLASSES = ['stocks', 'etf'];

export const ENDPOINTS = [{
  id: ID,
  provider: 'nasdaq',
  name: 'Get short interest',
  description: 'Short interest history for a stock: settlement dates, short interest counts, average daily share volume, and days to cover. Typically 24 biweekly data points.',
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

    // Upstream spells this one assetClass (capital C), unlike every other endpoint.
    const json = await nasdaqJson(`/api/quote/${symbol}/short-interest`, { assetClass: assetClass });
    const table = json.data?.shortInterestTable;

    // Non-Nasdaq-listed symbols answer data:null ("only supported for Nasdaq
    // Listed stocks"), which is an empty history rather than an error.
    return {
      symbol: decodeURIComponent(symbol),
      asset_class: assetClass,
      headers: table?.headers ?? null,
      rows: rowsOf(table).map((r) => ({
        settlementDate: text(r?.settlementDate),
        interest: num(r?.interest),
        avgDailyShareVolume: num(r?.avgDailyShareVolume),
        daysToCover: num(r?.daysToCover),
      })),
    };
  },
};
