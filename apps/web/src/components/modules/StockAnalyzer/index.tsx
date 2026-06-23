import React, { useState, useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { Search, Plus, Star, TrendingUp, TrendingDown, Activity } from 'lucide-react';
import { stocksApi, aiApi } from '../../../api';
import { Card, CardHeader, Badge, Button, Input, ScoreBar, Skeleton, PriceChange, Spinner } from '../../ui';
import { useUIStore } from '../../../stores';
import {
  ComposedChart, Line, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  ReferenceLine, Legend,
} from 'recharts';

// ─── Search Bar ───────────────────────────────────────────────────────────────
function TickerSearch({ onSelect }: { onSelect: (ticker: string) => void }) {
  const [q, setQ]               = useState('');
  const [open, setOpen]         = useState(false);
  const [loading, setLoading]   = useState(false);
  const [results, setResults]   = useState<any[]>([]);

  useEffect(() => {
    if (q.length < 1) { setResults([]); return; }
    const id = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await stocksApi.search(q);
        setResults(res.slice(0, 8));
      } finally {
        setLoading(false);
      }
    }, 350);
    return () => clearTimeout(id);
  }, [q]);

  return (
    <div style={{ position: 'relative', maxWidth: '420px' }}>
      <Input
        value={q}
        onChange={(v) => { setQ(v); setOpen(true); }}
        placeholder="Search ticker or company… (e.g. AAPL, Tesla)"
        prefix={loading ? <Spinner size={14} /> : <Search size={14} />}
      />
      {open && results.length > 0 && (
        <div style={{
          position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 50,
          background: 'var(--bg-surface)', border: '1px solid var(--border-active)',
          borderRadius: '8px', marginTop: '4px', overflow: 'hidden',
          boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
        }}>
          {results.map((r) => (
            <div
              key={r.ticker}
              onClick={() => { onSelect(r.ticker); setQ(''); setOpen(false); }}
              style={{ padding: '10px 14px', cursor: 'pointer', display: 'flex', gap: '10px', alignItems: 'center' }}
              onMouseEnter={(e) => e.currentTarget.style.background = 'var(--bg-card)'}
              onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
            >
              <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--accent)', minWidth: '60px' }}>
                {r.ticker}
              </span>
              <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{r.name}</span>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)', marginLeft: 'auto' }}>{r.exchange}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Quote Header ─────────────────────────────────────────────────────────────
function QuoteHeader({ ticker }: { ticker: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ['quote', ticker],
    queryFn: () => stocksApi.quote(ticker),
    refetchInterval: 30_000,
  });

  if (isLoading) return (
    <div style={{ display: 'flex', gap: '16px' }}>
      {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} height={40} width={120} />)}
    </div>
  );

  const pos = (data?.changePercent ?? 0) >= 0;

  return (
    <div style={{ display: 'flex', alignItems: 'baseline', gap: '20px', flexWrap: 'wrap' }}>
      <div>
        <div style={{ fontSize: '32px', fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--text-primary)' }}>
          ${data?.price?.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </div>
        <PriceChange value={data?.changePercent ?? 0} />
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '12px', color: 'var(--text-muted)', marginLeft: '8px' }}>
          ({data?.change >= 0 ? '+' : ''}{data?.change?.toFixed(2)})
        </span>
      </div>
      {[
        { label: 'Open',     value: data?.open },
        { label: 'High',     value: data?.high },
        { label: 'Low',      value: data?.low },
        { label: '52W High', value: data?.week52High },
        { label: '52W Low',  value: data?.week52Low },
        { label: 'Volume',   value: data?.volume ? `${(data.volume / 1e6).toFixed(1)}M` : '—', mono: false },
        { label: 'Mkt Cap',  value: data?.marketCap ? `$${(data.marketCap / 1e9).toFixed(1)}B` : '—', mono: false },
      ].map(({ label, value, mono = true }) => (
        <div key={label}>
          <div style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 500, letterSpacing: '0.06em' }}>{label}</div>
          <div style={{ fontFamily: mono ? 'var(--font-mono)' : undefined, fontSize: '13px', color: 'var(--text-primary)' }}>
            {typeof value === 'number' ? `$${value?.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : value}
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── AI Score Card ────────────────────────────────────────────────────────────
function AiScoreCard({ ticker }: { ticker: string }) {
  const { aiProvider } = useUIStore();
  const [multiMode, setMultiMode] = useState(false);

  const { data: quoteData } = useQuery({ queryKey: ['quote', ticker], queryFn: () => stocksApi.quote(ticker) });
  const { data: fundData }  = useQuery({ queryKey: ['fundamentals', ticker], queryFn: () => stocksApi.fundamentals(ticker) });

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['ai-score', ticker, aiProvider, multiMode],
    queryFn: () => aiApi.score(ticker, { ...quoteData, ...fundData }, { provider: aiProvider, multi: multiMode }),
    enabled: !!quoteData,
    staleTime: 30 * 60_000,
  });

  const signalColor = data?.signal === 'BUY' ? 'var(--bull)' : data?.signal === 'SELL' ? 'var(--bear)' : 'var(--warn)';

  return (
    <Card glow>
      <CardHeader
        title="AI Score Engine"
        subtitle={`${aiProvider.toUpperCase()} · 15-factor analysis`}
        action={
          <div style={{ display: 'flex', gap: '6px' }}>
            <Button size="sm" variant={multiMode ? 'success' : 'ghost'} onClick={() => setMultiMode(!multiMode)}>
              Multi-AI
            </Button>
            <Button size="sm" variant="ghost" onClick={() => refetch()}>↻</Button>
          </div>
        }
      />

      {isLoading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <Skeleton height={60} />
          {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} height={20} />)}
        </div>
      ) : data ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* Score Hero */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div style={{
              width: '72px', height: '72px', borderRadius: '50%',
              background: `conic-gradient(${signalColor} ${data.score}%, rgba(255,255,255,0.06) 0%)`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: `0 0 20px ${signalColor}40`,
            }}>
              <div style={{
                width: '56px', height: '56px', borderRadius: '50%',
                background: 'var(--bg-card)',
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
              }}>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '18px', fontWeight: 700, color: signalColor }}>
                  {data.score}
                </span>
              </div>
            </div>
            <div>
              <Badge variant={data.signal === 'BUY' ? 'buy' : data.signal === 'SELL' ? 'sell' : 'hold'} size="sm">
                {data.signal}
              </Badge>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px' }}>
                {data.confidence}% confidence
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px', maxWidth: '200px' }}>
                {data.summary?.slice(0, 80)}…
              </div>
            </div>
          </div>

          {/* Factor Breakdown */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {(data.factors ?? []).slice(0, 8).map((f: any) => (
              <div key={f.name} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '11px', color: 'var(--text-muted)', minWidth: '110px' }}>{f.name}</span>
                <ScoreBar score={f.score} max={10} showValue={false} />
                <span style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)', minWidth: '20px' }}>
                  {f.score}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div style={{ color: 'var(--text-muted)', fontSize: '13px' }}>No AI score available — check API key</div>
      )}
    </Card>
  );
}

// ─── Candlestick Chart ────────────────────────────────────────────────────────
function PriceChart({ ticker }: { ticker: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ['ohlcv', ticker],
    queryFn: () => stocksApi.ohlcv(ticker, 'compact'),
    staleTime: 60_000,
  });

  if (isLoading) return <Card><Skeleton height={200} /></Card>;

  const chartData = (data ?? []).slice(-60).map((d: any) => ({
    date: d.date,
    price: d.close,
    volume: d.volume / 1e6,
    open: d.open, high: d.high, low: d.low, close: d.close,
  }));

  return (
    <Card style={{ gridColumn: 'span 2' }}>
      <CardHeader title="Price Chart" subtitle="60-day daily close" />
      <ResponsiveContainer width="100%" height={220}>
        <ComposedChart data={chartData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
          <XAxis dataKey="date" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} tickLine={false} interval={9} />
          <YAxis yAxisId="price" domain={['auto', 'auto']} tick={{ fontSize: 10 }} tickLine={false} />
          <YAxis yAxisId="vol" orientation="right" tick={{ fontSize: 10 }} tickLine={false} />
          <Tooltip
            contentStyle={{ background: 'var(--bg-surface)', border: '1px solid var(--border-active)', borderRadius: '8px', fontSize: '12px' }}
          />
          <Bar yAxisId="vol" dataKey="volume" fill="rgba(255,255,255,0.05)" barSize={3} />
          <Line yAxisId="price" type="monotone" dataKey="price" stroke="var(--accent)" dot={false} strokeWidth={1.5} />
        </ComposedChart>
      </ResponsiveContainer>
    </Card>
  );
}

// ─── Financial Ratios ─────────────────────────────────────────────────────────
function FinancialRatios({ ticker }: { ticker: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ['fundamentals', ticker],
    queryFn: () => stocksApi.fundamentals(ticker),
    staleTime: 60 * 60_000,
  });

  const items = [
    { label: 'P/E Ratio',      value: data?.peRatio,       suffix: 'x', context: 'Lower = cheaper vs earnings' },
    { label: 'P/B Ratio',      value: data?.pbRatio,       suffix: 'x' },
    { label: 'P/S Ratio',      value: data?.psRatio,       suffix: 'x' },
    { label: 'EV/EBITDA',      value: data?.evEbitda,      suffix: 'x' },
    { label: 'ROE',            value: data?.roe,           suffix: '%' },
    { label: 'Net Margin',     value: data?.netMargin,     suffix: '%' },
    { label: 'Gross Margin',   value: data?.grossMargin,   suffix: '%' },
    { label: 'Debt/Equity',    value: data?.debtEquity,    suffix: 'x' },
    { label: 'Rev Growth',     value: data?.revenueGrowth, suffix: '%' },
    { label: 'EPS Growth',     value: data?.epsGrowth,     suffix: '%' },
    { label: 'Div Yield',      value: data?.dividendYield, suffix: '%' },
    { label: 'Beta',           value: data?.beta,          suffix: '' },
  ];

  return (
    <Card>
      <CardHeader title="Financial Ratios" subtitle="Alpha Vantage fundamental data" />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
        {items.map(({ label, value, suffix }) => (
          <div key={label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 0', borderBottom: '1px solid var(--border-subtle)' }}>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{label}</span>
            {isLoading ? <Skeleton height={12} width={40} /> : (
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '12px', color: 'var(--text-secondary)' }}>
                {value !== undefined ? `${value?.toFixed(2)}${suffix}` : '—'}
              </span>
            )}
          </div>
        ))}
      </div>
    </Card>
  );
}

// ─── Technical Indicators Panel ───────────────────────────────────────────────
function TechnicalPanel({ ticker }: { ticker: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ['technicals', ticker],
    queryFn: () => stocksApi.technicals(ticker),
    staleTime: 5 * 60_000,
  });

  if (isLoading) return <Card><Skeleton height={160} /></Card>;

  const items = [
    { label: 'RSI (14)',    value: data?.rsi, alert: (v: number) => v > 70 ? 'OVERBOUGHT' : v < 30 ? 'OVERSOLD' : null },
    { label: 'MACD',       value: data?.macd, suffix: '' },
    { label: 'SMA 50',     value: data?.sma50 },
    { label: 'SMA 200',    value: data?.sma200 },
    { label: 'BB Upper',   value: data?.bollingerUpper },
    { label: 'BB Lower',   value: data?.bollingerLower },
  ];

  return (
    <Card>
      <CardHeader title="Technicals" />
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '12px' }}>
        {items.map(({ label, value, alert, suffix = '$' }) => {
          const alertMsg = alert?.(value ?? 0);
          return (
            <div key={label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{label}</span>
              <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                {alertMsg && <Badge variant={alertMsg === 'OVERBOUGHT' ? 'sell' : 'buy'} size="xs">{alertMsg}</Badge>}
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '12px', color: 'var(--text-secondary)' }}>
                  {value !== undefined ? `${suffix}${value?.toFixed(2)}` : '—'}
                </span>
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
        {data?.goldenCross && <Badge variant="buy" size="xs">Golden Cross ✓</Badge>}
        {data?.deathCross  && <Badge variant="sell" size="xs">Death Cross ✗</Badge>}
        {!data?.goldenCross && !data?.deathCross && <Badge variant="neutral" size="xs">No cross signal</Badge>}
      </div>
    </Card>
  );
}

// ─── Main Analyzer ────────────────────────────────────────────────────────────
export default function StockAnalyzer() {
  const params = useParams<{ ticker?: string }>();
  const { selectedTicker, setTicker } = useUIStore();
  const ticker = params.ticker?.toUpperCase() || selectedTicker || '';

  return (
    <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Search */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <h1 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
          Stock Analyzer
        </h1>
        <TickerSearch onSelect={setTicker} />
      </div>

      {!ticker ? (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '300px', flexDirection: 'column', gap: '12px', color: 'var(--text-muted)' }}>
          <Search size={40} style={{ opacity: 0.3 }} />
          <p style={{ fontSize: '14px' }}>Search for a ticker to start your analysis</p>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
            {['AAPL','MSFT','NVDA','TSLA','AMZN','GOOGL'].map((t) => (
              <button key={t} onClick={() => setTicker(t)}
                style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '6px', padding: '5px 12px', color: 'var(--accent)', fontSize: '12px', cursor: 'pointer', fontFamily: 'var(--font-mono)' }}>
                {t}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Quote */}
          <Card style={{ padding: '16px 20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '22px', fontWeight: 800, color: 'var(--accent)' }}>
                {ticker}
              </div>
            </div>
            <QuoteHeader ticker={ticker} />
          </Card>

          {/* Main Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
            <AiScoreCard ticker={ticker} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <TechnicalPanel ticker={ticker} />
            </div>
            <FinancialRatios ticker={ticker} />
            <PriceChart ticker={ticker} />
          </div>
        </div>
      )}
    </div>
  );
}
