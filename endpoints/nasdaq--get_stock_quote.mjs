import { nasdaqJson, symbolParam, num, text, ToolError } from '../lib/nasdaq.mjs';

const ID = 'nasdaq--get_stock_quote';
const ASSET_CLASSES = ['stocks', 'etf', 'mutualfunds', 'crypto'];

// keyStats ships ranges as one display string: "243.42 - 360.83".
const range = (v) => {
  const [low, high] = String(v ?? '').split(' - ').map(num);
  return { low: low ?? null, high: high ?? null };
};

// Shared by the four quote endpoints so the shape stays identical across asset
// classes; only stocks carry keyStats, and funds/crypto send "" for bid/ask/volume.
export const fetchQuote = async (symbol, assetClass) => {
  const json = await nasdaqJson(`/api/quote/${symbol}/info`, { assetclass: assetClass });
  const d = json?.data;
  const p = d?.primaryData;
  if (!p) throw new ToolError('not_found', `nasdaq returned no quote for ${symbol}`);
  const data = {
    symbol: text(d.symbol),
    companyName: text(d.companyName),
    exchange: text(d.exchange),
    stockType: text(d.stockType),
    assetClass: text(d.assetClass),
    lastSalePrice: num(p.lastSalePrice),
    netChange: num(p.netChange),
    percentageChange: num(p.percentageChange),
    deltaIndicator: text(p.deltaIndicator),
    lastTradeTimestamp: text(p.lastTradeTimestamp),
    isRealTime: typeof p.isRealTime === 'boolean' ? p.isRealTime : null,
    bidPrice: num(p.bidPrice),
    askPrice: num(p.askPrice),
    volume: num(p.volume),
    marketStatus: text(d.marketStatus),
  };
  if (d.keyStats) {
    data.keyStats = {
      fiftyTwoWeekHighLow: range(d.keyStats.fiftyTwoWeekHighLow?.value),
      dayrange: range(d.keyStats.dayrange?.value),
    };
  }
  return data;
};

export const ENDPOINTS = [{
  id: ID,
  provider: 'nasdaq',
  name: 'Get stock quote',
  description: 'Real-time quote for a single equity including last sale price, net change, percentage change, bid/ask, volume, 52-week range, and market status. Response shape varies by asset class (stocks show keyStats; ETFs and crypto do not).',
  price_micros: 0,
  category: 'equities',
  tags: ['finance', 'free', 'no-markup'],
  handler: ID,
  input: {
    type: 'object',
    additionalProperties: false,
    properties: {
      symbol: { description: 'Stock symbol (e.g. AAPL).', type: 'string' },
      asset_class: { description: 'Asset class: stocks, etf, mutualfunds, crypto.', type: 'string', enum: ASSET_CLASSES },
    },
    required: ['symbol'],
  },
}];

export const HANDLERS = {
  [ID]: async (input = {}) => {
    const assetClass = input.asset_class === undefined ? 'stocks' : String(input.asset_class);
    if (!ASSET_CLASSES.includes(assetClass)) {
      throw new ToolError('invalid_input', `asset_class must be one of ${ASSET_CLASSES.join(', ')}`);
    }
    return fetchQuote(symbolParam(input.symbol), assetClass);
  },
};
