// market-intelligence.controller.ts
import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { MarketIntelligenceService } from './market-intelligence.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';

@ApiTags('market-intelligence')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard)
@Controller({ path: 'market-intelligence', version: '1' })
export class MarketIntelligenceController {
  constructor(private readonly svc: MarketIntelligenceService) {}

  @Get(':ticker/insiders')
  @ApiOperation({ summary: 'SEC Form 4 insider trading transactions' })
  insiders(@Param('ticker') t: string, @Query('days') days = 90) {
    return this.svc.getInsiderTransactions(t.toUpperCase(), days);
  }

  @Get(':ticker/institutions')
  @ApiOperation({ summary: '13F institutional holders with QoQ changes' })
  institutions(@Param('ticker') t: string) {
    return this.svc.getInstitutionalHolders(t.toUpperCase());
  }

  @Get(':ticker/blocks')
  @ApiOperation({ summary: 'Large block trades (>$500k default)' })
  blocks(@Param('ticker') t: string, @Query('minValue') minValue = 500000) {
    return this.svc.getBlockTrades(t.toUpperCase(), minValue);
  }

  @Get(':ticker/short')
  @ApiOperation({ summary: 'Short interest, days-to-cover, squeeze probability' })
  short(@Param('ticker') t: string) {
    return this.svc.getShortInterest(t.toUpperCase());
  }

  @Get(':ticker/darkpool')
  @ApiOperation({ summary: 'Off-exchange (dark pool) volume percentage' })
  darkpool(@Param('ticker') t: string) {
    return this.svc.getDarkPoolVolume(t.toUpperCase());
  }

  @Get(':ticker/options/unusual')
  @ApiOperation({ summary: 'Unusual options activity — volume > 50% of OI' })
  unusualOptions(@Param('ticker') t: string) {
    return this.svc.getUnusualOptions(t.toUpperCase());
  }

  @Get('insiders/rss')
  @ApiOperation({ summary: 'Live SEC Form 4 RSS feed — latest filings across all tickers' })
  insidersRss() {
    return this.svc.getForm4RssFeed();
  }
}
