import { nasdaqJson, num, clampLimit, clampOffset, text, rowsOf, ToolError } from '../lib/nasdaq.mjs';

const ID = 'nasdaq--get_stock_screener';

// An unknown filter value makes upstream answer with an empty table, so the
// allowlists are what turn a typo into invalid_input instead of zero rows.
const MARKET_CAPS = ['mega', 'large', 'mid', 'small', 'micro', 'nano'];
const EXCHANGES = ['NASDAQ', 'NYSE', 'AMEX'];

export const ENDPOINTS = [{
  id: ID,
  provider: 'nasdaq',
  name: 'Run stock screener',
  description: 'Screen stocks by exchange and market capitalization. Returns paginated results with symbol, name, last sale, change, and market cap. Upstream\'s filter-options list is always null and is not returned.',
  price_micros: 0,
  category: 'equities',
  tags: ['finance', 'free', 'no-markup'],
  handler: ID,
  input: {
    type: 'object',
    additionalProperties: false,
    properties: {
      market_cap: { description: 'Market cap filter: mega, large, mid, small, micro, nano.', type: 'string' },
      offset: { description: 'Offset for pagination.', type: 'integer' },
      limit: { description: 'Max results to return.', type: 'integer' },
      exchange: { description: 'Exchange filter: NASDAQ, NYSE, AMEX.', type: 'string' },
    },
  },
}];

export const HANDLERS = {
  [ID]: async (input = {}) => {
    // limit=0 and limit=999999 both make upstream ship the whole ~7k-row table (~1.4MB).
    const limit = clampLimit(input.limit, 25, 200);
    const params = { tableonly: 'true', limit, offset: clampOffset(input.offset) };

    if (input.market_cap != null && input.market_cap !== '') {
      const marketCap = String(input.market_cap).trim().toLowerCase();
      if (!MARKET_CAPS.includes(marketCap)) {
        throw new ToolError('invalid_input', `market_cap must be one of ${MARKET_CAPS.join(', ')}`);
      }
      params.marketcap = marketCap;
    }
    if (input.exchange != null && input.exchange !== '') {
      const exchange = String(input.exchange).trim().toUpperCase();
      if (!EXCHANGES.includes(exchange)) {
        throw new ToolError('invalid_input', `exchange must be one of ${EXCHANGES.join(', ')}`);
      }
      params.exchange = exchange;
    }

    const json = await nasdaqJson('/api/screener/stocks', params);
    const data = json?.data;
    if (!data) throw new ToolError('upstream_invalid', 'nasdaq screener returned no data');

    const rows = rowsOf(data.table).map((r) => ({
      symbol: text(r.symbol),
      name: text(r.name),
      lastsale: num(r.lastsale),
      netchange: num(r.netchange),
      pctchange: num(r.pctchange),
      marketCap: num(r.marketCap),
      url: text(r.url),
    }));

    return {
      marketCap: params.marketcap ?? null,
      exchange: params.exchange ?? null,
      // Upstream answers an empty result with "Last price as of Jan 1, 0001".
      asOf: rows.length ? text(data.asof) : null,
      totalRecords: num(data.totalrecords),
      limit,
      offset: params.offset,
      headers: data.table?.headers ?? null,
      rows,
    };
  },
};
