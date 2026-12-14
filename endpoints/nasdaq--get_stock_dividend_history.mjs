import { nasdaqJson, symbolParam, num, text, rowsOf, ToolError } from '../lib/nasdaq.mjs';

const ID = 'nasdaq--get_stock_dividend_history';
const ASSET_CLASSES = ['stocks', 'etf', 'mutualfunds'];

// Label/value pairs mix dates, percentages and money, so each value is typed on
// its own: numeric display strings become numbers, "N/A" becomes null.
const display = (v) => {
  const n = num(v);
  if (n !== null) return n;
  const s = text(v);
  return s === null || /^n\/?a$/i.test(s) ? null : s;
};

export const ENDPOINTS = [{
  id: ID,
  provider: 'nasdaq',
  name: 'Get dividend history',
  description: 'Dividend history for a stock including ex-dividend date, current yield, annualized dividend, payout ratio, and historical dividend payment records.',
  price_micros: 0,
  category: 'equities',
  tags: ['finance', 'free', 'no-markup'],
  handler: ID,
  input: {
    type: 'object',
    additionalProperties: false,
    properties: {
      symbol: { type: 'string', description: 'Stock symbol (e.g. AAPL).' },
      asset_class: { type: 'string', enum: ASSET_CLASSES, description: 'Asset class: stocks, etf, mutualfunds.' },
    },
    required: ['symbol'],
  },
}];

export const HANDLERS = {
  async [ID](input = {}) {
    const symbol = symbolParam(input.symbol);

    const assetClass = String(input.asset_class ?? 'stocks').trim().toLowerCase();
    if (!ASSET_CLASSES.includes(assetClass)) {
      throw new ToolError('invalid_input', `asset_class must be one of ${ASSET_CLASSES.join(', ')}`);
    }

    const json = await nasdaqJson(`/api/quote/${symbol}/dividends`, { assetclass: assetClass });
    const data = json.data;

    // Non-payers come back as rCode 200 with dividends.rows null ("presently
    // unavailable"), which is an empty history, not an error.
    return {
      symbol: decodeURIComponent(symbol),
      asset_class: assetClass,
      exDividendDate: display(data?.exDividendDate),
      dividendPaymentDate: display(data?.dividendPaymentDate),
      dividendYield: num(data?.yield),
      annualizedDividend: num(data?.annualizedDividend),
      payoutRatio: num(data?.payoutRatio),
      headerValues: (Array.isArray(data?.dividendHeaderValues) ? data.dividendHeaderValues : []).map((h) => ({
        label: text(h?.label),
        value: display(h?.value),
      })),
      headers: data?.dividends?.headers ?? null,
      dividends: rowsOf(data?.dividends).map((r) => ({
        exOrEffDate: text(r?.exOrEffDate),
        type: text(r?.type),
        amount: num(r?.amount),
        declarationDate: text(r?.declarationDate),
        recordDate: text(r?.recordDate),
        paymentDate: text(r?.paymentDate),
        currency: text(r?.currency),
      })),
    };
  },
};
