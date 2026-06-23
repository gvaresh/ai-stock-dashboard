import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { authApi } from '../../api';
import { useAuthStore } from '../../stores';
import { Button, Input, Spinner } from '../../components/ui';
import { Bot, Eye, EyeOff, Lock, Mail } from 'lucide-react';

export default function Login() {
  const navigate   = useNavigate();
  const setUser    = useAuthStore((s) => s.setUser);
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw]     = useState(false);
  const [error, setError]       = useState('');

  const mutation = useMutation({
    mutationFn: () => authApi.login(email, password),
    onSuccess: (data) => {
      setUser(data.user, data.accessToken);
      navigate('/overview');
    },
    onError: (err: any) => {
      setError(err?.response?.data?.message ?? 'Invalid credentials');
    },
  });

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    setError('');
    if (!email || !password) { setError('Email and password are required'); return; }
    mutation.mutate();
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'var(--bg-deep)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '20px',
      position: 'relative',
      overflow: 'hidden',
    }}>
      {/* Background grid */}
      <div style={{
        position: 'absolute', inset: 0,
        backgroundImage: 'linear-gradient(rgba(0,196,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(0,196,255,0.03) 1px, transparent 1px)',
        backgroundSize: '48px 48px',
        pointerEvents: 'none',
      }} />

      {/* Glow orb */}
      <div style={{
        position: 'absolute', width: 400, height: 400,
        background: 'radial-gradient(circle, rgba(0,196,255,0.08) 0%, transparent 70%)',
        top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
        pointerEvents: 'none',
      }} />

      <div style={{
        position: 'relative', zIndex: 1,
        width: '100%', maxWidth: '380px',
        background: 'var(--bg-surface)',
        border: '1px solid var(--border)',
        borderRadius: '16px',
        padding: '36px 32px',
        boxShadow: '0 24px 64px rgba(0,0,0,0.5)',
      }}>
        {/* Logo */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: '32px', gap: '10px' }}>
          <div style={{
            width: 48, height: 48, borderRadius: '12px',
            background: 'var(--accent-dim)', border: '1px solid rgba(0,196,255,0.3)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Bot size={24} color="var(--accent)" />
          </div>
          <div style={{ textAlign: 'center' }}>
            <h1 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
              AI Stock Dashboard
            </h1>
            <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '4px 0 0' }}>
              Sign in to your account
            </p>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 500, display: 'block', marginBottom: '6px', letterSpacing: '0.06em' }}>
              EMAIL ADDRESS
            </label>
            <Input
              value={email}
              onChange={setEmail}
              placeholder="trader@example.com"
              type="email"
              prefix={<Mail size={14} />}
            />
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
              <label style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 500, letterSpacing: '0.06em' }}>
                PASSWORD
              </label>
              <Link to="/forgot-password" style={{ fontSize: '11px', color: 'var(--accent)', textDecoration: 'none' }}>
                Forgot?
              </Link>
            </div>
            <Input
              value={password}
              onChange={setPassword}
              placeholder="••••••••"
              type={showPw ? 'text' : 'password'}
              prefix={<Lock size={14} />}
              suffix={
                <button type="button" onClick={() => setShowPw(!showPw)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
                  {showPw ? <EyeOff size={14} color="var(--text-muted)" /> : <Eye size={14} color="var(--text-muted)" />}
                </button>
              }
            />
          </div>

          {error && (
            <div style={{
              padding: '10px 12px',
              background: 'var(--bear-dim)',
              border: '1px solid rgba(247,68,90,0.3)',
              borderRadius: '6px',
              fontSize: '12px',
              color: 'var(--bear)',
            }}>
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={mutation.isPending}
            style={{
              width: '100%', padding: '11px',
              background: mutation.isPending ? 'var(--accent-dim)' : 'var(--accent)',
              color: 'var(--bg-deep)',
              border: 'none', borderRadius: '8px',
              fontSize: '13px', fontWeight: 600, cursor: mutation.isPending ? 'not-allowed' : 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
              marginTop: '4px',
            }}
          >
            {mutation.isPending && <Spinner size={14} color="var(--bg-deep)" />}
            {mutation.isPending ? 'Signing in…' : 'Sign In'}
          </button>
        </form>

        {/* Divider */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', margin: '20px 0' }}>
          <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
          <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>OR</span>
          <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
        </div>

        {/* Register link */}
        <p style={{ textAlign: 'center', fontSize: '12px', color: 'var(--text-muted)', margin: 0 }}>
          Don't have an account?{' '}
          <Link to="/register" style={{ color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 }}>
            Create one
          </Link>
        </p>
      </div>
    </div>
  );
}
