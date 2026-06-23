import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { alertsApi } from '../../../api';
import { Card, CardHeader, Badge, Button, Input, Spinner, Empty } from '../../ui';
import { Bell, Plus, Trash2, ToggleLeft, ToggleRight } from 'lucide-react';

const CONDITION_TYPES = [
  { value: 'price',          label: 'Price ($)' },
  { value: 'percent_change', label: '% Change' },
  { value: 'rsi',            label: 'RSI' },
  { value: 'volume',         label: 'Volume' },
  { value: 'ai_score',       label: 'AI Score' },
];

const OPERATORS = [
  { value: 'gte',          label: '≥ above' },
  { value: 'lte',          label: '≤ below' },
  { value: 'crosses_above', label: 'crosses above' },
  { value: 'crosses_below', label: 'crosses below' },
];

const ALERT_TEMPLATES = [
  { name: 'Price Target Hit',    type: 'PRICE', conditions: [{ field: 'price', operator: 'gte', value: 200 }], channels: ['email', 'push'] },
  { name: 'RSI Oversold',       type: 'TECHNICAL', conditions: [{ field: 'rsi', operator: 'lte', value: 30 }],  channels: ['push'] },
  { name: 'AI Score Drops',     type: 'AI_SCORE', conditions: [{ field: 'ai_score', operator: 'lte', value: 40 }], channels: ['email'] },
  { name: '5% Intraday Drop',   type: 'PRICE', conditions: [{ field: 'percent_change', operator: 'lte', value: -5 }], channels: ['email', 'push'] },
  { name: 'Volume Surge 2x',    type: 'VOLUME', conditions: [{ field: 'volume', operator: 'gte', value: 2 }], channels: ['push'] },
];

