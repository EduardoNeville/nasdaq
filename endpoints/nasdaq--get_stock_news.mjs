import { nasdaqJson, symbolParam, num, clampLimit, clampOffset, text, ToolError } from '../lib/nasdaq.mjs';

const ID = 'nasdaq--get_stock_news';
const ORIGIN = 'https://www.nasdaq.com';
const ASSET_CLASSES = ['stocks', 'etf', 'mutualfunds', 'crypto'];

// Row image/url come back as site-relative paths; imagedomain is the image host.
const abs = (p, base = ORIGIN) => (p ? new URL(String(p), base).href : null);

export const ENDPOINTS = [
  {
    id: ID,
    provider: 'nasdaq',
    name: 'Get stock news',
    description:
      'Latest news headlines for a stock symbol. Returns articles where the symbol appears as primary or related symbol, with title, publisher, description, and publication date.',
    price_micros: 0,
    category: 'equities',
    tags: ['finance', 'free', 'no-markup'],
    handler: ID,
    input: {
      type: 'object',
      additionalProperties: false,
      properties: {
        symbol: { type: 'string', description: 'Stock symbol (e.g. AAPL).' },
        offset: { type: 'integer', description: 'Offset for pagination.' },
        asset_class: { type: 'string', enum: ASSET_CLASSES, description: 'Asset class: stocks, etf, mutualfunds, crypto.' },
        limit: { type: 'integer', description: 'Max results to return.' },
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
    const limit = clampLimit(input.limit, 20, 100);
    const offset = clampOffset(input.offset);

    const json = await nasdaqJson(`${ORIGIN}/api/news/topic/articlebysymbol`, {
      q: `${symbol}|${assetClass}`,
      offset,
      limit,
      fallback: 'true',
    });

    const rows = Array.isArray(json?.data?.rows) ? json.data.rows : [];
    return {
      symbol,
      assetClass,
      offset,
      limit,
      totalRecords: num(json?.data?.totalrecords),
      rows: rows.map((r) => ({
        title: text(r.title),
        description: text(r.description),
        publisher: text(r.publisher),
        created: text(r.created),
        ago: text(r.ago),
        primarySymbol: r.primarysymbol ? String(r.primarysymbol).toUpperCase() : null,
        // primarytopic and related_symbols are "label|id" / "symbol|assetclass".
        primaryTopic: r.primarytopic ? text(String(r.primarytopic).split('|')[0]) : null,
        relatedSymbols: Array.isArray(r.related_symbols) ? r.related_symbols.map((s) => String(s).split('|')[0].toUpperCase()) : [],
        url: abs(r.url),
        image: abs(r.image, r.imagedomain || ORIGIN),
      })),
    };
  },
};
