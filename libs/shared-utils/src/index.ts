// ─── Number Formatters ────────────────────────────────────────────────────────
export const formatPrice = (price: number, decimals = 2): string =>
  price?.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: decimals, maximumFractionDigits: decimals }) ?? '—';

export const formatBigNumber = (n: number): string => {
  if (n >= 1e12) return `$${(n / 1e12).toFixed(1)}T`;
  if (n >= 1e9)  return `$${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6)  return `$${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3)  return `$${(n / 1e3).toFixed(1)}K`;
  return `$${n}`;
};

export const formatPercent = (n: number, decimals = 2): string =>
  `${n >= 0 ? '+' : ''}${n?.toFixed(decimals)}%`;

export const formatVolume = (n: number): string => {
  if (n >= 1e9) return `${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return `${n}`;
};

// ─── Validators ───────────────────────────────────────────────────────────────
export const isValidTicker = (ticker: string): boolean =>
  /^[A-Z]{1,5}(\.[A-Z]{1,2})?$/.test(ticker.toUpperCase());

export const isValidEmail = (email: string): boolean =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

export const isStrongPassword = (pw: string): { ok: boolean; errors: string[] } => {
  const errors: string[] = [];
  if (pw.length < 8)              errors.push('At least 8 characters');
  if (!/[A-Z]/.test(pw))          errors.push('At least one uppercase letter');
  if (!/[0-9]/.test(pw))          errors.push('At least one number');
  if (!/[^A-Za-z0-9]/.test(pw))   errors.push('At least one special character');
  return { ok: errors.length === 0, errors };
};

// ─── Date Helpers ─────────────────────────────────────────────────────────────
export const isMarketOpen = (): boolean => {
  const ny  = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/New_York' }));
  const day = ny.getDay();
  const min = ny.getHours() * 60 + ny.getMinutes();
  return day >= 1 && day <= 5 && min >= 570 && min < 960;
};

export const isPreMarket = (): boolean => {
  const ny  = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/New_York' }));
  const day = ny.getDay();
  const min = ny.getHours() * 60 + ny.getMinutes();
  return day >= 1 && day <= 5 && min >= 240 && min < 570;
};

export const isAfterHours = (): boolean => {
  const ny  = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/New_York' }));
  const day = ny.getDay();
  const min = ny.getHours() * 60 + ny.getMinutes();
  return day >= 1 && day <= 5 && min >= 960 && min < 1200;
};

export const tradingSession = (): 'PRE_MARKET' | 'OPEN' | 'AFTER_HOURS' | 'CLOSED' => {
  if (isPreMarket())   return 'PRE_MARKET';
  if (isMarketOpen())  return 'OPEN';
  if (isAfterHours())  return 'AFTER_HOURS';
  return 'CLOSED';
};

export const relativeTime = (date: string | Date): string => {
  const diff = Date.now() - new Date(date).getTime();
  const s = diff / 1000;
  if (s < 60)    return 'just now';
  if (s < 3600)  return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
};

// ─── Score / Signal Helpers ───────────────────────────────────────────────────
export const scoreToSignal = (score: number): 'BUY' | 'HOLD' | 'SELL' => {
  if (score >= 65) return 'BUY';
  if (score >= 40) return 'HOLD';
  return 'SELL';
};

export const signalColor = (signal: 'BUY' | 'HOLD' | 'SELL'): string => {
  if (signal === 'BUY')  return 'var(--bull)';
  if (signal === 'SELL') return 'var(--bear)';
  return 'var(--warn)';
};

// ─── Rate Limiter (server-side) ────────────────────────────────────────────────
export class RateLimiter {
  private counts = new Map<string, { count: number; reset: number }>();

  constructor(
    private limit: number,
    private windowMs: number,
  ) {}

  check(key: string): { allowed: boolean; remaining: number; resetMs: number } {
    const now = Date.now();
    const entry = this.counts.get(key);

    if (!entry || entry.reset < now) {
      this.counts.set(key, { count: 1, reset: now + this.windowMs });
      return { allowed: true, remaining: this.limit - 1, resetMs: this.windowMs };
    }

    if (entry.count >= this.limit) {
      return { allowed: false, remaining: 0, resetMs: entry.reset - now };
    }

    entry.count++;
    return { allowed: true, remaining: this.limit - entry.count, resetMs: entry.reset - now };
  }
}

// ─── Cache TTL Constants ──────────────────────────────────────────────────────
export const TTL = {
  QUOTE:          30,       // 30s — real-time price
  TECHNICALS:     5 * 60,   // 5min — technical indicators
  FUNDAMENTALS:   60 * 60,  // 1h — financial ratios
  NEWS:           5 * 60,   // 5min — news feed
  SENTIMENT:      15 * 60,  // 15min — sentiment scores
  AI_SCORE:       30 * 60,  // 30min — AI analysis
  MARKET_SUMMARY: 5 * 60,   // 5min — market brief
  SECTOR:         5 * 60,   // 5min — sector performance
  INSIDER:        60 * 60,  // 1h — insider transactions
  SCREENER:       5 * 60,   // 5min — screener results
} as const;

// ─── CSV helpers ──────────────────────────────────────────────────────────────
export const toCsv = (rows: Record<string, unknown>[], columns: string[]): string => {
  const header = columns.join(',');
  const body   = rows.map((r) => columns.map((c) => JSON.stringify(r[c] ?? '')).join(',')).join('\n');
  return `${header}\n${body}`;
};

export const downloadCsv = (csv: string, filename: string) => {
  const blob = new Blob([csv], { type: 'text/csv' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
};