export default function Alerts() {
  const qc = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    ticker: 'AAPL',
    type: 'PRICE',
    field: 'price',
    operator: 'gte',
    value: 0,
    channels: ['push'] as string[],
  });

  const { data: alerts, isLoading } = useQuery({
    queryKey: ['alerts'],
    queryFn: alertsApi.list,
  });

  const createMut = useMutation({
    mutationFn: () => alertsApi.create({
      ticker: form.ticker.toUpperCase(),
      type: form.type,
      conditions: [{ field: form.field, operator: form.operator, value: form.value }],
      channels: form.channels,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['alerts'] });
      setShowCreate(false);
    },
  });

  const toggleMut = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      alertsApi.update(id, { isActive }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['alerts'] }),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => alertsApi.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['alerts'] }),
  });

  const toggleChannel = (ch: string) =>
    setForm((f) => ({
      ...f,
      channels: f.channels.includes(ch)
        ? f.channels.filter((c) => c !== ch)
        : [...f.channels, ch],
    }));

  return (
    <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
            Smart Alerts
          </h1>
          <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '2px 0 0' }}>
            Multi-channel alerts — email, push, WebSocket — evaluated every minute during market hours
          </p>
        </div>
        <Button variant="primary" icon={<Plus size={14} />} onClick={() => setShowCreate(!showCreate)}>
          New Alert
        </Button>
      </div>

      {/* Quick Templates */}
      <Card>
        <CardHeader title="Quick Templates" subtitle="Click to prefill form" />
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {ALERT_TEMPLATES.map((t) => (
            <button
              key={t.name}
              onClick={() => {
                const cond = t.conditions[0];
                setForm((f) => ({ ...f, type: t.type, field: cond.field, operator: cond.operator, value: cond.value, channels: t.channels }));
                setShowCreate(true);
              }}
              style={{
                padding: '5px 12px', borderRadius: '6px',
                border: '1px solid var(--border)', background: 'var(--bg-surface)',
                color: 'var(--text-secondary)', fontSize: '11px', cursor: 'pointer',
                transition: 'all 0.12s',
              }}
              onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'var(--border-active)'; e.currentTarget.style.color = 'var(--accent)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.color = 'var(--text-secondary)'; }}
            >
              {t.name}
            </button>
          ))}
        </div>
      </Card>

      {/* Create Form */}
      {showCreate && (
        <Card style={{ border: '1px solid var(--border-active)' }}>
          <CardHeader
            title="Create Alert"
            action={<button onClick={() => setShowCreate(false)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '18px' }}>×</button>}
          />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {/* Ticker + Type row */}
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'flex-end' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '11px', color: 'var(--text-muted)' }}>TICKER</label>
                <Input value={form.ticker} onChange={(v) => setForm((f) => ({ ...f, ticker: v }))} size="sm" />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '11px', color: 'var(--text-muted)' }}>CONDITION</label>
                <select
                  value={form.field}
                  onChange={(e) => setForm((f) => ({ ...f, field: e.target.value }))}
                  style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: '6px', color: 'var(--text-primary)', padding: '6px 10px', fontSize: '12px' }}
                >
                  {CONDITION_TYPES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '11px', color: 'var(--text-muted)' }}>OPERATOR</label>
                <select
                  value={form.operator}
                  onChange={(e) => setForm((f) => ({ ...f, operator: e.target.value }))}
                  style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: '6px', color: 'var(--text-primary)', padding: '6px 10px', fontSize: '12px' }}
                >
                  {OPERATORS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '11px', color: 'var(--text-muted)' }}>VALUE</label>
                <input
                  type="number"
                  value={form.value}
                  onChange={(e) => setForm((f) => ({ ...f, value: parseFloat(e.target.value) }))}
                  style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: '6px', color: 'var(--text-primary)', padding: '6px 10px', fontSize: '12px', width: '80px', outline: 'none' }}
                />
              </div>
            </div>

            {/* Channels */}
            <div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '6px' }}>DELIVERY CHANNELS</div>
              <div style={{ display: 'flex', gap: '8px' }}>
                {['email', 'push', 'sms'].map((ch) => (
                  <button
                    key={ch}
                    onClick={() => toggleChannel(ch)}
                    style={{
                      padding: '5px 12px', borderRadius: '6px', fontSize: '12px', cursor: 'pointer',
                      border: `1px solid ${form.channels.includes(ch) ? 'var(--border-active)' : 'var(--border)'}`,
                      background: form.channels.includes(ch) ? 'var(--accent-dim)' : 'transparent',
                      color: form.channels.includes(ch) ? 'var(--accent)' : 'var(--text-muted)',
                    }}
                  >
                    {ch.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            {/* Preview */}
            <div style={{ background: 'var(--bg-surface)', padding: '10px 12px', borderRadius: '6px', fontSize: '12px', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
              Alert when <strong style={{ color: 'var(--accent)' }}>{form.ticker}</strong> {form.field.replace('_', ' ')} {OPERATORS.find((o) => o.value === form.operator)?.label} <strong style={{ color: 'var(--warn)' }}>{form.value}</strong>
              {' → '}{form.channels.join(' + ')}
            </div>

            <Button variant="primary" onClick={() => createMut.mutate()} loading={createMut.isPending} fullWidth>
              Create Alert
            </Button>
          </div>
        </Card>
      )}

      {/* Active Alerts List */}
      <Card>
        <CardHeader
          title="Active Alerts"
          subtitle={`${(alerts ?? []).filter((a: any) => a.isActive).length} active · ${(alerts ?? []).length} total`}
        />
        {isLoading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '30px' }}><Spinner /></div>
        ) : !(alerts ?? []).length ? (
          <Empty icon={<Bell size={32} />} title="No alerts yet" subtitle="Create your first alert above or use a quick template" />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {(alerts ?? []).map((alert: any) => {
              const cond = Array.isArray(alert.conditions) ? alert.conditions[0] : {};
              return (
                <div
                  key={alert.id}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '12px',
                    padding: '12px 14px', borderRadius: '8px',
                    background: alert.isActive ? 'var(--bg-surface)' : 'rgba(255,255,255,0.02)',
                    border: `1px solid ${alert.triggeredAt ? 'rgba(247,68,90,0.2)' : alert.isActive ? 'var(--border)' : 'rgba(255,255,255,0.04)'}`,
                    opacity: alert.isActive ? 1 : 0.6,
                  }}
                >
                  {alert.isActive
                    ? <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--bull)', boxShadow: '0 0 6px var(--bull)', flexShrink: 0 }} />
                    : <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--text-muted)', flexShrink: 0 }} />
                  }

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                      <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--accent)', fontSize: '13px' }}>
                        {alert.ticker || 'MARKET'}
                      </span>
                      <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                        {cond.field?.replace('_', ' ')} {cond.operator?.replace('_', ' ')} <strong>{cond.value}</strong>
                      </span>
                      {alert.triggeredAt && (
                        <Badge variant="sell" size="xs">
                          TRIGGERED {new Date(alert.triggeredAt).toLocaleDateString()}
                        </Badge>
                      )}
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                      Channels: {(alert.channels ?? []).join(', ')} · Created {new Date(alert.createdAt).toLocaleDateString()}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                    <button
                      onClick={() => toggleMut.mutate({ id: alert.id, isActive: !alert.isActive })}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: alert.isActive ? 'var(--bull)' : 'var(--text-muted)', padding: '4px' }}
                    >
                      {alert.isActive ? <ToggleRight size={18} /> : <ToggleLeft size={18} />}
                    </button>
                    <button
                      onClick={() => deleteMut.mutate(alert.id)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--bear)', padding: '4px', opacity: 0.6 }}
                      onMouseEnter={(e) => e.currentTarget.style.opacity = '1'}
                      onMouseLeave={(e) => e.currentTarget.style.opacity = '0.6'}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
