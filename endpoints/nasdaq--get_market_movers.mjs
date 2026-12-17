import { nasdaqJson, num, text, rowsOf, ToolError } from '../lib/nasdaq.mjs';

const ID = 'nasdaq--get_market_movers';
const ASSET_CLASSES = ['stocks', 'etf'];

// data.STOCKS also carries MostActiveByDollarVolume and Nasdaq100Movers; only the
// three tables named in the description are returned.
const SECTIONS = {
  mostActiveByShareVolume: 'MostActiveByShareVolume',
  mostAdvanced: 'MostAdvanced',
  mostDeclined: 'MostDeclined',
};

const section = (s) => ({
  asOf: text(s?.dataAsOf),
  lastTradeTimestamp: text(s?.lastTradeTimestamp),
  // headers map the row keys to labels: `change` is share volume in the most-active
  // table and percent change in the advancers/decliners tables.
  headers: s?.table?.headers ?? null,
  rows: rowsOf(s?.table).map((r) => ({
    symbol: text(r.symbol),
    name: text(r.name),
    lastSalePrice: num(r.lastSalePrice),
    lastSaleChange: num(r.lastSaleChange),
    change: num(r.change),
    deltaIndicator: text(r.deltaIndicator),
  })),
});

export const ENDPOINTS = [{
  id: ID,
  provider: 'nasdaq',
  name: 'Get market movers',
  description: 'Top market movers: most active by share volume, most advanced, and most declined. Each section has a table of symbols with price and change data. Dollar-volume and Nasdaq 100 mover sections are not available upstream.',
  price_micros: 0,
  category: 'equities',
  tags: ['finance', 'free', 'no-markup'],
  handler: ID,
  input: {
    type: 'object',
    additionalProperties: false,
    properties: {
      asset_class: { description: 'Asset class: stocks, etf.', type: 'string' },
    },
  },
}];

export const HANDLERS = {
  [ID]: async (input = {}) => {
    const assetClass = String(input.asset_class ?? '').trim().toLowerCase() || 'stocks';
    if (!ASSET_CLASSES.includes(assetClass)) {
      throw new ToolError('invalid_input', `asset_class must be one of ${ASSET_CLASSES.join(', ')}`);
    }
    const json = await nasdaqJson('/api/marketmovers', { assetclass: assetClass });
    // The section group is keyed STOCKS for stocks and ETF (singular) for etfs.
    const group = json?.data?.[assetClass === 'etf' ? 'ETF' : 'STOCKS'];
    if (!group) throw new ToolError('upstream_invalid', 'nasdaq marketmovers returned no tables');

    const tables = {};
    for (const [key, upstreamKey] of Object.entries(SECTIONS)) tables[key] = section(group[upstreamKey]);
    const asOfs = new Set(Object.values(tables).map((t) => t.asOf));
    return { assetClass, asOf: asOfs.size === 1 ? tables.mostActiveByShareVolume.asOf : null, tables };
  },
};
