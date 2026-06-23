// stocks.controller.ts
import { Controller, Get, Param, Query, UseGuards, Version } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { StocksService } from './stocks.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';

@ApiTags('stocks')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard)
@Controller({ path: 'stocks', version: '1' })
export class StocksController {
  constructor(private readonly svc: StocksService) {}

  @Get('search')
  @ApiOperation({ summary: 'Universal stock search' })
  search(@Query('q') q: string) { return this.svc.searchTickers(q); }

  @Get('sectors')
  @ApiOperation({ summary: 'Sector performance (today / 1W / 1M)' })
  sectors() { return this.svc.getSectorPerformance(); }

  @Get('macro')
  @ApiOperation({ summary: 'Macro data: CPI, Fed Funds, GDP, unemployment, 10Y' })
  macro() { return this.svc.getMacroData(); }

  @Get('fx/:from/:to')
  @ApiOperation({ summary: 'Currency exchange rate' })
  fx(@Param('from') from: string, @Param('to') to: string) {
    return this.svc.getExchangeRate(from.toUpperCase(), to.toUpperCase());
  }

  @Get(':ticker/quote')
  @ApiOperation({ summary: 'Real-time stock quote' })
  quote(@Param('ticker') ticker: string) { return this.svc.getQuote(ticker.toUpperCase()); }

  @Get(':ticker/fundamentals')
  @ApiOperation({ summary: 'Financial ratios: P/E, P/B, ROE, FCF, margins...' })
  fundamentals(@Param('ticker') ticker: string) { return this.svc.getFundamentals(ticker.toUpperCase()); }

  @Get(':ticker/technicals')
  @ApiOperation({ summary: 'Technical indicators: SMA, EMA, RSI, MACD, Bollinger...' })
  technicals(@Param('ticker') ticker: string) { return this.svc.getTechnicalIndicators(ticker.toUpperCase()); }

  @Get(':ticker/ohlcv')
  @ApiOperation({ summary: 'OHLCV candlestick data' })
  ohlcv(
    @Param('ticker') ticker: string,
    @Query('outputSize') outputSize: 'compact' | 'full' = 'compact',
  ) { return this.svc.getOhlcv(ticker.toUpperCase(), outputSize); }

  @Get(':ticker/earnings')
  @ApiOperation({ summary: 'Quarterly earnings history with beat/miss' })
  earnings(@Param('ticker') ticker: string) { return this.svc.getQuarterlyEarnings(ticker.toUpperCase()); }
}
