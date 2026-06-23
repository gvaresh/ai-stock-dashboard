import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { portfolioApi } from '../../../api';
import { Card, CardHeader, Badge, Button, Input, ScoreBar, Spinner, PriceChange } from '../../ui';
import { Briefcase, Plus, TrendingUp, TrendingDown } from 'lucide-react';

export default function Portfolio() {
  const qc = useQueryClient();
  const [showAdd, setShowAdd] = useState(false);
  const [newTicker, setNewTicker] = useState('');
  const [newShares, setNewShares] = useState('');
  const [newPrice, setNewPrice]   = useState('');

  const { data: portfolios, isLoading } = useQuery({
    queryKey: ['portfolios'],
    queryFn: portfolioApi.list,
  });

  const firstPortfolio = portfolios?.[0];

  const { data: pnl, isLoading: pnlLoading } = useQuery({
    queryKey: ['pnl', firstPortfolio?.id],
    queryFn: () => portfolioApi.pnl(firstPortfolio!.id),
    enabled: !!firstPortfolio?.id,
  });

  const createMut = useMutation({
    mutationFn: () => portfolioApi.create({ name: 'My Portfolio' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['portfolios'] }),
  });

  const addMut = useMutation({
    mutationFn: () => portfolioApi.addPosition(firstPortfolio!.id, {
      ticker: newTicker.toUpperCase(),
      shares: parseFloat(newShares),
      price: parseFloat(newPrice),
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['portfolios'] });
      qc.invalidateQueries({ queryKey: ['pnl'] });
      setNewTicker(''); setNewShares(''); setNewPrice('');
      setShowAdd(false);
    },
  });

  if (isLoading) return <div style={{ padding: '20px' }}><Spinner /></div>;

  if (!firstPortfolio) {
    return (
      <div style={{ padding: '20px', display: 'flex', alignItems: 'center', justifyContent: 'center', height: '400px', flexDirection: 'column', gap: '12px' }}>
        <Briefcase size={40} style={{ opacity: 0.3, color: 'var(--text-muted)' }} />
        <p style={{ color: 'var(--text-muted)', fontSize: '14px' }}>No portfolio yet</p>
        <Button variant="primary" onClick={() => createMut.mutate()} loading={createMut.isPending}>
          Create Portfolio
        </Button>
      </div>
    );
  }

  const summary = pnl?.summary;

  return (
    <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <h1 style={{ fontSize: '18px', fontWeight: 700, margin: 0 }}>Portfolio Tracker</h1>
        <Button variant="primary" icon={<Plus size={14} />} onClick={() => setShowAdd(!showAdd)}>
          Add Position
        </Button>
      </div>

      {/* Summary Cards */}
      {summary && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px' }}>
          {[
            { label: 'Portfolio Value', value: `$${summary.totalValue?.toLocaleString('en-US', { maximumFractionDigits: 0 })}`, color: 'var(--text-primary)' },
            { label: 'Total Cost',      value: `$${summary.totalCost?.toLocaleString('en-US', { maximumFractionDigits: 0 })}`, color: 'var(--text-secondary)' },
            { label: 'Total Gain',      value: `${summary.totalGain >= 0 ? '+' : ''}$${summary.totalGain?.toLocaleString('en-US', { maximumFractionDigits: 0 })}`, color: summary.totalGain >= 0 ? 'var(--bull)' : 'var(--bear)' },
            { label: 'Return',          value: `${summary.totalGainPct >= 0 ? '+' : ''}${summary.totalGainPct?.toFixed(2)}%`, color: summary.totalGainPct >= 0 ? 'var(--bull)' : 'var(--bear)' },
          ].map(({ label, value, color }) => (
            <Card key={label}>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '4px' }}>{label}</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '18px', fontWeight: 700, color }}>{value}</div>
            </Card>
          ))}
        </div>
      )}

      {/* Add Position Form */}
      {showAdd && (
        <Card style={{ border: '1px solid var(--border-active)' }}>
          <CardHeader title="Add Position" />
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <Input value={newTicker}  onChange={setNewTicker}  placeholder="Ticker" size="sm" />
            <Input value={newShares}  onChange={setNewShares}  placeholder="Shares" type="number" size="sm" />
            <Input value={newPrice}   onChange={setNewPrice}   placeholder="Avg Price ($)" type="number" size="sm" />
            <Button variant="primary" onClick={() => addMut.mutate()} loading={addMut.isPending} disabled={!newTicker || !newShares || !newPrice}>
              Add
            </Button>
          </div>
        </Card>
      )}

      {/* Positions Table */}
      <Card>
        <CardHeader title="Positions" />
        {pnlLoading ? <Spinner /> : (
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: '80px 1fr 80px 80px 90px 90px 80px', gap: '8px', padding: '6px 8px', fontSize: '10px', color: 'var(--text-muted)', fontWeight: 600, letterSpacing: '0.06em', borderBottom: '1px solid var(--border)' }}>
              <span>TICKER</span><span>WEIGHT</span><span>SHARES</span><span>AVG COST</span><span>CURRENT</span><span>GAIN/LOSS</span><span>DAY %</span>
            </div>
            {(pnl?.positions ?? []).map((pos: any) => (
              <div key={pos.ticker} style={{ display: 'grid', gridTemplateColumns: '80px 1fr 80px 80px 90px 90px 80px', gap: '8px', padding: '8px', borderBottom: '1px solid rgba(255,255,255,0.03)', alignItems: 'center' }}>
                <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--accent)' }}>{pos.ticker}</span>
                <div><ScoreBar score={Math.round(pos.weight)} /></div>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '12px', color: 'var(--text-secondary)' }}>{pos.shares}</span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '12px', color: 'var(--text-muted)' }}>${pos.avgCost?.toFixed(2)}</span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '12px', color: 'var(--text-primary)' }}>${pos.currentPrice?.toFixed(2)}</span>
                <PriceChange value={pos.gainPct} />
                <PriceChange value={pos.dayChange} />
              </div>
            ))}
            {!pnl?.positions?.length && (
              <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '12px' }}>
                No positions yet — add your first position above
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
