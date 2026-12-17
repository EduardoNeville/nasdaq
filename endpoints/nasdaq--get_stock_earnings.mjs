import { nasdaqJson, symbolParam, num } from '../lib/nasdaq.mjs';

const id = 'nasdaq--get_stock_earnings';

export const ENDPOINTS = [
  {
    id,
    provider: 'nasdaq',
    name: 'Get earnings results',
    description:
      'Earnings data for a stock: reported versus consensus EPS history by quarter. The next earnings date and analyst forecast count and range are not returned by the free endpoint.',
    price_micros: 0,
    category: 'equities',
    tags: ['finance', 'free', 'no-markup'],
    handler: id,
    input: {
      type: 'object',
      additionalProperties: false,
      properties: {
        symbol: { description: 'Stock symbol (e.g. AAPL).', type: 'string' },
      },
      required: ['symbol'],
    },
  },
];

export const HANDLERS = {
  async [id](input = {}) {
    const path = `/api/quote/${symbolParam(input.symbol)}/eps`;
    const data = (await nasdaqJson(path))?.data;
    const eps = Array.isArray(data?.earningsPerShare) ? data.earningsPerShare : [];

    return {
      symbol: String(data?.symbol ?? input.symbol).toUpperCase(),
      earningsPerShare: eps.map((q) => {
        const consensus = num(q.consensus);
        const earnings = num(q.earnings);
        // Upcoming quarters carry a 0.0 placeholder instead of an actual, so a
        // surprise only exists for the quarters Nasdaq reports as previous.
        const reported = q.type === 'PreviousQuarter';
        return {
          type: q.type ?? null,
          period: q.period ?? null,
          consensus,
          earnings: reported ? earnings : null,
          surprise: reported && consensus !== null && earnings !== null
            ? Number((earnings - consensus).toFixed(4))
            : null,
        };
      }),
    };
  },
};
