import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Search, TrendingUp, Eye, Newspaper,
  Briefcase, Filter, Bell, ChevronLeft, ChevronRight,
  LogOut, Settings, Bot,
} from 'lucide-react';
import { useUIStore, useAuthStore } from '../../stores';
import { authApi } from '../../api';

const NAV_ITEMS = [
  { id: 'overview',      label: 'Overview',         icon: LayoutDashboard,  path: '/overview',      shortcut: '1' },
  { id: 'analyzer',      label: 'Stock Analyzer',   icon: Search,           path: '/analyzer',      shortcut: '2' },
  { id: 'signals',       label: 'Buy/Sell Signals', icon: TrendingUp,       path: '/signals',       shortcut: '3' },
  { id: 'intelligence',  label: 'Market Intel',     icon: Eye,              path: '/intelligence',  shortcut: '4' },
  { id: 'news',          label: 'News & Sentiment', icon: Newspaper,        path: '/news',          shortcut: '5' },
  { id: 'portfolio',     label: 'Portfolio',        icon: Briefcase,        path: '/portfolio',     shortcut: '6' },
  { id: 'screener',      label: 'Screener',         icon: Filter,           path: '/screener',      shortcut: '7' },
  { id: 'alerts',        label: 'Alerts',           icon: Bell,             path: '/alerts',        shortcut: '8' },
];

interface SidebarProps {
  width: number;
  collapsed: boolean;
  activeModule: string;
  onModuleChange: (m: any) => void;
}

export default function Sidebar({ width, collapsed, activeModule, onModuleChange }: SidebarProps) {
  const navigate = useNavigate();
  const toggleSidebar = useUIStore((s) => s.toggleSidebar);
  const { user, logout } = useAuthStore();

  const handleNav = (item: typeof NAV_ITEMS[0]) => {
    onModuleChange(item.id as any);
    navigate(item.path);
  };

  const handleLogout = async () => {
    try { await fetch('/api/v1/auth/logout', { method: 'POST', credentials: 'include' }); }
    catch {}
    logout();
    navigate('/login');
  };

  return (
    <nav style={{
      width,
      flexShrink: 0,
      background: 'var(--bg-surface)',
      borderRight: '1px solid var(--border)',
      display: 'flex',
      flexDirection: 'column',
      transition: 'width 0.2s cubic-bezier(0.4,0,0.2,1)',
      overflow: 'hidden',
      height: '100%',
    }}>
      {/* Logo + Collapse */}
      <div style={{
        height: '52px',
        display: 'flex',
        alignItems: 'center',
        padding: collapsed ? '0 16px' : '0 16px',
        borderBottom: '1px solid var(--border)',
        justifyContent: 'space-between',
        flexShrink: 0,
      }}>
        {!collapsed && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Bot size={18} color="var(--accent)" />
            <span style={{ fontWeight: 700, fontSize: '13px', color: 'var(--text-primary)', letterSpacing: '0.02em' }}>
              AI STOCKS
            </span>
          </div>
        )}
        <button
          onClick={toggleSidebar}
          style={{
            background: 'transparent',
            border: '1px solid var(--border)',
            borderRadius: '6px',
            padding: '4px',
            cursor: 'pointer',
            color: 'var(--text-muted)',
            display: 'flex',
            alignItems: 'center',
            marginLeft: collapsed ? 'auto' : '0',
          }}
        >
          {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </button>
      </div>

      {/* Nav Items */}
      <div style={{ flex: 1, padding: '8px', overflowY: 'auto', overflowX: 'hidden' }}>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeModule === item.id;
          return (
            <button
              key={item.id}
              onClick={() => handleNav(item)}
              title={collapsed ? item.label : undefined}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '8px 10px',
                borderRadius: '8px',
                background: active ? 'var(--accent-dim)' : 'transparent',
                border: active ? '1px solid var(--border-active)' : '1px solid transparent',
                color: active ? 'var(--accent)' : 'var(--text-secondary)',
                fontSize: '13px',
                fontWeight: 500,
                cursor: 'pointer',
                textAlign: 'left',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                marginBottom: '2px',
                transition: 'all 0.12s ease',
                justifyContent: collapsed ? 'center' : 'flex-start',
              }}
              onMouseEnter={(e) => {
                if (!active) {
                  e.currentTarget.style.background = 'var(--bg-card)';
                  e.currentTarget.style.color = 'var(--text-primary)';
                }
              }}
              onMouseLeave={(e) => {
                if (!active) {
                  e.currentTarget.style.background = 'transparent';
                  e.currentTarget.style.color = 'var(--text-secondary)';
                }
              }}
            >
              <Icon size={16} style={{ flexShrink: 0 }} />
              {!collapsed && (
                <>
                  <span style={{ flex: 1 }}>{item.label}</span>
                  <span style={{
                    fontSize: '10px',
                    color: 'var(--text-muted)',
                    background: 'rgba(255,255,255,0.04)',
                    padding: '1px 5px',
                    borderRadius: '3px',
                    fontFamily: 'var(--font-mono)',
                  }}>
                    {item.shortcut}
                  </span>
                </>
              )}
            </button>
          );
        })}
      </div>

      {/* User Footer */}
      <div style={{
        borderTop: '1px solid var(--border)',
        padding: '8px',
      }}>
        {!collapsed && user && (
          <div style={{
            padding: '6px 10px',
            marginBottom: '4px',
            display: 'flex',
            flexDirection: 'column',
          }}>
            <span style={{ fontSize: '12px', color: 'var(--text-primary)', fontWeight: 500 }}>
              {user.name || user.email.split('@')[0]}
            </span>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '1px' }}>
              {user.email}
            </span>
          </div>
        )}
        <button
          onClick={handleLogout}
          title={collapsed ? 'Log out' : undefined}
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '8px 10px',
            borderRadius: '8px',
            background: 'transparent',
            border: '1px solid transparent',
            color: 'var(--text-muted)',
            fontSize: '13px',
            cursor: 'pointer',
            justifyContent: collapsed ? 'center' : 'flex-start',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'var(--bear-dim)';
            e.currentTarget.style.color = 'var(--bear)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'transparent';
            e.currentTarget.style.color = 'var(--text-muted)';
          }}
        >
          <LogOut size={15} />
          {!collapsed && <span>Log out</span>}
        </button>
      </div>
    </nav>
  );
}
