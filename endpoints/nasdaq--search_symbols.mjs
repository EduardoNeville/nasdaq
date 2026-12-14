import { nasdaqJson, clampLimit, text, ToolError } from '../lib/nasdaq.mjs';

const ID = 'nasdaq--search_symbols';

export const ENDPOINTS = [{
  id: ID,
  provider: 'nasdaq',
  name: 'Search ticker symbols',
  description: 'Full-text search across stocks, ETFs, funds, and indices by symbol or company name. Returns scored results with metadata (exchange, asset type, market cap) and real-time market data (last sale, change, percent change). Results are relevance-ranked; the top_hit field surfaces the single best match.',
  price_micros: 0,
  category: 'equities',
  tags: ['finance', 'free', 'no-markup'],
  handler: ID,
  input: {
    type: 'object',
    additionalProperties: false,
    properties: {
      query: { description: 'Search keyword (symbol or company name).', type: 'string' },
      limit: { description: 'Max results to return.', type: 'integer' },
    },
    required: ['query'],
  },
}];

export const HANDLERS = {
  [ID]: async (input = {}) => {
    const query = String(input.query ?? '').trim();
    if (!query) throw new ToolError('invalid_input', 'query is required');
    // The path segment is upstream's own result cap, so limit costs no extra request.
    const limit = clampLimit(input.limit, 10, 50);

    const json = await nasdaqJson(`/api/autocomplete/slookup/${limit}`, { search: query });
    const rows = json?.data;
    if (!Array.isArray(rows)) throw new ToolError('upstream_invalid', 'nasdaq autocomplete returned no data array');

    // Upstream sends score/top_hit as null and no quote fields, so results keep their
    // incoming order and nothing here claims a relevance rank.
    return {
      query,
      limit,
      results: rows.slice(0, limit).map((r) => ({
        symbol: text(r.symbol),
        name: text(r.name),
        asset: text(r.asset),
        exchange: text(r.exchange),
        mrktCategory: text(r.mrktCategory),
        subCategory: text(r.subCategory),
        industry: text(r.industry),
        region: text(r.region),
        nasdaq100: text(r.nasdaq100),
      })),
    };
  },
};
