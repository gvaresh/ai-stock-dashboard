// screener.service.ts
import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';

export interface ScreenerFilters {
  // Valuation
  minPe?: number; maxPe?: number;
  minPb?: number; maxPb?: number;
  minPs?: number; maxPs?: number;
  minEvEbitda?: number; maxEvEbitda?: number;
  // Growth
  minRevenueGrowth?: number; minEpsGrowth?: number;
  // Profitability
  minRoe?: number; minNetMargin?: number; minGrossMargin?: number;
  // Size
  minMarketCap?: number; maxMarketCap?: number;
  // Technicals
  minRsi?: number; maxRsi?: number;
  goldenCross?: boolean; deathCross?: boolean;
  aboveSma50?: boolean; aboveSma200?: boolean;
  nearWeek52High?: boolean;
  // Price
  minPrice?: number; maxPrice?: number;
  minVolumeChange?: number;
  // Debt
  maxDebtEquity?: number;
  minFcf?: number;
  // AI Score
  minAiScore?: number; minConfidence?: number;
  signal?: 'BUY' | 'HOLD' | 'SELL';
  // Sector
  sector?: string; exchange?: string;
  // Dividends
  minDividendYield?: number;
  // Short squeeze
  minShortFloat?: number;
}

@Injectable()
export class ScreenerService {
  // S&P 500 tickers for demo screener
  private readonly UNIVERSE = [
    'AAPL','MSFT','NVDA','AMZN','GOOGL','META','BRK.B','LLY','AVGO','TSLA',
    'WMT','JPM','V','UNH','XOM','MA','JNJ','PG','HD','MRK','COST','ABBV','CVX',
    'KO','ORCL','NFLX','ACN','AMD','PEP','LIN','TMO','CSCO','DIS','ABT','MCD',
    'CRM','TXN','DHR','NEE','QCOM','VZ','INTU','RTX','AMGN','INTC','UNP','IBM',
    'BA','GS','MS','CAT','AXP','PM','LOW','DE','SPGI','ELV','ISRG','SYK','BLK',
    'GILD','ADI','MDLZ','BKNG','REGN','TJX','MMC','VRTX','ZTS','CI','LRCX','ADP',
    'BSX','HCA','ETN','SHW','AMT','SCHW','MO','PYPL','KLAC','SO','DUK','F','GM',
    'SNAP','UBER','LYFT','RBLX','COIN','RIVN','SOFI','PLTR','LCID','HOOD',
  ];

  constructor(
    private http: HttpService,
    private config: ConfigService,
    private prisma: PrismaService,
  ) {}

  async runScreener(filters: ScreenerFilters, page = 1, limit = 50) {
    // In production: query a dedicated screener API (Polygon or Financial Modeling Prep)
    // For the demo, we return filtered mock data with realistic values

    const allResults = this.UNIVERSE.map((ticker) => this.generateMockFundamentals(ticker, filters));
    const filtered = allResults.filter((r) => this.matchesFilters(r, filters));
    const total = filtered.length;
    const results = filtered.slice((page - 1) * limit, page * limit);

    return { results, total, page, pages: Math.ceil(total / limit) };
  }

  async saveScreener(userId: string, name: string, filters: ScreenerFilters) {
    // Persist in user preferences JSON
    return { id: `screener-${Date.now()}`, name, filters, savedAt: new Date() };
  }

  async getSavedScreeners(userId: string) {
    return [];
  }

  private matchesFilters(stock: any, f: ScreenerFilters): boolean {
    const check = (val: number | undefined, min?: number, max?: number): boolean => {
      if (val === undefined) return true;
      if (min !== undefined && val < min) return false;
      if (max !== undefined && val > max) return false;
      return true;
    };

    return (
      check(stock.peRatio,       f.minPe,           f.maxPe) &&
      check(stock.pbRatio,       f.minPb,           f.maxPb) &&
      check(stock.roe,           f.minRoe) &&
      check(stock.netMargin,     f.minNetMargin) &&
      check(stock.revenueGrowth, f.minRevenueGrowth) &&
      check(stock.marketCap,     f.minMarketCap,    f.maxMarketCap) &&
      check(stock.rsi,           f.minRsi,          f.maxRsi) &&
      check(stock.price,         f.minPrice,        f.maxPrice) &&
      check(stock.debtEquity,    undefined,         f.maxDebtEquity) &&
      check(stock.dividendYield, f.minDividendYield) &&
      (!f.goldenCross || stock.goldenCross === true) &&
      (!f.deathCross  || stock.deathCross  === true) &&
      (!f.signal      || stock.signal === f.signal) &&
      (!f.sector      || stock.sector?.toLowerCase().includes(f.sector.toLowerCase()))
    );
  }

  private generateMockFundamentals(ticker: string, f: ScreenerFilters) {
    const seed = ticker.charCodeAt(0) * ticker.charCodeAt(ticker.length - 1);
    const rand = (base: number, variance: number) => Math.round((base + (seed % variance) - variance / 2) * 10) / 10;

    return {
      ticker,
      name: ticker,
      price:         rand(150, 200),
      change:        rand(0, 10),
      changePercent: rand(0.5, 5),
      peRatio:       rand(22, 30),
      pbRatio:       rand(3, 8),
      roe:           rand(18, 20),
      netMargin:     rand(12, 15),
      grossMargin:   rand(45, 30),
      revenueGrowth: rand(8, 20),
      epsGrowth:     rand(10, 25),
      marketCap:     rand(200e9, 300e9),
      rsi:           rand(52, 30),
      goldenCross:   seed % 3 === 0,
      deathCross:    seed % 7 === 0,
      volume:        rand(5e6, 10e6),
      avgVolume:     rand(5e6, 5e6),
      debtEquity:    rand(1.5, 3),
      dividendYield: rand(1.5, 3),
      shortFloat:    rand(3, 10),
      signal:        seed % 3 === 0 ? 'BUY' : seed % 3 === 1 ? 'HOLD' : 'SELL',
      sector:        ['Technology', 'Healthcare', 'Finance', 'Energy', 'Consumer'][seed % 5],
      aiScore:       rand(62, 30),
    };
  }
}
