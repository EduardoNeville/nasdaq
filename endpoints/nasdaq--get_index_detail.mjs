import { nasdaqJson, symbolParam, num, text, ToolError } from '../lib/nasdaq.mjs';

const ID = 'nasdaq--get_index_detail';
const DEFAULT_SYMBOL = 'COMP';

// keyStats ships the day range as one display string: "23,278.07 - 23,717.39".
const dayRange = (v) => {
  const [low, high] = String(v ?? '').split(' - ').map(num);
  return { dayLow: low ?? null, dayHigh: high ?? null };
};

export const ENDPOINTS = [{
  id: ID,
  provider: 'nasdaq',
  name: 'Get index detail',
  description: 'Detailed quote data for a specific market index including price, net change, percentage change, daily high/low, previous close, and market status (index volume is null upstream).',
  price_micros: 0,
  category: 'equities',
  tags: ['finance', 'free', 'no-markup'],
  handler: ID,
  input: {
    type: 'object',
    additionalProperties: false,
    properties: {
      symbol: { description: 'Index symbol (e.g. COMP, NDX, NBI).', type: 'string' },
    },
  },
}];

export const HANDLERS = {
  [ID]: async (input = {}) => {
    // The brief makes symbol optional; COMP is the index the description names.
    const symbol = symbolParam(input.symbol, { required: false }) ?? DEFAULT_SYMBOL;
    const json = await nasdaqJson(`/api/quote/${symbol}/info`, { assetclass: 'index' });
    const d = json?.data;
    const p = d?.primaryData;
    if (!p) throw new ToolError('not_found', `nasdaq returned no index quote for ${symbol}`);
    const range = dayRange(d?.keyStats?.dayrange?.value);
    return {
      symbol: text(d.symbol),
      companyName: text(d.companyName),
      exchange: text(d.exchange),
      assetClass: text(d.assetClass),
      marketStatus: text(d.marketStatus),
      lastSalePrice: num(p.lastSalePrice),
      netChange: num(p.netChange),
      percentageChange: num(p.percentageChange),
      deltaIndicator: text(p.deltaIndicator),
      lastTradeTimestamp: text(p.lastTradeTimestamp),
      isRealTime: typeof p.isRealTime === 'boolean' ? p.isRealTime : null,
      volume: num(p.volume),
      previousClose: num(d?.keyStats?.previousclose?.value),
      dayLow: range.dayLow,
      dayHigh: range.dayHigh,
    };
  },
};
