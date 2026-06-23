// NewsSentiment/index.tsx
import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { newsApi } from '../../../api';
import { Card, CardHeader, Badge, Input, Skeleton } from '../../ui';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { ExternalLink } from 'lucide-react';

export default function NewsSentiment() {
  const [ticker, setTicker] = useState('AAPL');

  const { data: news,      isLoading: nL } = useQuery({ queryKey: ['news', ticker],         queryFn: () => newsApi.feed(ticker) });
  const { data: sentiment, isLoading: sL } = useQuery({ queryKey: ['sentiment', ticker],    queryFn: () => newsApi.sentimentHistory(ticker) });
  const { data: ratings,   isLoading: rL } = useQuery({ queryKey: ['ratings', ticker],      queryFn: () => newsApi.analystRatings(ticker) });

  return (
    <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <h1 style={{ fontSize: '18px', fontWeight: 700, margin: 0 }}>News & Sentiment</h1>
        <Input value={ticker} onChange={setTicker} size="sm" />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '12px' }}>
        {/* Sentiment Chart */}
        <Card>
          <CardHeader title="AI Sentiment Score — 30 Day" subtitle="NewsAPI + Claude sentiment analysis" />
          {sL ? <Skeleton height={160} /> : (
            <ResponsiveContainer width="100%" height={160}>
              <AreaChart data={sentiment ?? []} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="sentGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#00C4FF" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#00C4FF" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="date" tick={{ fontSize: 9 }} interval={6} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 9 }} />
                <Tooltip contentStyle={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '11px' }} />
                <Area type="monotone" dataKey="score" stroke="var(--accent)" fill="url(#sentGrad)" strokeWidth={1.5} dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </Card>

        {/* Analyst Ratings */}
        <Card>
          <CardHeader title="Analyst Ratings" />
          {rL ? <Skeleton height={160} /> : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '180px', overflow: 'auto' }}>
              {(ratings ?? []).slice(0, 6).map((r: any, i: number) => (
                <div key={i} style={{ display: 'flex', gap: '6px', alignItems: 'center', fontSize: '11px' }}>
                  <span style={{ color: 'var(--text-muted)', minWidth: '80px', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.firm}</span>
                  <Badge variant={r.current === 'BUY' || r.current === 'STRONG_BUY' ? 'buy' : r.current === 'SELL' ? 'sell' : 'hold'} size="xs">
                    {r.current?.replace('_', ' ')}
                  </Badge>
                  <span style={{ color: 'var(--text-muted)', marginLeft: 'auto' }}>{r.date?.slice(0, 10)}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* News Feed */}
      <Card>
        <CardHeader title="Latest News" subtitle={`${ticker} · AI-compressed bullets`} />
        {nL ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} height={60} />)}
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' }}>
            {(news ?? []).slice(0, 8).map((article: any, i: number) => (
              <div key={i} style={{ padding: '12px', background: 'var(--bg-surface)', borderRadius: '8px', border: '1px solid var(--border)' }}>
                <div style={{ display: 'flex', gap: '6px', marginBottom: '6px', alignItems: 'flex-start' }}>
                  <div style={{ flex: 1, fontSize: '12px', fontWeight: 500, color: 'var(--text-primary)', lineHeight: 1.4 }}>
                    {article.title}
                  </div>
                  <a href={article.url} target="_blank" rel="noopener noreferrer" style={{ flexShrink: 0 }}>
                    <ExternalLink size={12} color="var(--text-muted)" />
                  </a>
                </div>
                <div style={{ display: 'flex', gap: '6px', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>{article.source} · {new Date(article.publishedAt).toLocaleDateString()}</span>
                  <Badge variant={article.sentiment === 'POSITIVE' ? 'buy' : article.sentiment === 'NEGATIVE' ? 'sell' : 'hold'} size="xs">
                    {article.sentiment}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
