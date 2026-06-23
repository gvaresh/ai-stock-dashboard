# AI Stock Dashboard

> Full-stack, AI-powered stock market intelligence platform built on an NX monorepo. 70+ features across 9 modules — real-time quotes, buy/sell signal engine, multi-provider AI scoring, portfolio tracker, custom screener, smart alerts, and live market intelligence.

---

## Architecture

```
ai-stock-dashboard/
├── apps/
│   ├── api/          ─ NestJS REST + WebSocket backend
│   └── web/          ─ React 18 + Vite frontend
├── libs/
│   ├── shared-types/ ─ TypeScript interfaces shared across apps
│   └── shared-utils/ ─ Formatters, validators, rate limiter
├── prisma/           ─ PostgreSQL schema + migrations
├── nginx/            ─ Reverse proxy config
└── docker-compose.yml
```

### Tech Stack

| Layer      | Technology |
|------------|-----------|
| Frontend   | React 18, Vite, Zustand, TanStack Query, Recharts, Tailwind CSS |
| Backend    | NestJS, Prisma, Socket.io, Passport JWT |
| AI Engine  | Anthropic Claude (primary), OpenAI GPT-4, Google Gemini, LLaMA (fallback) |
| Database   | PostgreSQL 16 + Redis 7 |
| Monorepo   | NX 18 |
| Infra      | Docker, Docker Compose, Nginx |

---

## Quick Start

### Prerequisites
- Node.js 20+
- Docker & Docker Compose
- PostgreSQL (or use Docker)

### 1. Clone & Install

```bash
git clone https://github.com/your-org/ai-stock-dashboard.git
cd ai-stock-dashboard
npm install
```

### 2. Configure Environment

```bash
cp .env.example .env
# Edit .env and fill in your API keys
```

Required API keys:

| Key | Source | Free Tier |
|-----|--------|-----------|
| `ANTHROPIC_API_KEY` | https://console.anthropic.com | Yes (credits) |
| `ALPHA_VANTAGE_API_KEY` | https://alphavantage.co | Yes (25 req/day) |
| `FINNHUB_API_KEY` | https://finnhub.io | Yes (60 req/min) |
| `NEWS_API_KEY` | https://newsapi.org | Yes (100 req/day) |
| `POLYGON_API_KEY` | https://polygon.io | Paid (basic ~$30/mo) |
| `OPENAI_API_KEY` | https://platform.openai.com | Optional (fallback AI) |

### 3. Database Setup

```bash
# Start PostgreSQL and Redis
docker compose up postgres redis -d

# Run migrations
npx prisma migrate dev --name init

# (Optional) Seed demo data
npx prisma db seed
```

### 4. Run Dev Servers

```bash
# Start both API and Web in parallel
npx nx run-many --target=serve --projects=api,web --parallel

# Or individually:
npx nx serve api   # http://localhost:3001
npx nx serve web   # http://localhost:5173
```

### 5. Production with Docker

```bash
docker compose up --build -d
```

The app will be available at `https://your-domain` (configure SSL certs in `nginx/`).

---

## Features

### 1. Market Overview
- Live S&P 500 / DOW / NASDAQ / VIX / Gold / BTC scrolling ticker bar
- AI-generated 5-bullet daily market brief (Claude Sonnet)
- Sector heatmap — Today / 1W / 1M performance grid
- Macro snapshot: CPI, Fed Funds, GDP, unemployment, 10Y yield
- Top gainers / losers with one-click drill-down

### 2. Stock Analyzer
- Universal ticker search across all US exchanges
- Real-time quote with bid/ask, 52W range, market cap
- 60-day candlestick/OHLCV price chart with volume
- Complete financial ratios: P/E, P/B, P/S, EV/EBITDA, ROE, margins, FCF
- Technical indicators: SMA50/200, EMA20, RSI, MACD, Bollinger Bands, ATR

### 3. AI Score Engine
- 15-factor composite score (0–100) with BUY / HOLD / SELL signal
- Confidence percentage and plain-English summary
- Multi-AI mode: compare Claude vs GPT-4 vs Gemini side-by-side
- 30-minute cache with manual refresh
- Factor breakdown: valuation, growth, momentum, risk, sentiment

### 4. Buy/Sell Signal Engine
- 20 independent trading signals across 7 categories:
  - **Trend**: Golden/Death Cross, SMA50/200, 52W High Breakout
  - **Momentum**: RSI O/S, MACD Crossover, EMA20
  - **Value**: P/E vs Sector, FCF Yield, Earnings Streak
  - **Volume**: Volume Surge, Dark Pool Prints
  - **Sentiment**: Insider Net Buying, Institutional Accumulation, Unusual Options, News Score
  - **Volatility**: Bollinger Squeeze, ATR Regime
  - **Macro**: Fed/CPI Regime Fit
