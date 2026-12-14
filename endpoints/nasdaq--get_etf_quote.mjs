import { symbolParam } from '../lib/nasdaq.mjs';
import { fetchQuote } from './nasdaq--get_stock_quote.mjs';

const ID = 'nasdaq--get_etf_quote';

export const ENDPOINTS = [{
  id: ID,
  provider: 'nasdaq',
  name: 'Get ETF quote',
  description: 'Real-time quote and details for an ETF including price, net change, percentage change, volume, and market status.',
  price_micros: 0,
  category: 'equities',
  tags: ['finance', 'free', 'no-markup'],
  handler: ID,
  input: {
    type: 'object',
    additionalProperties: false,
    properties: {
      symbol: { description: 'ETF symbol (e.g. QQQ).', type: 'string' },
    },
    required: ['symbol'],
  },
}];

export const HANDLERS = {
  [ID]: async (input = {}) => fetchQuote(symbolParam(input.symbol), 'etf'),
};
