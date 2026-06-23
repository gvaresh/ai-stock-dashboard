// Screener/index.tsx
import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { screenerApi } from '../../../api';
import { Card, CardHeader, Badge, Button, Input, Spinner, PriceChange } from '../../ui';
import { Filter, Play } from 'lucide-react';

const FILTER_PRESETS = [
  { name: 'Value Plays',    filters: { maxPe: 15, minRoe: 12, maxDebtEquity: 1.5 } },
  { name: 'Growth Stocks',  filters: { minRevenueGrowth: 20, minEpsGrowth: 15, minRsi: 40 } },
  { name: 'Golden Cross',   filters: { goldenCross: true, minRsi: 45 } },
  { name: 'Oversold RSI',   filters: { maxRsi: 35 } },
  { name: 'High Short Float', filters: { minShortFloat: 20 } },
  { name: 'Dividend Income', filters: { minDividendYield: 3 } },
];

export default function Screener() {
  const [filters, setFilters] = useState<Record<string, any>>({});
  const [results, setResults] = useState<any[]>([]);
  const [total, setTotal]     = useState(0);

  const mutation = useMutation({
    mutationFn: () => screenerApi.run(filters),
    onSuccess: (data) => { setResults(data.results); setTotal(data.total); },
  });

  const setFilter = (k: string, v: any) => setFilters((f) => ({ ...f, [k]: v }));

  const FilterInput = ({ label, filterKey, suffix = '' }: { label: string; filterKey: string; suffix?: string }) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
      <label style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 500 }}>{label}</label>
      <input
        type="number"
        value={filters[filterKey] ?? ''}
        onChange={(e) => setFilter(filterKey, e.target.value ? parseFloat(e.target.value) : undefined)}
        placeholder="Any"
        style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: '6px', color: 'var(--text-primary)', padding: '5px 8px', fontSize: '12px', width: '80px', outline: 'none' }}
      />
    </div>
  );

  return (
    <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <h1 style={{ fontSize: '18px', fontWeight: 700, margin: 0 }}>Stock Screener</h1>

      {/* Presets */}
      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
        {FILTER_PRESETS.map((p) => (
          <button key={p.name} onClick={() => setFilters(p.filters)}
            style={{ padding: '4px 10px', borderRadius: '6px', border: '1px solid var(--border)', background: 'transparent', color: 'var(--text-secondary)', fontSize: '11px', cursor: 'pointer' }}>
            {p.name}
          </button>
        ))}
        <button onClick={() => setFilters({})} style={{ padding: '4px 10px', borderRadius: '6px', border: '1px solid var(--bear-dim)', background: 'var(--bear-dim)', color: 'var(--bear)', fontSize: '11px', cursor: 'pointer' }}>
          Clear
        </button>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader title="Filters" subtitle="Leave blank = no filter" />
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px' }}>
          <FilterInput label="Min P/E"        filterKey="minPe" />
          <FilterInput label="Max P/E"        filterKey="maxPe" />
          <FilterInput label="Min ROE %"      filterKey="minRoe" />
          <FilterInput label="Min Rev Growth" filterKey="minRevenueGrowth" suffix="%" />
          <FilterInput label="Min RSI"        filterKey="minRsi" />
          <FilterInput label="Max RSI"        filterKey="maxRsi" />
          <FilterInput label="Max D/E"        filterKey="maxDebtEquity" />
          <FilterInput label="Min Div Yield"  filterKey="minDividendYield" suffix="%" />
          <FilterInput label="Min Mkt Cap $B" filterKey="minMarketCap" />
          <FilterInput label="Min Short %"    filterKey="minShortFloat" />

          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <label style={{ fontSize: '10px', color: 'var(--text-muted)' }}>SIGNAL</label>
            <select
              value={filters.signal ?? ''}
              onChange={(e) => setFilter('signal', e.target.value || undefined)}
              style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: '6px', color: 'var(--text-primary)', padding: '5px 8px', fontSize: '12px' }}
            >
              <option value="">Any</option>
              <option value="BUY">BUY</option>
              <option value="HOLD">HOLD</option>
              <option value="SELL">SELL</option>
            </select>
          </div>

          <div style={{ display: 'flex', alignItems: 'flex-end' }}>
            <Button variant="primary" icon={<Play size={13} />} onClick={() => mutation.mutate()} loading={mutation.isPending}>
              Run Screener
            </Button>
          </div>
        </div>
      </Card>

      {/* Results */}
      {results.length > 0 && (
        <Card>
          <CardHeader title={`Results`} subtitle={`${total} matches`} />
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
              <thead>
                <tr style={{ color: 'var(--text-muted)', fontSize: '10px', letterSpacing: '0.05em' }}>
                  {['TICKER','PRICE','CHG%','P/E','ROE','REV GRW','RSI','D/E','DIV','SIGNAL'].map((h) => (
                    <th key={h} style={{ padding: '6px 8px', textAlign: 'right', fontWeight: 500, borderBottom: '1px solid var(--border)' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {results.map((r) => (
                  <tr key={r.ticker} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                    <td style={{ padding: '7px 8px', fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--accent)' }}>{r.ticker}</td>
                    <td style={{ padding: '7px 8px', fontFamily: 'var(--font-mono)', textAlign: 'right' }}>${r.price?.toFixed(2)}</td>
                    <td style={{ padding: '7px 8px', textAlign: 'right' }}><PriceChange value={r.changePercent} /></td>
                    <td style={{ padding: '7px 8px', fontFamily: 'var(--font-mono)', textAlign: 'right', color: 'var(--text-secondary)' }}>{r.peRatio?.toFixed(1)}x</td>
                    <td style={{ padding: '7px 8px', fontFamily: 'var(--font-mono)', textAlign: 'right', color: 'var(--text-secondary)' }}>{r.roe?.toFixed(1)}%</td>
                    <td style={{ padding: '7px 8px', fontFamily: 'var(--font-mono)', textAlign: 'right', color: r.revenueGrowth > 0 ? 'var(--bull)' : 'var(--bear)' }}>{r.revenueGrowth?.toFixed(1)}%</td>
                    <td style={{ padding: '7px 8px', fontFamily: 'var(--font-mono)', textAlign: 'right', color: r.rsi > 70 ? 'var(--bear)' : r.rsi < 30 ? 'var(--bull)' : 'var(--text-secondary)' }}>{r.rsi?.toFixed(0)}</td>
                    <td style={{ padding: '7px 8px', fontFamily: 'var(--font-mono)', textAlign: 'right', color: 'var(--text-secondary)' }}>{r.debtEquity?.toFixed(2)}</td>
                    <td style={{ padding: '7px 8px', fontFamily: 'var(--font-mono)', textAlign: 'right', color: 'var(--text-secondary)' }}>{r.dividendYield?.toFixed(1)}%</td>
                    <td style={{ padding: '7px 8px', textAlign: 'right' }}>
                      <Badge variant={r.signal === 'BUY' ? 'buy' : r.signal === 'SELL' ? 'sell' : 'hold'} size="xs">{r.signal}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
