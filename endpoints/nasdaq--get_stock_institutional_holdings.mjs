import { nasdaqJson, symbolParam, num, clampLimit, text, rowsOf, ToolError } from '../lib/nasdaq.mjs';

const ID = 'nasdaq--get_stock_institutional_holdings';
const TYPES = ['TOTAL', 'INCREASED', 'DECREASED', 'NEW', 'SOLD_OUT'];

// Label/value pairs mix percentages and millions, so each value is typed on its
// own: numeric display strings become numbers, "N/A" becomes null.
const display = (v) => {
  const n = num(v);
  if (n !== null) return n;
  const s = text(v);
  return s === null || /^n\/?a$/i.test(s) ? null : s;
};

const holderRows = (table) => rowsOf(table).map((r) => ({
  ownerName: text(r?.ownerName),
  date: text(r?.date),
  sharesHeld: num(r?.sharesHeld),
  sharesChange: num(r?.sharesChange),
  sharesChangePCT: num(r?.sharesChangePCT),
  marketValue: num(r?.marketValue),
  url: r?.url ? `https://www.nasdaq.com${String(r.url).startsWith('/') ? '' : '/'}${r.url}` : null,
}));

const positionRows = (table) => rowsOf(table).map((r) => ({
  positions: text(r?.positions),
  holders: num(r?.holders),
  shares: num(r?.shares),
}));

export const ENDPOINTS = [{
  id: ID,
  provider: 'nasdaq',
  name: 'Get institutional holdings',
  description: 'Institutional holders of a stock, with share counts and a position date per holder row. The rows are NOT one quarter\'s snapshot: each holder\'s latest filing is returned, so one response can mix quarters (e.g. Q4 2025, Q2 2026 and Q3 2026), and an older parent manager row (e.g. Vanguard Group) can sit next to newer rows for its affiliate entities. Read each row\'s own period date, not a single response-level date.',
  price_micros: 0,
  category: 'equities',
  tags: ['finance', 'free', 'no-markup'],
  handler: ID,
  input: {
    type: 'object',
    additionalProperties: false,
    properties: {
      symbol: { type: 'string', description: 'Stock symbol (e.g. AAPL).' },
      limit: { type: 'integer', description: 'Max records to return in holdingsTransactions.' },
      type: { type: 'string', enum: TYPES, description: 'Holdings type filter: TOTAL, INCREASED, DECREASED, NEW, SOLD_OUT.' },
    },
    required: ['symbol'],
  },
}];

export const HANDLERS = {
  async [ID](input = {}) {
    const symbol = symbolParam(input.symbol);

    // Upstream default is 15 rows and it happily serves thousands; 250 keeps a
    // single call bounded.
    const limit = clampLimit(input.limit, 15, 250);

    const type = String(input.type ?? 'TOTAL').trim().toUpperCase();
    if (!TYPES.includes(type)) {
      throw new ToolError('invalid_input', `type must be one of ${TYPES.join(', ')}`);
    }

    // SOLD_OUT is part of the published enum but Nasdaq's public endpoint rejects
    // it ("Bad Type: SOLD_OUT", rCode 400 -> invalid_input); only the other four
    // are served upstream.
    const json = await nasdaqJson(`/api/company/${symbol}/institutional-holdings`, { limit, type });
    const data = json.data;
    const summary = data?.ownershipSummary;

    return {
      symbol: decodeURIComponent(symbol),
      type,
      // Labels carry the units ("... (millions)"), so only the values are parsed.
      ownershipSummary: Object.entries(summary ?? {}).map(([, v]) => ({
        label: text(v?.label),
        value: display(v?.value),
      })),
      activePositions: {
        headers: data?.activePositions?.headers ?? null,
        rows: positionRows(data?.activePositions),
      },
      newSoldOutPositions: {
        headers: data?.newSoldOutPositions?.headers ?? null,
        rows: positionRows(data?.newSoldOutPositions),
      },
      holdingsTransactions: {
        totalRecords: num(data?.holdingsTransactions?.totalRecords),
        institutionalHolders: text(data?.holdingsTransactions?.institutionalHolders),
        sharesHeld: text(data?.holdingsTransactions?.sharesHeld),
        headers: data?.holdingsTransactions?.table?.headers ?? null,
        rows: holderRows(data?.holdingsTransactions?.table),
      },
    };
  },
};
