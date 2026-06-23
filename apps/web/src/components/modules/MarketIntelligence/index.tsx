// MarketIntelligence/index.tsx
import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { marketIntelApi } from '../../../api';
import { Card, CardHeader, Badge, Input, Skeleton, PriceChange } from '../../ui';
import { Eye, TrendingDown, TrendingUp, Building2 } from 'lucide-react';

export default function MarketIntelligence() {
  const [ticker, setTicker] = useState('AAPL');

  const { data: insiders,      isLoading: iL } = useQuery({ queryKey: ['insiders', ticker],      queryFn: () => marketIntelApi.insiders(ticker) });
  const { data: institutions,  isLoading: instL } = useQuery({ queryKey: ['institutions', ticker], queryFn: () => marketIntelApi.institutionals(ticker) });
  const { data: blocks,        isLoading: bL } = useQuery({ queryKey: ['blocks', ticker],        queryFn: () => marketIntelApi.blockTrades(ticker) });
  const { data: short,         isLoading: sL } = useQuery({ queryKey: ['short', ticker],         queryFn: () => marketIntelApi.shortInterest(ticker) });

  return (
    <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <h1 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>Market Intelligence</h1>
        <Input value={ticker} onChange={setTicker} size="sm" prefix={<Eye size={14} />} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px' }}>
        {/* Insider Tracker */}
        <Card>
          <CardHeader title="Insider Transactions" subtitle="SEC Form 4 filings" />
          {iL ? <Skeleton height={120} /> : (insiders?.length ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {(insiders ?? []).slice(0, 5).map((ins: any, i: number) => (
                <div key={i} style={{ display: 'flex', gap: '8px', padding: '6px 8px', background: 'var(--bg-surface)', borderRadius: '6px' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: '12px', fontWeight: 500, color: 'var(--text-primary)' }}>{ins.insiderName || 'Insider'}</div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{ins.insiderTitle || 'Officer'} · {ins.filingDate}</div>
                  </div>
                  <Badge variant={ins.transactionType === 'PURCHASE' ? 'buy' : 'sell'} size="xs">{ins.transactionType || 'BUY'}</Badge>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ color: 'var(--text-muted)', fontSize: '12px', padding: '20px', textAlign: 'center' }}>
              No recent insider filings (check SEC EDGAR API key)
            </div>
          ))}
        </Card>

        {/* Institutional Holders */}
        <Card>
          <CardHeader title="Institutional Holders" subtitle="13F quarterly filings" />
          {instL ? <Skeleton height={120} /> : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {(institutions ?? []).slice(0, 5).map((h: any, i: number) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Building2 size={13} color="var(--text-muted)" />
                  <span style={{ flex: 1, fontSize: '12px', color: 'var(--text-secondary)' }}>{h.name}</span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', color: h.qoqChange >= 0 ? 'var(--bull)' : 'var(--bear)' }}>
                    {h.qoqChange >= 0 ? '+' : ''}{(h.qoqChange / 1000).toFixed(0)}K
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Block Trades */}
        <Card>
          <CardHeader title="Block Trades" subtitle={`Large prints >$500K · Polygon.io`} />
          {bL ? <Skeleton height={120} /> : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {(blocks ?? []).slice(0, 5).map((b: any, i: number) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '5px 8px', background: 'var(--bg-surface)', borderRadius: '6px' }}>
                  {b.direction === 'BUY' ? <TrendingUp size={13} color="var(--bull)" /> : <TrendingDown size={13} color="var(--bear)" />}
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', color: 'var(--text-primary)' }}>${b.price?.toFixed(2)}</span>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{b.size?.toLocaleString()} shares</span>
                  <span style={{ marginLeft: 'auto', fontFamily: 'var(--font-mono)', fontSize: '11px', color: b.isDarkPool ? 'var(--warn)' : 'var(--text-muted)' }}>
                    ${(b.value / 1e6).toFixed(1)}M {b.isDarkPool ? '🌑' : ''}
                  </span>
                </div>
              ))}
              {!blocks?.length && <div style={{ color: 'var(--text-muted)', fontSize: '12px', textAlign: 'center', padding: '20px' }}>No recent block trades</div>}
            </div>
          )}
        </Card>

        {/* Short Interest */}
        <Card>
          <CardHeader title="Short Interest" subtitle="FINRA / Finnhub data" />
          {sL ? <Skeleton height={120} /> : short ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {[
                { label: 'Short Float',       value: `${short.shortFloat?.toFixed(1)}%`, hl: short.shortFloat > 20 ? 'bear' : 'bull' },
                { label: 'Days to Cover',     value: `${short.daysToCover?.toFixed(1)}d`, hl: short.daysToCover > 10 ? 'bear' : 'neutral' },
                { label: 'Short Interest',    value: `${(short.shortInterest / 1e6).toFixed(1)}M shares`, hl: 'neutral' },
                { label: 'Squeeze Probability', value: `${short.squeezeProbability?.toFixed(0)}%`, hl: short.squeezeProbability > 50 ? 'bull' : 'neutral' },
              ].map(({ label, value, hl }) => (
                <div key={label} style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{label}</span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '13px', color: hl === 'bull' ? 'var(--bull)' : hl === 'bear' ? 'var(--bear)' : 'var(--text-secondary)' }}>
                    {value}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
        </Card>
      </div>
    </div>
  );
}
