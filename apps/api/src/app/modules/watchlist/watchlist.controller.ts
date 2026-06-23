// watchlist.controller.ts
import { Controller, Get, Post, Put, Delete, Body, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { WatchlistService } from './watchlist.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('watchlist')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard)
@Controller({ path: 'watchlist', version: '1' })
export class WatchlistController {
  constructor(private readonly svc: WatchlistService) {}

  @Get()    list(@CurrentUser('id') u: string) { return this.svc.list(u); }
  @Post()   create(@Body() b: any, @CurrentUser('id') u: string) { return this.svc.create(u, b); }
  @Post(':id/items') addTicker(@Param('id') id: string, @Body() b: { ticker: string; notes?: string }, @CurrentUser('id') u: string) { return this.svc.addTicker(id, u, b.ticker, b.notes); }
  @Delete(':id/items/:ticker') remove(@Param('id') id: string, @Param('ticker') t: string, @CurrentUser('id') u: string) { return this.svc.removeTicker(id, u, t); }
  @Put(':id/reorder') reorder(@Param('id') id: string, @Body() b: { order: string[] }, @CurrentUser('id') u: string) { return this.svc.reorder(id, u, b.order); }
}
