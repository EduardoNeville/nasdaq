import { nasdaqJson, num, text, rowsOf, ymd } from '../lib/nasdaq.mjs';

const id = 'nasdaq--get_earnings_calendar';

// Nasdaq sets the calendar's "today" by US market date, which is not the host's
// date for most of the day outside America/New_York.
const todayNy = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());

// Calendar figures write losses as "($2.45)" while statements use "-$2.45";
// strip the brackets before num() so the sign survives this file's parsing.
const signedNum = (v) => {
  const n = num(typeof v === 'string' ? v.replace(/[()]/g, '') : v);
  if (n === null) return null;
  return typeof v === 'string' && v.trim().startsWith('(') ? -n : n;
};

export const ENDPOINTS = [
  {
    id,
    provider: 'nasdaq',
    name: 'Get earnings calendar',
    description:
      'Earnings calendar for a specified date. Past dates include actual EPS and surprise; future dates include EPS forecasts and analyst estimates.',
    price_micros: 0,
    category: 'equities',
    tags: ['finance', 'free', 'no-markup'],
    handler: id,
    input: {
      type: 'object',
      additionalProperties: false,
      properties: {
        date: { description: 'Calendar date in YYYY-MM-DD format. Omitting defaults to today.', type: 'string' },
      },
      required: [],
    },
  },
];

export const HANDLERS = {
  async [id](input = {}) {
    const date = ymd(input.date, todayNy());
    const data = (await nasdaqJson('/api/calendar/earnings', { date }))?.data;

    return {
      date,
      asOf: text(data?.asOf),
      headers: data?.headers ?? {},
      // Past dates carry eps + surprise and drop the last-year columns; future
      // dates carry the forecast columns instead, so both stay null-able here.
      rows: rowsOf(data).map((r) => ({
        time: r.time ?? null,
        symbol: text(r.symbol),
        name: text(r.name),
        marketCap: signedNum(r.marketCap),
        fiscalQuarterEnding: text(r.fiscalQuarterEnding),
        epsForecast: signedNum(r.epsForecast),
        noOfEsts: signedNum(r.noOfEsts),
        eps: signedNum(r.eps),
        surprise: signedNum(r.surprise),
        lastYearEPS: signedNum(r.lastYearEPS),
        lastYearRptDt: text(r.lastYearRptDt),
      })),
    };
  },
};
