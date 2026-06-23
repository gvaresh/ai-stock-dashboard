// screener.controller.ts
import { Controller, Get, Post, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { ScreenerService } from './screener.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('screener')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard)
@Controller({ path: 'screener', version: '1' })
export class ScreenerController {
  constructor(private readonly svc: ScreenerService) {}

  @Post()
  @ApiOperation({ summary: 'Run screener with up to 40 filters' })
  run(@Body() body: { filters: any; page?: number; limit?: number }) {
    return this.svc.runScreener(body.filters, body.page, body.limit);
  }

  @Get('saved')
  saved(@CurrentUser('id') uid: string) { return this.svc.getSavedScreeners(uid); }

  @Post('saved')
  save(@Body() b: { name: string; filters: any }, @CurrentUser('id') uid: string) {
    return this.svc.saveScreener(uid, b.name, b.filters);
  }
}
