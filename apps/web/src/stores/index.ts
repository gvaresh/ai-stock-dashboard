import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { tokenStore } from '../api/client';

// ─── Auth Store ───────────────────────────────────────────────────────────────
interface User {
  id: string;
  email: string;
  name?: string;
  role: string;
}

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  setUser: (user: User, token?: string) => void;
  setToken: (token: string) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: false,
  isLoading: false,
  setUser: (user, token) => {
    if (token) tokenStore.set(token);
    set({ user, isAuthenticated: true });
  },
  setToken: (token) => { tokenStore.set(token); },
  logout: () => {
    tokenStore.clear();
    set({ user: null, isAuthenticated: false });
  },
}));

// ─── UI Store ─────────────────────────────────────────────────────────────────
type Module =
  | 'overview'
  | 'analyzer'
  | 'signals'
  | 'intelligence'
  | 'news'
  | 'portfolio'
  | 'screener'
  | 'alerts';

type Theme = 'dark' | 'light';
type Currency = 'USD' | 'EUR' | 'GBP' | 'INR' | 'JPY';
type AiProvider = 'anthropic' | 'gemini' | 'openai' | 'llama';

interface UIState {
  activeModule: Module;
  selectedTicker: string | null;
  theme: Theme;
  currency: Currency;
  aiProvider: AiProvider;
  sidebarCollapsed: boolean;
  isSearchOpen: boolean;
  setModule: (m: Module) => void;
  setTicker: (t: string | null) => void;
  setTheme: (t: Theme) => void;
  setCurrency: (c: Currency) => void;
  setAiProvider: (p: AiProvider) => void;
  toggleSidebar: () => void;
  setSearchOpen: (open: boolean) => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      activeModule: 'overview',
      selectedTicker: null,
      theme: 'dark',
      currency: 'USD',
      aiProvider: 'anthropic',
      sidebarCollapsed: false,
      isSearchOpen: false,
      setModule: (activeModule) => set({ activeModule }),
      setTicker: (selectedTicker) => set({ selectedTicker }),
      setTheme: (theme) => set({ theme }),
      setCurrency: (currency) => set({ currency }),
      setAiProvider: (aiProvider) => set({ aiProvider }),
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setSearchOpen: (isSearchOpen) => set({ isSearchOpen }),
    }),
    {
      name: 'ui-preferences',
      storage: createJSONStorage(() => sessionStorage),
      partialize: (s) => ({
        theme: s.theme,
        currency: s.currency,
        aiProvider: s.aiProvider,
        sidebarCollapsed: s.sidebarCollapsed,
      }),
    },
  ),
);

// ─── Watchlist Store (local cache) ────────────────────────────────────────────
interface WatchlistStore {
  watchlists: Array<{ id: string; name: string; colorTag?: string; tickers: string[] }>;
  activeWatchlistId: string | null;
  setWatchlists: (wl: any[]) => void;
  setActiveWatchlist: (id: string) => void;
  addTicker: (watchlistId: string, ticker: string) => void;
  removeTicker: (watchlistId: string, ticker: string) => void;
}

export const useWatchlistStore = create<WatchlistStore>((set) => ({
  watchlists: [],
  activeWatchlistId: null,
  setWatchlists: (watchlists) => set({ watchlists }),
  setActiveWatchlist: (activeWatchlistId) => set({ activeWatchlistId }),
  addTicker: (watchlistId, ticker) =>
    set((s) => ({
      watchlists: s.watchlists.map((wl) =>
        wl.id === watchlistId
          ? { ...wl, tickers: [...new Set([...wl.tickers, ticker.toUpperCase()])] }
          : wl,
      ),
    })),
  removeTicker: (watchlistId, ticker) =>
    set((s) => ({
      watchlists: s.watchlists.map((wl) =>
        wl.id === watchlistId
          ? { ...wl, tickers: wl.tickers.filter((t) => t !== ticker) }
          : wl,
      ),
    })),
}));

// ─── Portfolio Store ──────────────────────────────────────────────────────────
interface PortfolioStore {
  portfolios: any[];
  activePortfolioId: string | null;
  setPortfolios: (p: any[]) => void;
  setActivePortfolio: (id: string) => void;
}

export const usePortfolioStore = create<PortfolioStore>((set) => ({
  portfolios: [],
  activePortfolioId: null,
  setPortfolios: (portfolios) => set({ portfolios }),
  setActivePortfolio: (activePortfolioId) => set({ activePortfolioId }),
}));

// ─── Market Store (live data cache) ──────────────────────────────────────────
interface QuoteTick {
  price: number;
  change: number;
  changePercent: number;
  timestamp: number;
}

interface MarketStore {
  quotes: Record<string, QuoteTick>;
  marketIndices: Record<string, QuoteTick>;
  marketOpen: boolean;
  updateQuote: (ticker: string, quote: QuoteTick) => void;
  updateIndices: (indices: Record<string, QuoteTick>) => void;
  setMarketOpen: (open: boolean) => void;
}

export const useMarketStore = create<MarketStore>((set) => ({
  quotes: {},
  marketIndices: {},
  marketOpen: false,
  updateQuote: (ticker, quote) =>
    set((s) => ({ quotes: { ...s.quotes, [ticker]: quote } })),
  updateIndices: (indices) => set({ marketIndices: indices }),
  setMarketOpen: (marketOpen) => set({ marketOpen }),
}));
