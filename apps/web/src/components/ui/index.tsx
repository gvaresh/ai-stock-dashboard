import React from 'react';

// ─── Card ─────────────────────────────────────────────────────────────────────
export function Card({
  children, className = '', glow = false,
  style,
}: { children: React.ReactNode; className?: string; glow?: boolean; style?: React.CSSProperties }) {
  return (
    <div
      className={`card ${glow ? 'card-glow' : ''} ${className}`}
      style={{ padding: '16px', ...style }}
    >
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '14px' }}>
      <div>
        <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>{title}</div>
        {subtitle && <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>{subtitle}</div>}
      </div>
      {action}
    </div>
  );
}

// ─── Badge ────────────────────────────────────────────────────────────────────
type BadgeVariant = 'buy' | 'sell' | 'hold' | 'neutral' | 'accent' | 'p0' | 'p1' | 'p2';

export function Badge({ children, variant = 'neutral', size = 'sm' }: {
  children: React.ReactNode;
  variant?: BadgeVariant;
  size?: 'xs' | 'sm';
}) {
  const styles: Record<BadgeVariant, React.CSSProperties> = {
    buy:     { background: 'var(--bull-dim)',   color: 'var(--bull)',   border: '1px solid rgba(16,217,140,0.3)' },
    sell:    { background: 'var(--bear-dim)',   color: 'var(--bear)',   border: '1px solid rgba(247,68,90,0.3)' },
    hold:    { background: 'var(--warn-dim)',   color: 'var(--warn)',   border: '1px solid rgba(245,166,35,0.3)' },
    neutral: { background: 'rgba(255,255,255,0.04)', color: 'var(--text-secondary)', border: '1px solid var(--border)' },
    accent:  { background: 'var(--accent-dim)', color: 'var(--accent)', border: '1px solid rgba(0,196,255,0.3)' },
    p0:      { background: 'var(--bear-dim)',   color: 'var(--bear)' },
    p1:      { background: 'var(--warn-dim)',   color: 'var(--warn)' },
    p2:      { background: 'var(--accent-dim)', color: 'var(--accent)' },
  };

  return (
    <span style={{
      ...styles[variant],
      display: 'inline-flex',
      alignItems: 'center',
      borderRadius: '4px',
      padding: size === 'xs' ? '2px 5px' : '3px 8px',
      fontSize: size === 'xs' ? '10px' : '11px',
      fontWeight: 600,
      fontFamily: 'var(--font-mono)',
      letterSpacing: '0.04em',
      whiteSpace: 'nowrap',
    }}>
      {children}
    </span>
  );
}

// ─── Button ───────────────────────────────────────────────────────────────────
export function Button({
  children, onClick, variant = 'ghost', size = 'md', disabled = false,
  loading = false, icon, fullWidth = false,
}: {
  children?: React.ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'ghost' | 'danger' | 'success';
  size?: 'sm' | 'md';
  disabled?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
  fullWidth?: boolean;
}) {
  const base: React.CSSProperties = {
    display: 'inline-flex', alignItems: 'center', gap: '6px',
    borderRadius: '8px', fontWeight: 500, cursor: disabled ? 'not-allowed' : 'pointer',
    border: 'none', outline: 'none', transition: 'all 0.12s ease',
    opacity: disabled ? 0.5 : 1, whiteSpace: 'nowrap',
    width: fullWidth ? '100%' : undefined, justifyContent: fullWidth ? 'center' : undefined,
    padding: size === 'sm' ? '5px 10px' : '7px 14px',
    fontSize: size === 'sm' ? '12px' : '13px',
  };

  const variantStyles: Record<string, React.CSSProperties> = {
    primary: { background: 'var(--accent)', color: 'var(--bg-deep)' },
    ghost:   { background: 'rgba(255,255,255,0.04)', border: '1px solid var(--border)', color: 'var(--text-secondary)' },
    danger:  { background: 'var(--bear-dim)', border: '1px solid rgba(247,68,90,0.3)', color: 'var(--bear)' },
    success: { background: 'var(--bull-dim)', border: '1px solid rgba(16,217,140,0.3)', color: 'var(--bull)' },
  };

  return (
    <button onClick={disabled ? undefined : onClick} style={{ ...base, ...variantStyles[variant] }}>
      {loading ? <Spinner size={12} /> : icon}
      {children}
    </button>
  );
}

