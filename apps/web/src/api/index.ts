import { get, post, put, del } from './client';
import type {
  StockQuote, StockFundamentals, TechnicalIndicators, OhlcvBar,
  AiStockScore, AiPriceTarget, AiRiskScore, NewsArticle, InsiderTransaction,
  BlockTrade, InstitutionalHolder, ShortInterestData, Portfolio, Watchlist,
  Alert, SectorPerformance, MacroData,
} from '@ai-stock/shared-types';

// ─── Stocks API ───────────────────────────────────────────────────────────────
export const stocksApi = {
  quote: (ticker: string) =>
    get<StockQuote>(`/stocks/${ticker}/quote`),

  search: (q: string) =>
    get<Array<{ ticker: string; name: string; exchange: string; type: string }>>(`/stocks/search?q=${encodeURIComponent(q)}`),

  fundamentals: (ticker: string) =>
    get<StockFundamentals>(`/stocks/${ticker}/fundamentals`),

  technicals: (ticker: string) =>
    get<TechnicalIndicators>(`/stocks/${ticker}/technicals`),

  ohlcv: (ticker: string, outputSize: 'compact' | 'full' = 'compact') =>
    get<OhlcvBar[]>(`/stocks/${ticker}/ohlcv?outputSize=${outputSize}`),

  earnings: (ticker: string) =>
    get<Array<{ quarter: string; eps: number; epsBeat: boolean; surprisePercent: number }>>(`/stocks/${ticker}/earnings`),

  shareholders: (ticker: string) =>
    get<Array<{ name: string; percent: number; type: string; shares: number }>>(`/stocks/${ticker}/shareholders`),

  sectorPerformance: () =>
    get<SectorPerformance>('/stocks/sectors'),

  macroData: () =>
    get<MacroData>('/stocks/macro'),

  exchangeRate: (from: string, to: string) =>
    get<number>(`/stocks/fx/${from}/${to}`),
};

// ─── AI API ───────────────────────────────────────────────────────────────────
export const aiApi = {
  providers: () =>
    get<Record<string, { available: boolean; model: string }>>('/ai/providers'),

  score: (ticker: string, stockData: Record<string, unknown>, opts?: { provider?: string; multi?: boolean }) =>
    post<AiStockScore>(`/ai/score/${ticker}${opts?.provider ? `?provider=${opts.provider}` : ''}${opts?.multi ? '&multi=true' : ''}`, stockData),

  marketSummary: (opts?: { provider?: string }) =>
    get<{ bullets: string[]; narrative: string; provider: string }>(`/ai/market-summary${opts?.provider ? `?provider=${opts.provider}` : ''}`),

  priceTarget: (ticker: string, data: Record<string, unknown>, provider?: string) =>
    post<AiPriceTarget>(`/ai/price-target/${ticker}${provider ? `?provider=${provider}` : ''}`, data),

  riskScore: (ticker: string, data: Record<string, unknown>, provider?: string) =>
    post<AiRiskScore>(`/ai/risk-score/${ticker}${provider ? `?provider=${provider}` : ''}`, data),

  newsBullets: (ticker: string, articles: any[], provider?: string) =>
    post<any[]>(`/ai/news-bullets/${ticker}`, articles),

  earningsDigest: (ticker: string, transcript: string, provider?: string) =>
    post<any>(`/ai/earnings/${ticker}`, { transcript }),

  macroImpact: (event: string, data: any, tickers: string[]) =>
    post<any[]>('/ai/macro-impact', { event, data, tickers }),

  compare: (messages: any[], providers: string[], systemPrompt?: string) =>
    post<any>('/ai/compare', { messages, providers, systemPrompt }),
};

// ─── News API ─────────────────────────────────────────────────────────────────
export const newsApi = {
  feed: (ticker: string, page = 1) =>
    get<NewsArticle[]>(`/news/${ticker}?page=${page}`),

  sentimentHistory: (ticker: string, days = 30) =>
    get<Array<{ date: string; score: number; mentions: number }>>(`/news/${ticker}/sentiment?days=${days}`),

  analystRatings: (ticker: string) =>
    get<Array<{ firm: string; analyst?: string; prior: string; current: string; targetChange: number; date: string }>>(`/news/${ticker}/ratings`),

  redditMentions: (ticker: string) =>
    get<Array<{ subreddit: string; count: number; sentiment: number; topPost: string }>>(`/news/${ticker}/reddit`),

  earningsCalendar: (days = 30) =>
    get<Array<{ ticker: string; name: string; date: string; estimate: number; actual?: number; session: 'AMC' | 'BMO' }>>(`/news/calendar?days=${days}`),
};

