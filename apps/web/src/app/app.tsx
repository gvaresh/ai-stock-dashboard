import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuthStore } from '../stores';
import MainLayout from '../components/layout/MainLayout';
import Login    from '../pages/Auth/Login';
import Register from '../pages/Auth/Register';
import Overview          from '../components/modules/Overview';
import StockAnalyzer     from '../components/modules/StockAnalyzer';
import BuySellSignals    from '../components/modules/BuySellSignals';
import MarketIntelligence from '../components/modules/MarketIntelligence';
import NewsSentiment     from '../components/modules/NewsSentiment';
import Portfolio         from '../components/modules/Portfolio';
import Screener          from '../components/modules/Screener';
import Alerts            from '../components/modules/Alerts';

const qc = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: (count, err: any) => {
        if (err?.response?.status === 401) return false;
        return count < 2;
      },
    },
  },
});

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuthStore();
  const location = useLocation();
  if (isLoading) return <AppLoader />;
  if (!isAuthenticated) return <Navigate to="/login" state={{ from: location }} replace />;
  return <>{children}</>;
}

function AppLoader() {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-deep)', flexDirection: 'column', gap: '16px' }}>
      <div style={{ width: 40, height: 40, border: '2px solid rgba(0,196,255,0.15)', borderTopColor: 'var(--accent)', borderRadius: '50%', animation: 'spin 0.75s linear infinite' }} />
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      <p style={{ color: 'var(--text-muted)', fontSize: '12px', fontFamily: 'var(--font-mono)' }}>Loading AI Stock Dashboard…</p>
    </div>
  );
}

function KeyboardShortcuts() {
  const navigate = useNavigate();
  const mods = ['/overview','/analyzer','/signals','/intelligence','/news','/portfolio','/screener','/alerts'];
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const i = parseInt(e.key) - 1;
      if (i >= 0 && i < mods.length) navigate(mods[i]);
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [navigate]);
  return null;
}

export default function App() {
  return (
    <QueryClientProvider client={qc}>
      <BrowserRouter>
        <KeyboardShortcuts />
        <Routes>
          <Route path="/login"    element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/" element={<RequireAuth><MainLayout /></RequireAuth>}>
            <Route index element={<Navigate to="/overview" replace />} />
            <Route path="overview"         element={<Overview />} />
            <Route path="analyzer/:ticker?" element={<StockAnalyzer />} />
            <Route path="signals"          element={<BuySellSignals />} />
            <Route path="intelligence"     element={<MarketIntelligence />} />
            <Route path="news"             element={<NewsSentiment />} />
            <Route path="portfolio"        element={<Portfolio />} />
            <Route path="screener"         element={<Screener />} />
            <Route path="alerts"           element={<Alerts />} />
          </Route>
          <Route path="*" element={<Navigate to="/overview" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