// ─── Input ────────────────────────────────────────────────────────────────────
export function Input({
  value, onChange, placeholder, type = 'text', prefix, suffix, size = 'md',
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  prefix?: React.ReactNode;
  suffix?: React.ReactNode;
  size?: 'sm' | 'md';
}) {
  return (
    <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
      {prefix && (
        <span style={{ position: 'absolute', left: '10px', color: 'var(--text-muted)', pointerEvents: 'none' }}>
          {prefix}
        </span>
      )}
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        style={{
          width: '100%',
          background: 'var(--bg-surface)',
          border: '1px solid var(--border)',
          borderRadius: '8px',
          color: 'var(--text-primary)',
          padding: size === 'sm' ? '6px 10px' : '8px 12px',
          paddingLeft: prefix ? '32px' : undefined,
          paddingRight: suffix ? '32px' : undefined,
          fontSize: '13px',
          fontFamily: 'var(--font-display)',
          outline: 'none',
        }}
        onFocus={(e) => { e.target.style.borderColor = 'var(--accent)'; e.target.style.boxShadow = '0 0 0 3px var(--accent-dim)'; }}
        onBlur={(e)  => { e.target.style.borderColor = 'var(--border)'; e.target.style.boxShadow = 'none'; }}
      />
      {suffix && (
        <span style={{ position: 'absolute', right: '10px', color: 'var(--text-muted)' }}>
          {suffix}
        </span>
      )}
    </div>
  );
}

// ─── Spinner ──────────────────────────────────────────────────────────────────
export function Spinner({ size = 16, color = 'var(--accent)' }: { size?: number; color?: string }) {
  return (
    <svg
      width={size} height={size}
      viewBox="0 0 24 24"
      style={{ animation: 'spin 0.75s linear infinite', flexShrink: 0 }}
    >
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      <circle cx="12" cy="12" r="10" fill="none" stroke={color} strokeWidth="2" opacity="0.25" />
      <path d="M12 2a10 10 0 0 1 10 10" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

// ─── ScoreBar ─────────────────────────────────────────────────────────────────
export function ScoreBar({ score, max = 100, showValue = true }: { score: number; max?: number; showValue?: boolean }) {
  const pct   = (score / max) * 100;
  const color = pct >= 70 ? 'var(--bull)' : pct >= 40 ? 'var(--warn)' : 'var(--bear)';

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
      <div className="score-bar" style={{ flex: 1 }}>
        <div
          className="score-bar-fill"
          style={{ width: `${pct}%`, background: color }}
        />
      </div>
      {showValue && (
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '12px', color, minWidth: '28px', textAlign: 'right' }}>
          {score}
        </span>
      )}
    </div>
  );
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────
export function Skeleton({ height = 20, width = '100%', style }: {
  height?: number; width?: number | string; style?: React.CSSProperties;
}) {
  return (
    <div
      className="skeleton"
      style={{ height, width, borderRadius: '4px', ...style }}
    />
  );
}

// ─── Empty State ──────────────────────────────────────────────────────────────
export function Empty({ icon, title, subtitle }: { icon?: React.ReactNode; title: string; subtitle?: string }) {
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      justifyContent: 'center', padding: '40px 20px', gap: '8px',
      color: 'var(--text-muted)', textAlign: 'center',
    }}>
      {icon && <div style={{ marginBottom: '4px', opacity: 0.4 }}>{icon}</div>}
      <div style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text-secondary)' }}>{title}</div>
      {subtitle && <div style={{ fontSize: '12px' }}>{subtitle}</div>}
    </div>
  );
}

// ─── Price Change ─────────────────────────────────────────────────────────────
export function PriceChange({ value, showSign = true, suffix = '%' }: {
  value: number; showSign?: boolean; suffix?: string;
}) {
  const pos = value >= 0;
  return (
    <span style={{
      fontFamily: 'var(--font-mono)',
      color: pos ? 'var(--bull)' : 'var(--bear)',
      fontSize: 'inherit',
    }}>
      {showSign && (pos ? '+' : '')}{value?.toFixed(2)}{suffix}
    </span>
  );
}
