import React, { Suspense, useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { useUIStore } from '../../stores';
import MarketBar from './MarketBar';
import Sidebar from './Sidebar';

function ModuleLoader() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', padding: '20px' }}>
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="skeleton" style={{ height: '120px', borderRadius: 'var(--radius-lg)' }} />
      ))}
    </div>
  );
}

function useKeyboardNav() {
  const { setSearchOpen } = useUIStore();
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === '/' || (e.key === 's' && (e.ctrlKey || e.metaKey))) {
        e.preventDefault();
        setSearchOpen(true);
      }
      if (e.key === 'Escape') setSearchOpen(false);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [setSearchOpen]);
}

export default function MainLayout() {
  const { sidebarCollapsed, activeModule, setModule } = useUIStore();
  useKeyboardNav();

  const SIDEBAR_W = sidebarCollapsed ? 56 : 220;

  return (
    <div style={{
      display: 'flex', flexDirection: 'column',
      height: '100vh', background: 'var(--bg-deep)', overflow: 'hidden',
    }}>
      <MarketBar />

      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        <Sidebar
          width={SIDEBAR_W}
          collapsed={sidebarCollapsed}
          activeModule={activeModule}
          onModuleChange={setModule}
        />

        <main style={{ flex: 1, overflow: 'hidden auto', background: 'var(--bg-primary)', minWidth: 0 }}>
          <Suspense fallback={<ModuleLoader />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
