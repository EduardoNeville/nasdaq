import { nasdaqJson, num, text, ToolError } from '../lib/nasdaq.mjs';

const ID = 'nasdaq--get_market_indices';

// Upstream ignores any limit/offset here: /api/quote/indices is a single 60-row
// list. Chart epoch fields (chartOpenTime/chartCloseTime) are dropped because
// the published description only promises quote + high/low.
const indexOf = (r) => ({
  symbol: text(r?.symbol),
  companyName: text(r?.companyName),
  lastSalePrice: num(r?.lastSalePrice),
  previousClose: num(r?.previousClose),
  netChange: num(r?.netChange),
  percentageChange: num(r?.percentageChange),
  volume: num(r?.volume),
  deltaIndicator: text(r?.deltaIndicator),
  high: num(r?.high),
  low: num(r?.low),
  timeStamp: text(r?.timeStamp),
  datetime: text(r?.datetime),
});

export const ENDPOINTS = [{
  id: ID,
  provider: 'nasdaq',
  name: 'Get market indices',
  description: 'Returns the full fixed list of Nasdaq indices including the NASDAQ Composite (COMP), with last price, net change, percentage change, daily high/low, and previous close; index volume is null where absent upstream.',
  price_micros: 0,
  category: 'equities',
  tags: ['finance', 'free', 'no-markup'],
  handler: ID,
  input: { type: 'object', additionalProperties: false, properties: {} },
}];

export const HANDLERS = {
  [ID]: async () => {
    const json = await nasdaqJson('/api/quote/indices');
    if (!Array.isArray(json?.data)) {
      throw new ToolError('upstream_invalid', 'nasdaq returned no index list');
    }
    const indices = json.data.map(indexOf);
    return { count: indices.length, indices };
  },
};
