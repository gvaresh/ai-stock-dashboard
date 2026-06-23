import React, { useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { stocksApi } from '../../api';

interface IndexTick {
  symbol: string;
  label: string;
  price: number;
  change: number;
  changePercent: number;
}

const INDICES = [
  { symbol: '^GSPC', label: 'S&P 500' },
  { symbol: '^DJI',  label: 'DOW' },
  { symbol: '^IXIC', label: 'NASDAQ' },
  { symbol: '^RUT',  label: 'RUSSELL 2K' },
  { symbol: '^VIX',  label: 'VIX' },
  { symbol: 'GC=F',  label: 'GOLD' },
  { symbol: 'CL=F',  label: 'OIL WTI' },
  { symbol: 'BTC-USD', label: 'BTC' },
  { symbol: 'DX-Y.NYB', label: 'DXY' },
  { symbol: '^TNX',  label: '10Y YIELD' },
];

function Tick({ item }: { item: IndexTick }) {
  const pos = item.changePercent >= 0;
  return (
    <span style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: '8px',
      padding: '0 20px',
      borderRight: '1px solid rgba(255,255,255,0.04)',
      whiteSpace: 'nowrap',
      fontSize: '12px',
    }}>
      <span style={{ color: 'var(--text-muted)', fontWeight: 500, letterSpacing: '0.04em' }}>
        {item.label}
      </span>
      <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-primary)' }}>
        {item.price?.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
      </span>
      <span style={{
        fontFamily: 'var(--font-mono)',
        color: pos ? 'var(--bull)' : 'var(--bear)',
        fontSize: '11px',
      }}>
        {pos ? '+' : ''}{item.changePercent?.toFixed(2)}%
      </span>
    </span>
  );
}

export default function MarketBar() {
  const scrollRef = useRef<HTMLDivElement>(null);
  const animRef   = useRef<number>();
  const posRef    = useRef(0);

  // In a real build, fetch all indices; here we use mocked data with Alpha Vantage
  const { data: indices } = useQuery({
    queryKey: ['market-indices'],
    queryFn: async (): Promise<IndexTick[]> => {
      // Attempt to fetch a few key quotes; fall back to mock on error
      const tickers = ['SPY', 'QQQ', 'IWM', 'VIX'];
      const results = await Promise.allSettled(tickers.map((t) => stocksApi.quote(t)));
      return INDICES.map((idx, i) => {
        const r = results[i];
        if (r?.status === 'fulfilled') {
          return { ...idx, price: r.value.price, change: r.value.change, changePercent: r.value.changePercent };
        }
        // fallback mock
        const seed = idx.symbol.charCodeAt(0);
        const mock = 100 + seed * 2 + Math.random() * 20;
        const pct  = (Math.random() - 0.4) * 2;
        return { ...idx, price: parseFloat(mock.toFixed(2)), change: mock * pct / 100, changePercent: parseFloat(pct.toFixed(2)) };
      });
    },
    staleTime: 60_000,
    refetchInterval: 60_000,
    initialData: INDICES.map((idx) => ({ ...idx, price: 0, change: 0, changePercent: 0 })),
  });

  // Smooth auto-scroll
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const speed = 0.5;

    const step = () => {
      posRef.current += speed;
      if (posRef.current >= el.scrollWidth / 2) posRef.current = 0;
      el.style.transform = `translateX(-${posRef.current}px)`;
      animRef.current = requestAnimationFrame(step);
    };
    animRef.current = requestAnimationFrame(step);
    return () => { if (animRef.current) cancelAnimationFrame(animRef.current); };
  }, []);

  const isOpen = (() => {
    const now = new Date();
    const ny  = new Date(now.toLocaleString('en-US', { timeZone: 'America/New_York' }));
    const day = ny.getDay();
    const m   = ny.getHours() * 60 + ny.getMinutes();
    return day >= 1 && day <= 5 && m >= 570 && m < 960;
  })();

  const doubled = [...(indices ?? []), ...(indices ?? [])]; // duplicate for seamless loop

  return (
    <div style={{
      height: '36px',
      background: 'var(--bg-surface)',
      borderBottom: '1px solid var(--border)',
      display: 'flex',
      alignItems: 'center',
      overflow: 'hidden',
      flexShrink: 0,
      userSelect: 'none',
    }}>
      {/* Market status pill */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        padding: '0 14px',
        borderRight: '1px solid var(--border)',
        flexShrink: 0,
        height: '100%',
      }}>
        <span style={{
          width: 6, height: 6,
          borderRadius: '50%',
          background: isOpen ? 'var(--bull)' : 'var(--text-muted)',
          boxShadow: isOpen ? '0 0 6px var(--bull)' : 'none',
          animation: isOpen ? 'live-dot 1.5s ease-in-out infinite' : 'none',
        }} />
        <span style={{ fontSize: '11px', color: isOpen ? 'var(--bull)' : 'var(--text-muted)', fontWeight: 600, letterSpacing: '0.06em' }}>
          {isOpen ? 'LIVE' : 'CLOSED'}
        </span>
      </div>

      {/* Scrolling ticker */}
      <div style={{ flex: 1, overflow: 'hidden', position: 'relative' }}>
        <div ref={scrollRef} style={{ display: 'inline-flex', willChange: 'transform' }}>
          {doubled.map((item, i) => (
            <React.Fragment key={`${item.symbol}-${i}`}>
              <Tick item={item} />
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* Clock */}
      <MarketClock />
    </div>
  );
}

function MarketClock() {
  const [time, setTime] = React.useState('');
  useEffect(() => {
    const update = () => {
      const ny = new Date().toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour12: false });
      setTime(`${ny} ET`);
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div style={{ padding: '0 14px', flexShrink: 0, borderLeft: '1px solid var(--border)' }}>
      <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', color: 'var(--text-muted)' }}>
        {time}
      </span>
    </div>
  );
}
