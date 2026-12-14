import { nasdaqJson, num, text, rowsOf, ToolError } from '../lib/nasdaq.mjs';

const ID = 'nasdaq--get_retail_trading_activity';

// ticker is a two-element tuple: ["NVDA", "NVIDIA Corporation Common Stock"].
const rowOf = (r) => ({
  symbol: text(Array.isArray(r?.ticker) ? r.ticker[0] : r?.ticker),
  activity: num(r?.activity),
  sentiment: text(r?.sentiment),
  deltaIndicator: text(r?.deltaIndicator),
});

export const ENDPOINTS = [{
  id: ID,
  provider: 'nasdaq',
  name: 'Get retail trading activity',
  description: 'Retail Trading Activity Tracker (RTAT) showing the top 5 stocks by percent of retail equity flow, with activity percentage change and buy/sell sentiment.',
  price_micros: 0,
  category: 'equities',
  tags: ['finance', 'free', 'no-markup'],
  handler: ID,
  input: { type: 'object', additionalProperties: false, properties: {} },
}];

export const HANDLERS = {
  [ID]: async () => {
    const json = await nasdaqJson('/api/quote/list-type-extended/RTAT');
    const d = json?.data;
    if (!d?.table) throw new ToolError('upstream_invalid', 'nasdaq returned no RTAT table');
    return {
      title: text(d.title),
      subtitle: text(d.subtitle),
      date: text(d.date),
      rows: rowsOf(d.table).map(rowOf),
    };
  },
};
