import { symbolParam } from '../lib/nasdaq.mjs';
import { fetchQuote } from './nasdaq--get_stock_quote.mjs';

const ID = 'nasdaq--get_mutual_fund_quote';

export const ENDPOINTS = [{
  id: ID,
  provider: 'nasdaq',
  name: 'Get mutual fund quote',
  description: 'Quote and details for a mutual fund including NAV and daily change. Mutual funds show isRealTime=false and have no bid/ask/volume data.',
  price_micros: 0,
  category: 'equities',
  tags: ['finance', 'free', 'no-markup'],
  handler: ID,
  input: {
    type: 'object',
    additionalProperties: false,
    properties: {
      symbol: { description: 'Mutual fund symbol (e.g. VFIAX).', type: 'string' },
    },
    required: ['symbol'],
  },
}];

export const HANDLERS = {
  [ID]: async (input = {}) => fetchQuote(symbolParam(input.symbol), 'mutualfunds'),
};