- Consensus score with bull/bear ratio bar
- Per-signal strength bars and live data footnotes
- Filter by category, search by name

### 5. Market Intelligence
- SEC Form 4 insider transaction tracker (SEC EDGAR RSS)
- 13F institutional holders with QoQ share change
- Block trade detector — prints >$500K with dark pool flag
- Short interest: float %, days-to-cover, squeeze probability
- Unusual options activity: call/put sweeps with premium totals

### 6. News & Sentiment
- 7-day news feed from NewsAPI + Finnhub (20 articles, deduped)
- 30-day daily sentiment score chart (AI-scored 0–100)
- Analyst upgrades/downgrades/initiations log
- Reddit mention tracker (r/wallstreetbets, r/investing, r/stocks)
- Earnings calendar — next 30 days with EPS estimates

### 7. Portfolio Tracker
- Multi-portfolio support with named accounts
- BUY transaction logging with average cost basis calculation
- Live P&L with current prices, unrealized gain/loss, day change
- Position weights as percentage of total value
- CSV import (ticker, shares, price, date)

### 8. Stock Screener
- 40+ filters: valuation, growth, profitability, technicals, size, debt, dividends, short interest
- Preset screens: Value Plays, Growth Stocks, Golden Cross, Oversold RSI, Dividend Income
- Results table with sortable columns
- Save and reload custom screens

### 9. Smart Alerts
- Multi-condition alerts: price, % change, RSI, volume, AI score
- 5 delivery channels: email (SMTP), WebSocket push, SMS (Twilio)
- Cron-based evaluation every minute during market hours
- Alert templates for common setups
- Toggle active/inactive, delete, triggered history

---

## Security

- JWT access tokens (15-min expiry) + refresh tokens (7-day, HTTP-only cookie)
- Bcrypt password hashing (rounds=12)
- Helmet.js security headers
- CORS configured with whitelist
- Rate limiting: 60 req/min global, 5 req/min on auth endpoints (Nginx + NestJS)
- Input validation with class-validator DTOs on every endpoint
- SQL injection prevention via Prisma ORM (parameterized queries)
- XSS protection via CSP headers
- Non-root Docker user (nestjs:nodejs)
- `dumb-init` for proper signal handling in containers
- SSL/TLS 1.2+ enforced at Nginx layer

---

## API Documentation

Swagger UI is available at `http://localhost:3001/docs` in development.

### Key Endpoints

```
POST /api/v1/auth/register    Create account
POST /api/v1/auth/login       Get access + refresh tokens
POST /api/v1/auth/refresh     Rotate access token
POST /api/v1/auth/logout      Invalidate refresh token

GET  /api/v1/stocks/:ticker/quote          Real-time quote
GET  /api/v1/stocks/:ticker/fundamentals   Financial ratios
GET  /api/v1/stocks/:ticker/technicals     Technical indicators
GET  /api/v1/stocks/:ticker/ohlcv          Candlestick data

POST /api/v1/ai/score          AI composite score
POST /api/v1/ai/market-summary Daily market brief
POST /api/v1/ai/compare        Compare AI providers

POST /api/v1/screener          Run screener with filters

GET  /api/v1/portfolio         List portfolios
POST /api/v1/portfolio/:id/positions  Add position
GET  /api/v1/portfolio/:id/pnl        Live P&L

GET  /api/v1/alerts            List alerts
POST /api/v1/alerts            Create alert
```

---

## WebSocket Events

Connect to `ws://localhost:3001` (Socket.io). Authenticate with `{ token: <accessToken> }`.

| Event (client → server) | Description |
|-------------------------|-------------|
| `subscribe:quote`        | Subscribe to live price updates for a ticker |
| `unsubscribe:quote`      | Unsubscribe |
| `subscribe:alerts`       | Subscribe to alert trigger notifications |

| Event (server → client) | Description |
|-------------------------|-------------|
| `quote:update`          | Real-time price update |
| `alert:triggered`       | Alert condition met |
| `market:status`         | Market open/closed state change |

---

## Environment Variables

See `.env.example` for the full list. Key groups:

- `JWT_SECRET`, `JWT_REFRESH_SECRET` — generate with `openssl rand -hex 64`
- `DATABASE_URL` — PostgreSQL connection string
- `REDIS_URL` — Redis connection string
- `ANTHROPIC_API_KEY` — Required for AI scoring
- `ALPHA_VANTAGE_API_KEY` — Required for stock data
- `FINNHUB_API_KEY` — Required for news and earnings
- `POLYGON_API_KEY` — Required for block trades and options
- `NEWS_API_KEY` — Required for news feed
- `SMTP_*` — Optional for email alert delivery

---

## License

MIT
