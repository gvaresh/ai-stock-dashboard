import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';

export interface NewsArticle {
  id: string;
  title: string;
  description: string;
  url: string;
  source: string;
  publishedAt: string;
  imageUrl?: string;
  aiBullets?: string[];
  sentiment?: 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE';
  sentimentScore?: number;
  relevancyScore?: number;
  ticker?: string;
}

export interface AnalystRating {
  firm: string;
  analyst?: string;
  prior: 'STRONG_BUY' | 'BUY' | 'HOLD' | 'SELL' | 'STRONG_SELL';
  current: 'STRONG_BUY' | 'BUY' | 'HOLD' | 'SELL' | 'STRONG_SELL';
  priorTarget?: number;
  currentTarget?: number;
  targetChange?: number;
  date: string;
  action: 'UPGRADE' | 'DOWNGRADE' | 'MAINTAIN' | 'INITIATE';
}

@Injectable()
export class NewsService {
  private readonly logger = new Logger(NewsService.name);
  private redditToken: string | null = null;
  private redditTokenExpiry: number = 0;

  constructor(private http: HttpService, private config: ConfigService) {}

  // ─── News Feed ────────────────────────────────────────────────────────────

  async getNewsFeed(ticker: string, page = 1): Promise<NewsArticle[]> {
    const [newsApiArticles, finnhubNews] = await Promise.allSettled([
      this.fetchNewsApi(ticker, page),
      this.fetchFinnhubNews(ticker),
    ]);

    const combined: NewsArticle[] = [
      ...(newsApiArticles.status === 'fulfilled' ? newsApiArticles.value : []),
      ...(finnhubNews.status === 'fulfilled' ? finnhubNews.value : []),
    ];

    // Deduplicate by title similarity
    const seen = new Set<string>();
    return combined
      .filter((a) => {
        const key = a.title.slice(0, 40).toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
      .slice(0, 20);
  }

  private async fetchNewsApi(ticker: string, page = 1): Promise<NewsArticle[]> {
    const key = this.config.get('apiKeys.newsApi');
    if (!key) return [];

    const from = new Date(Date.now() - 7 * 86400000).toISOString().split('T')[0];
    const url = `https://newsapi.org/v2/everything?q=${ticker}&from=${from}&sortBy=publishedAt&pageSize=10&page=${page}&apiKey=${key}`;

    try {
      const { data } = await firstValueFrom(this.http.get(url, { timeout: 6000 }));
      return (data?.articles ?? []).map((a: any, i: number) => ({
        id: `newsapi-${i}-${Date.now()}`,
        title: a.title || '',
        description: a.description || '',
        url: a.url,
        source: a.source?.name || 'NewsAPI',
        publishedAt: a.publishedAt,
        imageUrl: a.urlToImage,
        ticker,
        sentiment: this.quickSentiment(a.title + ' ' + a.description),
      }));
    } catch {
      return [];
    }
  }

  private async fetchFinnhubNews(ticker: string): Promise<NewsArticle[]> {
    const key = this.config.get('apiKeys.finnhub');
    if (!key) return [];

    const to   = new Date().toISOString().split('T')[0];
    const from = new Date(Date.now() - 7 * 86400000).toISOString().split('T')[0];

    try {
      const { data } = await firstValueFrom(
        this.http.get(
          `https://finnhub.io/api/v1/company-news?symbol=${ticker}&from=${from}&to=${to}&token=${key}`,
          { timeout: 6000 },
        ),
      );

      return (data ?? []).slice(0, 10).map((a: any, i: number) => ({
        id: `finnhub-${i}-${a.id}`,
        title: a.headline,
        description: a.summary,
        url: a.url,
        source: a.source,
        publishedAt: new Date(a.datetime * 1000).toISOString(),
        imageUrl: a.image,
        ticker,
        sentiment: this.quickSentiment(a.headline + ' ' + a.summary),
      }));
    } catch {
      return [];
    }
  }

  // ─── Sentiment History ────────────────────────────────────────────────────

  async getSentimentHistory(ticker: string, days = 30): Promise<Array<{
    date: string; score: number; mentions: number; articles: number;
  }>> {
    // Build daily sentiment from news headlines over the window
    const buckets: Record<string, { scores: number[]; articles: number }> = {};

    try {
      const key = this.config.get('apiKeys.newsApi');
      if (!key) return this.mockSentimentHistory(days);

      const from = new Date(Date.now() - days * 86400000).toISOString().split('T')[0];
      const url = `https://newsapi.org/v2/everything?q=${ticker}&from=${from}&sortBy=publishedAt&pageSize=100&apiKey=${key}`;
      const { data } = await firstValueFrom(this.http.get(url, { timeout: 8000 }));

      (data?.articles ?? []).forEach((a: any) => {
        const date = a.publishedAt?.split('T')[0];
        if (!date) return;
        if (!buckets[date]) buckets[date] = { scores: [], articles: 0 };
        const score = this.sentimentScore(a.title + ' ' + a.description);
        buckets[date].scores.push(score);
        buckets[date].articles++;
      });

      return Object.entries(buckets)
        .map(([date, b]) => ({
          date,
          score: Math.round(b.scores.reduce((s, v) => s + v, 0) / b.scores.length),
          mentions: b.articles * 3,
          articles: b.articles,
        }))
        .sort((a, b) => a.date.localeCompare(b.date));
    } catch {
      return this.mockSentimentHistory(days);
    }
  }

  // ─── Analyst Ratings ─────────────────────────────────────────────────────

  async getAnalystRatings(ticker: string): Promise<AnalystRating[]> {
    const key = this.config.get('apiKeys.alphaVantage');
    if (!key) return this.mockAnalystRatings(ticker);

    try {
      const { data } = await firstValueFrom(
        this.http.get(
          `https://www.alphavantage.co/query?function=ANALYTICS_FIXED_WINDOW&SYMBOLS=${ticker}&RANGE=3month&INTERVAL=MONTHLY&OHLC=close&CALCULATIONS=MEAN&apikey=${key}`,
          { timeout: 8000 },
        ),
      );

      // Alpha Vantage doesn't have a direct analyst ratings endpoint in free tier
      // Use Finnhub as primary
      const finnhubKey = this.config.get('apiKeys.finnhub');
      if (finnhubKey) {
        const { data: fData } = await firstValueFrom(
          this.http.get(
            `https://finnhub.io/api/v1/stock/recommendation?symbol=${ticker}&token=${finnhubKey}`,
            { timeout: 6000 },
          ),
        );

        if (Array.isArray(fData) && fData.length > 0) {
          return fData.slice(0, 12).map((r: any) => ({
            firm: 'Consensus',
            prior: this.ratingLabel(r.hold + r.sell),
            current: this.ratingLabel(r.buy + r.strongBuy),
            date: r.period,
            action: 'MAINTAIN',
            currentTarget: 0,
          }));
        }
      }

      return this.mockAnalystRatings(ticker);
    } catch {
      return this.mockAnalystRatings(ticker);
    }
  }

  // ─── Reddit Mentions ──────────────────────────────────────────────────────

  async getRedditMentions(ticker: string): Promise<Array<{
    subreddit: string; count: number; sentiment: number;
    topPost: string; url: string;
  }>> {
    const token = await this.getRedditToken();
    if (!token) return [];

    const subreddits = ['wallstreetbets', 'stocks', 'investing', 'StockMarket'];
    const results = await Promise.allSettled(
      subreddits.map(async (sub) => {
        const { data } = await firstValueFrom(
          this.http.get(
            `https://oauth.reddit.com/r/${sub}/search?q=${ticker}&restrict_sr=1&sort=new&limit=25&t=week`,
            {
              timeout: 5000,
              headers: {
                Authorization: `Bearer ${token}`,
                'User-Agent': this.config.get('apiKeys.redditUserAgent', 'ai-stock/1.0'),
              },
            },
          ),
        );

        const posts = data?.data?.children ?? [];
        if (posts.length === 0) return null;

        const avgSentiment = posts
          .map((p: any) => this.sentimentScore(p.data.title))
          .reduce((a: number, b: number) => a + b, 0) / posts.length;

        return {
          subreddit: sub,
          count: posts.length,
          sentiment: Math.round(avgSentiment),
          topPost: posts[0]?.data?.title ?? '',
          url: `https://reddit.com/r/${sub}/search?q=${ticker}`,
        };
      }),
    );

    return results
      .filter((r) => r.status === 'fulfilled' && r.value !== null)
      .map((r) => (r as PromiseFulfilledResult<any>).value);
  }

  // ─── Earnings Calendar ────────────────────────────────────────────────────

  async getEarningsCalendar(days = 30): Promise<Array<{
    ticker: string; name: string; date: string;
    epsEstimate: number; session: string;
  }>> {
    const key = this.config.get('apiKeys.finnhub');
    if (!key) return [];

    const from = new Date().toISOString().split('T')[0];
    const to   = new Date(Date.now() + days * 86400000).toISOString().split('T')[0];

    try {
      const { data } = await firstValueFrom(
        this.http.get(
          `https://finnhub.io/api/v1/calendar/earnings?from=${from}&to=${to}&token=${key}`,
          { timeout: 8000 },
        ),
      );

      return (data?.earningsCalendar ?? []).slice(0, 50).map((e: any) => ({
        ticker: e.symbol,
        name: e.symbol,
        date: e.date,
        epsEstimate: e.epsEstimate ?? 0,
        session: e.hour === 'amc' ? 'AMC' : 'BMO',
      }));
    } catch {
      return [];
    }
  }

  // ─── Reddit Auth ──────────────────────────────────────────────────────────

  private async getRedditToken(): Promise<string | null> {
    if (this.redditToken && Date.now() < this.redditTokenExpiry) return this.redditToken;

    const clientId     = this.config.get('apiKeys.redditClientId');
    const clientSecret = this.config.get('apiKeys.redditClientSecret');
    if (!clientId || !clientSecret) return null;

    try {
      const { data } = await firstValueFrom(
        this.http.post(
          'https://www.reddit.com/api/v1/access_token',
          'grant_type=client_credentials',
          {
            auth: { username: clientId, password: clientSecret },
            headers: {
              'Content-Type': 'application/x-www-form-urlencoded',
              'User-Agent': this.config.get('apiKeys.redditUserAgent', 'ai-stock/1.0'),
            },
          },
        ),
      );

      this.redditToken = data.access_token;
      this.redditTokenExpiry = Date.now() + (data.expires_in - 60) * 1000;
      return this.redditToken;
    } catch {
      return null;
    }
  }

  // ─── Sentiment Helpers ────────────────────────────────────────────────────

  private quickSentiment(text: string): 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE' {
    const score = this.sentimentScore(text);
    if (score > 60) return 'POSITIVE';
    if (score < 40) return 'NEGATIVE';
    return 'NEUTRAL';
  }

  private sentimentScore(text: string): number {
    const lower = text.toLowerCase();
    const pos = ['surge', 'beat', 'record', 'rally', 'buy', 'growth', 'profit', 'gains', 'bullish', 'up', 'rise', 'strong', 'upgrade', 'positive', 'soar', 'jump'];
    const neg = ['crash', 'miss', 'fall', 'drop', 'sell', 'loss', 'decline', 'bearish', 'down', 'weak', 'downgrade', 'negative', 'plunge', 'slump', 'warning', 'risk'];

    let score = 50;
    pos.forEach((w) => { if (lower.includes(w)) score += 8; });
    neg.forEach((w) => { if (lower.includes(w)) score -= 8; });
    return Math.max(0, Math.min(100, score));
  }

  private ratingLabel(count: number): 'STRONG_BUY' | 'BUY' | 'HOLD' | 'SELL' | 'STRONG_SELL' {
    if (count > 10) return 'STRONG_BUY';
    if (count > 5) return 'BUY';
    if (count > 2) return 'HOLD';
    return 'SELL';
  }

  private mockSentimentHistory(days: number) {
    return Array.from({ length: days }, (_, i) => {
      const d = new Date(Date.now() - (days - i) * 86400000);
      return {
        date: d.toISOString().split('T')[0],
        score: 45 + Math.round(Math.random() * 30),
        mentions: 20 + Math.round(Math.random() * 100),
        articles: 3 + Math.round(Math.random() * 8),
      };
    });
  }

  private mockAnalystRatings(ticker: string): AnalystRating[] {
    const firms = ['Goldman Sachs', 'Morgan Stanley', 'JPMorgan', 'Barclays', 'Citi', 'UBS'];
    return firms.map((firm, i) => ({
      firm,
      prior: 'HOLD' as const,
      current: i % 3 === 0 ? 'BUY' as const : i % 3 === 1 ? 'HOLD' as const : 'SELL' as const,
      priorTarget: 150 + i * 5,
      currentTarget: 160 + i * 5,
      targetChange: 10,
      date: new Date(Date.now() - i * 7 * 86400000).toISOString().split('T')[0],
      action: i % 3 === 0 ? 'UPGRADE' as const : 'MAINTAIN' as const,
    }));
  }
}
