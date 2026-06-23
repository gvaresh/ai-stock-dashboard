// ─── Auth ────────────────────────────────────────────────────────────────────
export interface User {
  id: string;
  email: string;
  name: string;
  role: 'USER' | 'ADMIN';
  tier: 'FREE' | 'PRO' | 'ENTERPRISE';
  createdAt: string;
  updatedAt: string;
}

export interface AuthTokens {
  accessToken: string;
  user: User;
}

// ─── Stock Quote ─────────────────────────────────────────────────────────────
export interface StockQuote {
  ticker:          string;
  name?:           string;
  price:           number;
  change:          number;
  changePercent:   number;
  open:            number;
  high:            number;
  low:             number;
  previousClose:   number;
  volume:          number;
  avgVolume:       number;
  marketCap:       number;
  week52High:      number;
  week52Low:       number;
  exchange?:       string;
  currency?:       string;
  lastUpdated?:    string;
}

export interface OhlcvCandle {
  date:   string;
  open:   number;
  high:   number;
  low:    number;
  close:  number;
  volume: number;
}

// ─── Fundamentals ─────────────────────────────────────────────────────────────
export interface Fundamentals {
  ticker:           string;
  peRatio?:         number;
  pbRatio?:         number;
  psRatio?:         number;
  evEbitda?:        number;
  roe?:             number;
  roa?:             number;
  netMargin?:       number;
  grossMargin?:     number;
  operatingMargin?: number;
  revenueGrowth?:   number;
  epsGrowth?:       number;
  debtEquity?:      number;
  currentRatio?:    number;
  fcf?:             number;
  dividendYield?:   number;
  beta?:            number;
  forwardPe?:       number;
}

// ─── Technicals ───────────────────────────────────────────────────────────────
export interface Technicals {
  ticker:          string;
  rsi?:            number;
  macd?:           number;
  macdSignal?:     number;
  macdHist?:       number;
  sma50?:          number;
  sma200?:         number;
  ema20?:          number;
  bollingerUpper?: number;
  bollingerMiddle?:number;
  bollingerLower?: number;
  atr?:            number;
  stochasticK?:    number;
  stochasticD?:    number;
  goldenCross?:    boolean;
  deathCross?:     boolean;
}

// ─── AI Analysis ─────────────────────────────────────────────────────────────
export type AiSignal = 'BUY' | 'HOLD' | 'SELL';
export type AiProvider = 'claude' | 'openai' | 'gemini' | 'llama';

export interface AiScore {
  ticker:      string;
  score:       number;
  signal:      AiSignal;
  confidence:  number;
  summary:     string;
  reasoning:   string;
  priceTarget?: number;
  riskScore?:   number;
  factors?:    Array<{ name: string; score: number; weight: number; reason: string }>;
  provider:    AiProvider;
  generatedAt: string;
  cached?:     boolean;
}

export interface AiMarketSummary {
  bullets:     string[];
  sentiment:   'BULLISH' | 'NEUTRAL' | 'BEARISH';
  score:       number;
  provider:    AiProvider;
  generatedAt: string;
}

// ─── Screener ─────────────────────────────────────────────────────────────────
export interface ScreenerResult {
  ticker:         string;
  name:           string;
  price:          number;
  change:         number;
  changePercent:  number;
  peRatio:        number;
  pbRatio:        number;
  roe:            number;
  netMargin:      number;
  revenueGrowth:  number;
  marketCap:      number;
  rsi:            number;
  volume:         number;
  debtEquity:     number;
  dividendYield:  number;
  signal:         AiSignal;
  sector:         string;
  goldenCross:    boolean;
}

// ─── Portfolio ────────────────────────────────────────────────────────────────
export interface PortfolioPosition {
  ticker:       string;
  shares:       number;
  avgCost:      number;
  currentPrice: number;
  currentValue: number;
  costValue:    number;
  gain:         number;
  gainPct:      number;
  dayChange:    number;
  weight:       number;
}

export interface PortfolioSummary {
  totalValue:   number;
  totalCost:    number;
  totalGain:    number;
  totalGainPct: number;
  positions:    number;
}

