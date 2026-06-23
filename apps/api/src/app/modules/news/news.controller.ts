// news.controller.ts
import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { NewsService } from './news.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';

@ApiTags('news')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard)
@Controller({ path: 'news', version: '1' })
export class NewsController {
  constructor(private readonly svc: NewsService) {}

  @Get(':ticker')
  @ApiOperation({ summary: 'News feed with AI-compressed bullets' })
  feed(@Param('ticker') t: string, @Query('page') page = 1) {
    return this.svc.getNewsFeed(t.toUpperCase(), page);
  }

  @Get(':ticker/sentiment')
  @ApiOperation({ summary: 'Daily sentiment score history' })
  sentiment(@Param('ticker') t: string, @Query('days') days = 30) {
    return this.svc.getSentimentHistory(t.toUpperCase(), days);
  }

  @Get(':ticker/ratings')
  @ApiOperation({ summary: 'Analyst upgrade/downgrade/initiate log' })
  ratings(@Param('ticker') t: string) {
    return this.svc.getAnalystRatings(t.toUpperCase());
  }

  @Get(':ticker/reddit')
  @ApiOperation({ summary: 'Reddit WallStreetBets & investing mentions' })
  reddit(@Param('ticker') t: string) {
    return this.svc.getRedditMentions(t.toUpperCase());
  }

  @Get('calendar')
  @ApiOperation({ summary: 'Upcoming earnings calendar' })
  calendar(@Query('days') days = 30) {
    return this.svc.getEarningsCalendar(days);
  }
}
