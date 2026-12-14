// Native free stand-in for the paid `nasdaq` catalog rows. Each endpoints/*.mjs
// owns one endpoint row plus its handler; this file only concatenates them in
// BRIEF.md order so Openoid sees the published ids, names and input schemas.
import * as cryptoQuote from './endpoints/nasdaq--get_cryptocurrency_quote.mjs';
import * as earningsCalendar from './endpoints/nasdaq--get_earnings_calendar.mjs';
import * as etfQuote from './endpoints/nasdaq--get_etf_quote.mjs';
import * as indexDetail from './endpoints/nasdaq--get_index_detail.mjs';
import * as marketIndices from './endpoints/nasdaq--get_market_indices.mjs';
import * as marketMovers from './endpoints/nasdaq--get_market_movers.mjs';
import * as mutualFundQuote from './endpoints/nasdaq--get_mutual_fund_quote.mjs';
import * as retailActivity from './endpoints/nasdaq--get_retail_trading_activity.mjs';
import * as dividendHistory from './endpoints/nasdaq--get_stock_dividend_history.mjs';
import * as stockEarnings from './endpoints/nasdaq--get_stock_earnings.mjs';
import * as stockFinancials from './endpoints/nasdaq--get_stock_financials.mjs';
import * as historicalQuotes from './endpoints/nasdaq--get_stock_historical_quotes.mjs';
import * as institutionalHoldings from './endpoints/nasdaq--get_stock_institutional_holdings.mjs';
import * as stockNews from './endpoints/nasdaq--get_stock_news.mjs';
import * as optionChain from './endpoints/nasdaq--get_stock_option_chain.mjs';
import * as stockQuote from './endpoints/nasdaq--get_stock_quote.mjs';
import * as stockScreener from './endpoints/nasdaq--get_stock_screener.mjs';
import * as secFilings from './endpoints/nasdaq--get_stock_sec_filings.mjs';
import * as shortInterest from './endpoints/nasdaq--get_stock_short_interest.mjs';
import * as searchSymbols from './endpoints/nasdaq--search_symbols.mjs';

const GROUPS = [
  cryptoQuote,
  earningsCalendar,
  etfQuote,
  indexDetail,
  marketIndices,
  marketMovers,
  mutualFundQuote,
  retailActivity,
  dividendHistory,
  stockEarnings,
  stockFinancials,
  historicalQuotes,
  institutionalHoldings,
  stockNews,
  optionChain,
  stockQuote,
  stockScreener,
  secFilings,
  shortInterest,
  searchSymbols,
];

export const PROVIDER = {
  id: 'nasdaq',
  name: 'Nasdaq',
  description:
    'Stock, ETF, fund, index and crypto quotes, company financials, earnings, options chains, screeners and market movers, keyless from the public api.nasdaq.com endpoints.',
  url: 'https://www.nasdaq.com',
  docs_url: 'https://api.nasdaq.com/api/quote/AAPL/info?assetclass=stocks',
};

export const ENDPOINTS = GROUPS.flatMap((g) => g.ENDPOINTS);
export const HANDLERS = Object.assign({}, ...GROUPS.map((g) => g.HANDLERS));
