import { nasdaqJson, symbolParam, num, clampLimit, text, rowsOf } from '../lib/nasdaq.mjs';

const ID = 'nasdaq--get_stock_sec_filings';

export const ENDPOINTS = [{
  id: ID,
  provider: 'nasdaq',
  name: 'Get SEC filings',
  description: 'SEC filings for a stock symbol including 10-K, 10-Q, 8-K, and other filing types. Returns filing metadata with links to view documents.',
  price_micros: 0,
  category: 'equities',
  tags: ['finance', 'free', 'no-markup'],
  handler: ID,
  input: {
    type: 'object',
    additionalProperties: false,
    properties: {
      symbol: { type: 'string', description: 'Stock symbol (e.g. AAPL).' },
      limit: { type: 'integer', description: 'Max records to return.' },
    },
    required: ['symbol'],
  },
}];

export const HANDLERS = {
  async [ID](input = {}) {
    const symbol = symbolParam(input.symbol);

    // Upstream serves 20 rows without a limit and caps at the symbol's own
    // totalRecords; 250 keeps one call bounded.
    const limit = clampLimit(input.limit, 20, 250);

    const json = await nasdaqJson(`/api/company/${symbol}/sec-filings`, { limit, type: 'ALL', IsQuoteMedia: true });
    const data = json.data;

    return {
      symbol: decodeURIComponent(symbol),
      totalRecords: num(data?.totalRecords),
      // "latest" is one row per form type: the label is the form and the value is
      // the filing document URL.
      latest: (Array.isArray(data?.latest) ? data.latest : []).map((l) => ({
        label: text(l?.label),
        value: text(l?.value),
      })),
      headers: data?.headers ?? null,
      rows: rowsOf(data).map((r) => ({
        companyName: text(r?.companyName),
        reportingOwner: text(r?.reportingOwner),
        formType: text(r?.formType),
        filed: text(r?.filed),
        period: text(r?.period),
        htmlLink: text(r?.view?.htmlLink),
        docLink: text(r?.view?.docLink),
        pdfLink: text(r?.view?.pdfLink),
      })),
    };
  },
};
