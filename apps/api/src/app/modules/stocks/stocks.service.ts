import { Injectable, Logger, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';

@Injectable()
export class StocksService {
  private readonly logger = new Logger(StocksService.name);
  private readonly AV_BASE = 'https://www.alphavantage.co/query';
  private readonly POLY_BASE = 'https://api.polygon.io/v2';
  private readonly YAHOO_BASE = 'https://query1.finance.yahoo.com/v8/finance';
  private readonly FRED_BASE = 'https://api.stlouisfed.org/fred/series/observations';
  private readonly FINNHUB_BASE = 'https://finnhub.io/api/v1';

  constructor(
    private http: HttpService,
    private config: ConfigService,
  ) {}

  // ─── Quote & Basic Info ──────────────────────────────────────────────────

  async getQuote(ticker: string): Promise<{
    ticker: string; price: number; change: number; changePercent: number;
    open: number; high: number; low: number; volume: number;
    marketCap?: number; week52High: number; week52Low: number;
  }> {
    try {
      const [avData, yahooData] = await Promise.allSettled([
        this.alphaVantageQuote(ticker),
        this.yahooQuote(ticker),
      ]);

      if (yahooData.status === 'fulfilled') return yahooData.value;
      if (avData.status === 'fulfilled') return avData.value;
      throw new ServiceUnavailableException('Market data unavailable');
    } catch (err: unknown) {
      this.logger.error(`Quote fetch failed for ${ticker}: ${(err as Error).message}`);
      throw err;
    }
  }

  async searchTickers(query: string): Promise<Array<{
    ticker: string; name: string; exchange: string; sector?: string; type: string;
  }>> {
    const avKey = this.config.get('apiKeys.alphaVantage');
    const url = `${this.AV_BASE}?function=SYMBOL_SEARCH&keywords=${encodeURIComponent(query)}&apikey=${avKey}`;

    try {
      const { data } = await firstValueFrom(this.http.get(url, { timeout: 5000 }));
      const matches = data?.bestMatches ?? [];

      return matches.slice(0, 10).map((m: any) => ({
        ticker: m['1. symbol'],
        name: m['2. name'],
        exchange: m['4. region'],
        type: m['3. type'],
      }));
    } catch {
      // Fallback: Yahoo search
      return this.yahooSearch(query);
    }
  }

  // ─── Financial Fundamentals ───────────────────────────────────────────────

  async getFundamentals(ticker: string): Promise<{
    peRatio?: number; pbRatio?: number; psRatio?: number; evEbitda?: number;
    pegRatio?: number; debtEquity?: number; roe?: number; roa?: number;
    grossMargin?: number; netMargin?: number; revenueGrowth?: number;
    epsGrowth?: number; fcf?: number; dividendYield?: number;
    marketCap?: number; shares?: number; beta?: number;
    sectorPe?: number; eps?: number; bookValue?: number;
  }> {
    const avKey = this.config.get('apiKeys.alphaVantage');

    const [overview, income, balance, cashflow] = await Promise.allSettled([
      this.avGet({ function: 'OVERVIEW', symbol: ticker }),
      this.avGet({ function: 'INCOME_STATEMENT', symbol: ticker }),
      this.avGet({ function: 'BALANCE_SHEET', symbol: ticker }),
      this.avGet({ function: 'CASH_FLOW', symbol: ticker }),
    ]);

    const ov = overview.status === 'fulfilled' ? overview.value : {};
    const inc = income.status === 'fulfilled' ? income.value?.annualReports?.[0] : {};
    const bal = balance.status === 'fulfilled' ? balance.value?.annualReports?.[0] : {};
    const cf = cashflow.status === 'fulfilled' ? cashflow.value?.annualReports?.[0] : {};

    return {
      peRatio: this.num(ov.PERatio),
      pbRatio: this.num(ov.PriceToBookRatio),
      psRatio: this.num(ov.PriceToSalesRatioTTM),
      evEbitda: this.num(ov.EVToEBITDA),
      pegRatio: this.num(ov.PEGRatio),
      debtEquity: this.num(ov.DebtToEquityRatio),
      roe: this.num(ov.ReturnOnEquityTTM),
      roa: this.num(ov.ReturnOnAssetsTTM),
      grossMargin: this.num(ov.GrossProfitTTM),
      netMargin: this.num(ov.ProfitMargin),
      revenueGrowth: this.num(ov.QuarterlyRevenueGrowthYOY),
      epsGrowth: this.num(ov.QuarterlyEarningsGrowthYOY),
      dividendYield: this.num(ov.DividendYield),
      marketCap: this.num(ov.MarketCapitalization),
      shares: this.num(ov.SharesOutstanding),
      beta: this.num(ov.Beta),
      eps: this.num(ov.EPS),
      bookValue: this.num(ov.BookValue),
      fcf: cf.operatingCashflow && cf.capitalExpenditures
        ? (this.num(cf.operatingCashflow) ?? 0) - Math.abs(this.num(cf.capitalExpenditures) ?? 0)
        : undefined,
    };
  }

  async getQuarterlyEarnings(ticker: string): Promise<Array<{
    quarter: string; revenue: number; eps: number; epsBeat: boolean;
    revenueBeat: boolean; surprisePercent: number;
  }>> {
    const data = await this.avGet({ function: 'EARNINGS', symbol: ticker });
    const quarterly = data?.quarterlyEarnings ?? [];

    return quarterly.slice(0, 8).map((q: any) => ({
      quarter: q.fiscalDateEnding,
      eps: this.num(q.reportedEPS) ?? 0,
      epsEstimate: this.num(q.estimatedEPS) ?? 0,
      epsBeat: (this.num(q.reportedEPS) ?? 0) > (this.num(q.estimatedEPS) ?? 0),
      revenueBeat: false, // enriched separately
      surprisePercent: this.num(q.surprisePercentage) ?? 0,
    }));
  }

  // ─── Technical Indicators ─────────────────────────────────────────────────

  async getTechnicalIndicators(ticker: string): Promise<{
    sma50: number; sma200: number; ema20: number; rsi: number;
    macd: number; macdSignal: number; macdHist: number;
    bollingerUpper: number; bollingerMiddle: number; bollingerLower: number;
    atr: number; obv: number; adx: number; stochK: number; stochD: number;
    vwap?: number; goldenCross: boolean; deathCross: boolean;
  }> {
    const indicators = await Promise.allSettled([
      this.avGet({ function: 'SMA', symbol: ticker, interval: 'daily', time_period: '50', series_type: 'close' }),
      this.avGet({ function: 'SMA', symbol: ticker, interval: 'daily', time_period: '200', series_type: 'close' }),
      this.avGet({ function: 'EMA', symbol: ticker, interval: 'daily', time_period: '20', series_type: 'close' }),
      this.avGet({ function: 'RSI', symbol: ticker, interval: 'daily', time_period: '14', series_type: 'close' }),
      this.avGet({ function: 'MACD', symbol: ticker, interval: 'daily', series_type: 'close' }),
      this.avGet({ function: 'BBANDS', symbol: ticker, interval: 'daily', time_period: '20', series_type: 'close' }),
      this.avGet({ function: 'ATR', symbol: ticker, interval: 'daily', time_period: '14' }),
      this.avGet({ function: 'OBV', symbol: ticker, interval: 'daily' }),
    ]);

    const get = (r: PromiseSettledResult<any>, key: string) =>
      r.status === 'fulfilled'
        ? this.firstValue(r.value?.[`Technical Analysis: ${key}`] || r.value?.[`Technical Analysis: ${key.toUpperCase()}`])
        : null;

    const sma50 = this.num(get(indicators[0], 'SMA')?.SMA) ?? 0;
    const sma200 = this.num(get(indicators[1], 'SMA')?.SMA) ?? 0;
    const ema20 = this.num(get(indicators[2], 'EMA')?.EMA) ?? 0;
    const rsiVal = get(indicators[3], 'RSI');
    const macdVal = get(indicators[4], 'MACD');
    const bbVal = get(indicators[5], 'BBANDS');
    const atrVal = get(indicators[6], 'ATR');

    return {
      sma50,
      sma200,
      ema20,
      rsi: this.num(rsiVal?.RSI) ?? 50,
      macd: this.num(macdVal?.MACD) ?? 0,
      macdSignal: this.num(macdVal?.MACD_Signal) ?? 0,
      macdHist: this.num(macdVal?.MACD_Hist) ?? 0,
      bollingerUpper: this.num(bbVal?.['Real Upper Band']) ?? 0,
      bollingerMiddle: this.num(bbVal?.['Real Middle Band']) ?? 0,
      bollingerLower: this.num(bbVal?.['Real Lower Band']) ?? 0,
      atr: this.num(atrVal?.ATR) ?? 0,
      obv: 0,
      adx: 0,
      stochK: 0,
      stochD: 0,
      goldenCross: sma50 > sma200 && sma50 > 0 && sma200 > 0,
      deathCross: sma50 < sma200 && sma50 > 0 && sma200 > 0,
    };
  }

  async getOhlcv(ticker: string, outputSize: 'compact' | 'full' = 'compact'): Promise<Array<{
    date: string; open: number; high: number; low: number; close: number; volume: number;
  }>> {
    const data = await this.avGet({
      function: 'TIME_SERIES_DAILY_ADJUSTED',
      symbol: ticker,
      outputsize: outputSize,
    });

    const ts = data?.['Time Series (Daily)'] ?? {};
    return Object.entries(ts)
      .slice(0, 365)
      .map(([date, vals]: [string, any]) => ({
        date,
        open: parseFloat(vals['1. open']),
        high: parseFloat(vals['2. high']),
        low: parseFloat(vals['3. low']),
        close: parseFloat(vals['5. adjusted close']),
        volume: parseInt(vals['6. volume']),
      }))
      .reverse();
  }

  // ─── Macro Data (FRED) ────────────────────────────────────────────────────

  async getMacroData(): Promise<{
    cpi: number; fedFundsRate: number; gdpGrowth: number;
    unemployment: number; tenYearYield: number; dxy: number;
  }> {
    const fredKey = this.config.get('apiKeys.fred');
    const seriesIds = ['CPIAUCSL', 'FEDFUNDS', 'A191RL1Q225SBEA', 'UNRATE', 'GS10'];

    const results = await Promise.allSettled(
      seriesIds.map((id) =>
        firstValueFrom(
          this.http.get(`${this.FRED_BASE}?series_id=${id}&api_key=${fredKey}&file_type=json&limit=1&sort_order=desc`),
        ),
      ),
    );

    const val = (r: PromiseSettledResult<any>) =>
      r.status === 'fulfilled' ? parseFloat(r.value?.data?.observations?.[0]?.value ?? '0') : 0;

    return {
      cpi: val(results[0]),
      fedFundsRate: val(results[1]),
      gdpGrowth: val(results[2]),
      unemployment: val(results[3]),
      tenYearYield: val(results[4]),
      dxy: 0, // via Yahoo DX-Y.NYB
    };
  }

  // ─── Sector Data ──────────────────────────────────────────────────────────

  async getSectorPerformance(): Promise<Record<string, { today: number; week: number; month: number }>> {
    const data = await this.avGet({ function: 'SECTOR' });
    const ranks = data?.['Rank A: Real-Time Performance'] ?? {};

    return Object.entries(ranks).reduce((acc, [sector, perf]) => {
      acc[sector] = {
        today: parseFloat(perf as string) || 0,
        week: parseFloat(data?.['Rank B: 1 Day Performance']?.[sector] ?? '0'),
        month: parseFloat(data?.['Rank E: 1 Month Performance']?.[sector] ?? '0'),
      };
      return acc;
    }, {} as Record<string, { today: number; week: number; month: number }>);
  }

  // ─── Exchange Rates ───────────────────────────────────────────────────────

  async getExchangeRate(from: string, to: string): Promise<number> {
    const key = this.config.get('apiKeys.exchangeRate');
    if (from === to) return 1;

    try {
      const { data } = await firstValueFrom(
        this.http.get(`https://v6.exchangerate-api.com/v6/${key}/pair/${from}/${to}`),
      );
      return data?.conversion_rate ?? 1;
    } catch {
      return 1;
    }
  }

  // ─── Private Helpers ─────────────────────────────────────────────────────

  private async avGet(params: Record<string, string>): Promise<any> {
    const avKey = this.config.get('apiKeys.alphaVantage');
    const url = new URL(this.AV_BASE);
    Object.entries({ ...params, apikey: avKey }).forEach(([k, v]) => url.searchParams.set(k, v));

    const { data } = await firstValueFrom(this.http.get(url.toString(), { timeout: 10000 }));
    if (data?.Note || data?.Information) {
      this.logger.warn(`Alpha Vantage rate limit hit`);
    }
    return data;
  }

  private async yahooQuote(ticker: string): Promise<any> {
    const url = `${this.YAHOO_BASE}/chart/${ticker}?metrics=high&interval=1d&range=2d`;
    const { data } = await firstValueFrom(this.http.get(url, { timeout: 5000 }));
    const result = data?.chart?.result?.[0];
    if (!result) throw new NotFoundException('Ticker not found');

    const meta = result.meta;
    return {
      ticker,
      price: meta.regularMarketPrice,
      change: meta.regularMarketPrice - meta.previousClose,
      changePercent: ((meta.regularMarketPrice - meta.previousClose) / meta.previousClose) * 100,
      open: meta.regularMarketOpen,
      high: meta.regularMarketDayHigh,
      low: meta.regularMarketDayLow,
      volume: meta.regularMarketVolume,
      marketCap: meta.marketCap,
      week52High: meta.fiftyTwoWeekHigh,
      week52Low: meta.fiftyTwoWeekLow,
    };
  }

  private async yahooSearch(query: string): Promise<any[]> {
    const url = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(query)}&quotesCount=10`;
    const { data } = await firstValueFrom(this.http.get(url, { timeout: 5000 }));
    return (data?.quotes ?? []).map((q: any) => ({
      ticker: q.symbol,
      name: q.shortname || q.longname,
      exchange: q.exchange,
      type: q.quoteType,
    }));
  }

  private async alphaVantageQuote(ticker: string): Promise<any> {
    const data = await this.avGet({ function: 'GLOBAL_QUOTE', symbol: ticker });
    const q = (data?.['Global Quote'] ?? {}) as Record<string, string>;
    if (!q || !q['05. price']) throw new Error('No AV quote');

    return {
      ticker,
      price: parseFloat(q['05. price']),
      change: parseFloat(q['09. change']),
      changePercent: parseFloat(q['10. change percent']?.replace('%', '')),
      open: parseFloat(q['02. open']),
      high: parseFloat(q['03. high']),
      low: parseFloat(q['04. low']),
      volume: parseInt(q['06. volume']),
      week52High: parseFloat(q['03. high']),
      week52Low: parseFloat(q['04. low']),
    };
  }

  private num(val: any): number | undefined {
    if (val === null || val === undefined || val === 'None' || val === '-') return undefined;
    const n = parseFloat(String(val));
    return isNaN(n) ? undefined : n;
  }

  private firstValue(obj: Record<string, any> | undefined): any {
    if (!obj) return null;
    const keys = Object.keys(obj);
    return keys.length > 0 ? obj[keys[0]] : null;
  }
}
