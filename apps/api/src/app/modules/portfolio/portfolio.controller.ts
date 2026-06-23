// portfolio.controller.ts
import { Controller, Get, Post, Put, Delete, Body, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { PortfolioService } from './portfolio.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('portfolio')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard)
@Controller({ path: 'portfolio', version: '1' })
export class PortfolioController {
  constructor(private readonly svc: PortfolioService) {}

  @Get()
  @ApiOperation({ summary: 'List all portfolios for the current user' })
  list(@CurrentUser('id') userId: string) { return this.svc.listPortfolios(userId); }

  @Get(':id')
  @ApiOperation({ summary: 'Get portfolio with positions and transactions' })
  get(@Param('id') id: string, @CurrentUser('id') userId: string) {
    return this.svc.getPortfolio(id, userId);
  }

  @Get(':id/pnl')
  @ApiOperation({ summary: 'Live P&L with current prices, weights, day change' })
  pnl(@Param('id') id: string, @CurrentUser('id') userId: string) {
    return this.svc.calculatePnL(id, userId);
  }

  @Post()
  @ApiOperation({ summary: 'Create a new portfolio' })
  create(@Body() body: { name: string; currency?: string }, @CurrentUser('id') userId: string) {
    return this.svc.create(userId, body);
  }

  @Post(':id/positions')
  @ApiOperation({ summary: 'Add or increase a position (BUY transaction)' })
  addPosition(
    @Param('id') id: string,
    @Body() body: { ticker: string; shares: number; price: number; fees?: number },
    @CurrentUser('id') userId: string,
  ) { return this.svc.addPosition(id, userId, body); }

  @Delete(':id/positions/:ticker')
  @ApiOperation({ summary: 'Remove a position from portfolio' })
  removePosition(
    @Param('id') id: string,
    @Param('ticker') ticker: string,
    @CurrentUser('id') userId: string,
  ) { return this.svc.removePosition(id, userId, ticker); }

  @Post(':id/import')
  @ApiOperation({ summary: 'Import positions from CSV (ticker,shares,price,date)' })
  importCsv(
    @Param('id') id: string,
    @Body('csv') csv: string,
    @CurrentUser('id') userId: string,
  ) { return this.svc.importCsv(id, userId, csv); }
}