// ─── Market Intelligence API ─────────────────────────────────────────────────
export const marketIntelApi = {
  insiders: (ticker: string, days = 90) =>
    get<InsiderTransaction[]>(`/market-intelligence/${ticker}/insiders?days=${days}`),

  institutionals: (ticker: string) =>
    get<InstitutionalHolder[]>(`/market-intelligence/${ticker}/institutions`),

  blockTrades: (ticker: string, minValue?: number) =>
    get<BlockTrade[]>(`/market-intelligence/${ticker}/blocks${minValue ? `?minValue=${minValue}` : ''}`),

  shortInterest: (ticker: string) =>
    get<ShortInterestData>(`/market-intelligence/${ticker}/short`),

  darkPool: (ticker: string) =>
    get<any>(`/market-intelligence/${ticker}/darkpool`),

  unusualOptions: (ticker: string) =>
    get<any[]>(`/market-intelligence/${ticker}/options/unusual`),
};

// ─── Portfolio API ────────────────────────────────────────────────────────────
export const portfolioApi = {
  list: () => get<Portfolio[]>('/portfolio'),

  get: (id: string) => get<Portfolio>(`/portfolio/${id}`),

  create: (data: { name: string; currency?: string }) =>
    post<Portfolio>('/portfolio', data),

  addPosition: (portfolioId: string, data: { ticker: string; shares: number; price: number }) =>
    post<any>(`/portfolio/${portfolioId}/positions`, data),

  removePosition: (portfolioId: string, ticker: string) =>
    del<void>(`/portfolio/${portfolioId}/positions/${ticker}`),

  addTransaction: (portfolioId: string, tx: any) =>
    post<any>(`/portfolio/${portfolioId}/transactions`, tx),

  importCsv: (portfolioId: string, csv: string) =>
    post<any>(`/portfolio/${portfolioId}/import`, { csv }),

  pnl: (portfolioId: string) =>
    get<any>(`/portfolio/${portfolioId}/pnl`),
};

// ─── Watchlist API ────────────────────────────────────────────────────────────
export const watchlistApi = {
  list: () => get<Watchlist[]>('/watchlist'),

  create: (data: { name: string; colorTag?: string }) =>
    post<Watchlist>('/watchlist', data),

  addTicker: (watchlistId: string, ticker: string, notes?: string) =>
    post<void>(`/watchlist/${watchlistId}/items`, { ticker, notes }),

  removeTicker: (watchlistId: string, ticker: string) =>
    del<void>(`/watchlist/${watchlistId}/items/${ticker}`),

  reorder: (watchlistId: string, order: string[]) =>
    put<void>(`/watchlist/${watchlistId}/reorder`, { order }),
};

// ─── Alerts API ───────────────────────────────────────────────────────────────
export const alertsApi = {
  list: () => get<Alert[]>('/alerts'),

  create: (data: {
    ticker?: string;
    type: string;
    conditions: Record<string, unknown>;
    channels: string[];
  }) => post<Alert>('/alerts', data),

  update: (id: string, data: Partial<{ isActive: boolean; conditions: any }>) =>
    put<Alert>(`/alerts/${id}`, data),

  toggle: (id: string, isActive: boolean) =>
    put<Alert>(`/alerts/${id}`, { isActive }),

  delete: (id: string) => del<void>(`/alerts/${id}`),
};

// ─── Screener API ─────────────────────────────────────────────────────────────
export const screenerApi = {
  run: (filters: Record<string, unknown>, page = 1, limit = 50) =>
    post<{ results: any[]; total: number; page: number }>('/screener', { filters, page, limit }),

  saved: () => get<any[]>('/screener/saved'),

  save: (name: string, filters: Record<string, unknown>) =>
    post<any>('/screener/saved', { name, filters }),
};

// ─── Auth API (used by Login/Register pages) ───────────────────────────────
export const authApi = {
  login: (email: string, password: string) =>
    post<{ user: any; accessToken: string }>('/auth/login', { email, password }),

  register: (name: string, email: string, password: string) =>
    post<{ user: any; accessToken: string }>('/auth/register', { name, email, password }),

  logout: () => post<void>('/auth/logout', {}),

  refresh: () => post<{ accessToken: string }>('/auth/refresh', {}),
};
