import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { authApi } from '../../api';
import { useAuthStore } from '../../stores';
import { Input, Spinner } from '../../components/ui';
import { Bot, Eye, EyeOff, Lock, Mail, User } from 'lucide-react';

function PasswordStrength({ password }: { password: string }) {
  const checks = [
    { label: '8+ chars',       ok: password.length >= 8 },
    { label: 'Uppercase',      ok: /[A-Z]/.test(password) },
    { label: 'Number',         ok: /[0-9]/.test(password) },
    { label: 'Special char',   ok: /[^A-Za-z0-9]/.test(password) },
  ];
  const score = checks.filter((c) => c.ok).length;
  const colors = ['var(--bear)', 'var(--bear)', 'var(--warn)', 'var(--bull)', 'var(--bull)'];
  const labels = ['', 'Weak', 'Weak', 'Fair', 'Strong'];

  if (!password) return null;

  return (
    <div style={{ marginTop: '6px' }}>
      <div style={{ display: 'flex', gap: '4px', marginBottom: '6px' }}>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} style={{ flex: 1, height: 3, borderRadius: '2px', background: i < score ? colors[score] : 'var(--border)' }} />
        ))}
      </div>
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        {checks.map((c) => (
          <span key={c.label} style={{ fontSize: '10px', color: c.ok ? 'var(--bull)' : 'var(--text-muted)' }}>
            {c.ok ? '✓' : '○'} {c.label}
          </span>
        ))}
      </div>
    </div>
  );
}

export default function Register() {
  const navigate   = useNavigate();
  const setUser    = useAuthStore((s) => s.setUser);

  const [name, setName]               = useState('');
  const [email, setEmail]             = useState('');
  const [password, setPassword]       = useState('');
  const [confirm, setConfirm]         = useState('');
  const [showPw, setShowPw]           = useState(false);
  const [agreedTos, setAgreedTos]     = useState(false);
  const [error, setError]             = useState('');

  const mutation = useMutation({
    mutationFn: () => authApi.register(name, email, password),
    onSuccess: (data) => {
      setUser(data.user, data.accessToken);
      navigate('/overview');
    },
    onError: (err: any) => {
      setError(err?.response?.data?.message ?? 'Registration failed. Try again.');
    },
  });

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    setError('');
    if (!name || !email || !password) { setError('All fields are required'); return; }
    if (password !== confirm)          { setError('Passwords do not match'); return; }
    if (password.length < 8)           { setError('Password must be at least 8 characters'); return; }
    if (!agreedTos)                    { setError('Please accept the Terms of Service'); return; }
    mutation.mutate();
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'var(--bg-deep)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '20px', position: 'relative', overflow: 'hidden',
    }}>
      <div style={{
        position: 'absolute', inset: 0,
        backgroundImage: 'linear-gradient(rgba(0,196,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(0,196,255,0.03) 1px, transparent 1px)',
        backgroundSize: '48px 48px', pointerEvents: 'none',
      }} />

      <div style={{
        position: 'relative', zIndex: 1, width: '100%', maxWidth: '400px',
        background: 'var(--bg-surface)', border: '1px solid var(--border)',
        borderRadius: '16px', padding: '36px 32px',
        boxShadow: '0 24px 64px rgba(0,0,0,0.5)',
      }}>
        {/* Logo */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: '28px', gap: '10px' }}>
          <div style={{ width: 48, height: 48, borderRadius: '12px', background: 'var(--accent-dim)', border: '1px solid rgba(0,196,255,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Bot size={24} color="var(--accent)" />
          </div>
          <div style={{ textAlign: 'center' }}>
            <h1 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
              Create Account
            </h1>
            <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '4px 0 0' }}>
              AI Stock Dashboard — Free access during beta
            </p>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div>
            <label style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 500, display: 'block', marginBottom: '5px', letterSpacing: '0.06em' }}>FULL NAME</label>
            <Input value={name} onChange={setName} placeholder="Jane Smith" prefix={<User size={14} />} />
          </div>

          <div>
            <label style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 500, display: 'block', marginBottom: '5px', letterSpacing: '0.06em' }}>EMAIL</label>
            <Input value={email} onChange={setEmail} placeholder="jane@example.com" type="email" prefix={<Mail size={14} />} />
          </div>

          <div>
            <label style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 500, display: 'block', marginBottom: '5px', letterSpacing: '0.06em' }}>PASSWORD</label>
            <Input
              value={password} onChange={setPassword} type={showPw ? 'text' : 'password'}
              placeholder="Create a strong password"
              prefix={<Lock size={14} />}
              suffix={
                <button type="button" onClick={() => setShowPw(!showPw)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
                  {showPw ? <EyeOff size={14} color="var(--text-muted)" /> : <Eye size={14} color="var(--text-muted)" />}
                </button>
              }
            />
            <PasswordStrength password={password} />
          </div>

          <div>
            <label style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 500, display: 'block', marginBottom: '5px', letterSpacing: '0.06em' }}>CONFIRM PASSWORD</label>
            <Input value={confirm} onChange={setConfirm} type="password" placeholder="Repeat password" prefix={<Lock size={14} />} />
          </div>

          {/* Terms */}
          <label style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={agreedTos}
              onChange={(e) => setAgreedTos(e.target.checked)}
              style={{ marginTop: '2px', accentColor: 'var(--accent)' }}
            />
            <span style={{ fontSize: '11px', color: 'var(--text-muted)', lineHeight: 1.5 }}>
              I agree to the{' '}
              <a href="#" style={{ color: 'var(--accent)' }}>Terms of Service</a> and{' '}
              <a href="#" style={{ color: 'var(--accent)' }}>Privacy Policy</a>
            </span>
          </label>

          {error && (
            <div style={{ padding: '10px 12px', background: 'var(--bear-dim)', border: '1px solid rgba(247,68,90,0.3)', borderRadius: '6px', fontSize: '12px', color: 'var(--bear)' }}>
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={mutation.isPending}
            style={{
              width: '100%', padding: '11px',
              background: mutation.isPending ? 'var(--accent-dim)' : 'var(--accent)',
              color: 'var(--bg-deep)', border: 'none', borderRadius: '8px',
              fontSize: '13px', fontWeight: 600, cursor: mutation.isPending ? 'not-allowed' : 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginTop: '4px',
            }}
          >
            {mutation.isPending && <Spinner size={14} color="var(--bg-deep)" />}
            {mutation.isPending ? 'Creating account…' : 'Create Account'}
          </button>
        </form>

        <p style={{ textAlign: 'center', fontSize: '12px', color: 'var(--text-muted)', margin: '20px 0 0' }}>
          Already have an account?{' '}
          <Link to="/login" style={{ color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 }}>Sign in</Link>
        </p>
      </div>
    </div>
  );
}
