import { symbolParam } from '../lib/nasdaq.mjs';
import { fetchQuote } from './nasdaq--get_stock_quote.mjs';

const ID = 'nasdaq--get_cryptocurrency_quote';

export const ENDPOINTS = [{
  id: ID,
  provider: 'nasdaq',
  name: 'Get cryptocurrency quote',
  description: 'Real-time cryptocurrency price and daily change. Coverage limited to major coins supported by Nasdaq (confirmed: BTC, ETH). Unsupported symbols return an upstream error.',
  price_micros: 0,
  category: 'equities',
  tags: ['finance', 'free', 'no-markup'],
  handler: ID,
  input: {
    type: 'object',
    additionalProperties: false,
    properties: {
      symbol: { description: 'Crypto symbol (e.g. BTC, ETH).', type: 'string' },
    },
    required: ['symbol'],
  },
}];

export const HANDLERS = {
  [ID]: async (input = {}) => fetchQuote(symbolParam(input.symbol), 'crypto'),
};
