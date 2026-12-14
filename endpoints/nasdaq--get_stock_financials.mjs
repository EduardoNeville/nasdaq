import { nasdaqJson, symbolParam, num, text, rowsOf, ToolError } from '../lib/nasdaq.mjs';

const id = 'nasdaq--get_stock_financials';

const FREQUENCIES = new Set([1, 2]);

// value1 is the line-item label; value2..valueN are that period's cells.
// Numbers are percent points or dollars, both typed by num(); "--" becomes null.
const table = (t) => ({
  headers: t?.headers ?? {},
  rows: rowsOf(t).map((row) => Object.fromEntries(
    Object.entries(row).map(([key, value]) => [key, key === 'value1' ? text(value) : num(value)]),
  )),
});

export const ENDPOINTS = [
  {
    id,
    provider: 'nasdaq',
    name: 'Get company financials',
    description:
      'Financial statements for a stock: Income Statement, Balance Sheet, Cash Flow, and Financial Ratios. Returns 4 periods of data (annual or quarterly based on frequency parameter).',
    price_micros: 0,
    category: 'equities',
    tags: ['finance', 'free', 'no-markup'],
    handler: id,
    input: {
      type: 'object',
      additionalProperties: false,
      properties: {
        symbol: { description: 'Stock symbol (e.g. AAPL).', type: 'string' },
        frequency: { description: '1 for annual, 2 for quarterly.', type: 'integer' },
      },
      required: ['symbol'],
    },
  },
];

export const HANDLERS = {
  async [id](input = {}) {
    const symbol = symbolParam(input.symbol);
    const frequency = input.frequency === undefined || input.frequency === null ? 1 : Number(input.frequency);
    if (!FREQUENCIES.has(frequency)) {
      throw new ToolError('invalid_input', 'frequency must be 1 (annual) or 2 (quarterly)');
    }

    const data = (await nasdaqJson(`/api/company/${symbol}/financials`, { frequency }))?.data;

    return {
      symbol: String(data?.symbol ?? input.symbol).toUpperCase(),
      frequency,
      tabs: data?.tabs ?? {},
      incomeStatementTable: table(data?.incomeStatementTable),
      balanceSheetTable: table(data?.balanceSheetTable),
      cashFlowTable: table(data?.cashFlowTable),
      financialRatiosTable: table(data?.financialRatiosTable),
    };
  },
};