// ─── Alerts ───────────────────────────────────────────────────────────────────
export type AlertType = 'PRICE' | 'TECHNICAL' | 'AI_SCORE' | 'VOLUME' | 'NEWS';
export type AlertChannel = 'email' | 'push' | 'sms';

export interface AlertCondition {
  field:    string;
  operator: 'gte' | 'lte' | 'equals' | 'crosses_above' | 'crosses_below';
  value:    number;
}

// ─── WebSocket Events ─────────────────────────────────────────────────────────
export interface WsQuoteUpdate {
  ticker:        string;
  price:         number;
  change:        number;
  changePercent: number;
  volume:        number;
  timestamp:     number;
}

export interface WsAlertTrigger {
  alertId:   string;
  userId:    string;
  ticker?:   string;
  type:      AlertType;
  message:   string;
  timestamp: number;
}

// ─── API Response Envelope ────────────────────────────────────────────────────
export interface ApiResponse<T = unknown> {
  data:      T;
  timestamp: string;
  success:   boolean;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  total: number;
  page:  number;
  pages: number;
}

// ─── Aliases (names used by the web client) ───────────────────────────────────
export type StockFundamentals    = Fundamentals;
export type TechnicalIndicators  = Technicals;
export type OhlcvBar             = OhlcvCandle;
export type AiStockScore         = AiScore;

// ─── AI Price Target / Risk ───────────────────────────────────────────────────
export interface AiPriceTarget {
  ticker:   string;
  current:  number;
  targets: {
    bull: { price: number; probability: number };
    base: { price: number; probability: number };
    bear: { price: number; probability: number };
  };
  timeframes: { days30: number; days90: number; days365: number };
  rationale:  string;
  provider:   AiProvider;
}

export interface AiRiskScore {
  ticker:  string;
  overall: number;
  level:   'LOW' | 'MEDIUM' | 'HIGH' | 'VERY_HIGH';
  components: {
    volatility:          number;
    debtStress:          number;
    sectorHeadwinds:     number;
    regulatoryExposure:  number;
    insiderSellingTrend: number;
  };
  summary:  string;
  provider: AiProvider;
}

// ─── News & Sentiment ─────────────────────────────────────────────────────────
export interface NewsArticle {
  id?:          string;
  title:        string;
  description?: string;
  url:          string;
  source:       string;
  publishedAt:  string;
  imageUrl?:    string;
  sentiment?:   number;
  tickers?:     string[];
}

// ─── Market Intelligence ──────────────────────────────────────────────────────
export interface InsiderTransaction {
  ticker:          string;
  insiderName:     string;
  title?:          string;
  transactionType: 'BUY' | 'SELL';
  shares:          number;
  price:           number;
  value:           number;
  filedAt:         string;
  transactionDate: string;
}

export interface InstitutionalHolder {
  ticker:        string;
  name:          string;
  shares:        number;
  value:         number;
  sharesChange:  number;
  percentChange: number;
  reportDate:    string;
}

export interface BlockTrade {
  ticker:    string;
  size:      number;
  price:     number;
  value:     number;
  side:      'BUY' | 'SELL';
  darkPool:  boolean;
  timestamp: string;
}

export interface ShortInterestData {
  ticker:             string;
  floatShort:         number;
  daysToCover:        number;
  shortInterest:      number;
  squeezeProbability: number;
  reportDate:         string;
}

export interface SectorPerformance {
  sector:      string;
  changeToday: number;
  change1W:    number;
  change1M:    number;
}

export interface MacroData {
  cpi:          number;
  fedFundsRate: number;
  gdpGrowth:    number;
  unemployment: number;
  tenYearYield: number;
}

// ─── Portfolio / Watchlist / Alert entities ───────────────────────────────────
export interface Portfolio {
  id:        string;
  name:      string;
  currency?: string;
  positions: PortfolioPosition[];
  summary?:  PortfolioSummary;
  createdAt: string;
  updatedAt: string;
}

export interface Watchlist {
  id:        string;
  name:      string;
  colorTag?: string;
  tickers:   string[];
  createdAt: string;
}

export interface Alert {
  id:         string;
  ticker?:    string;
  type:       AlertType;
  conditions: AlertCondition[];
  channels:   AlertChannel[];
  isActive:   boolean;
  createdAt:  string;
  triggeredAt?: string;
}
