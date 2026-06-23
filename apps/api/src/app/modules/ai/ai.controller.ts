import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  Version,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags, ApiQuery } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AiService, AiProvider } from './ai.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('ai')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard)
@Controller({ path: 'ai', version: '1' })
export class AiController {
  constructor(private readonly ai: AiService) {}

  @Get('providers')
  @ApiOperation({ summary: 'Get available AI provider status' })
  async getProviders() {
    return this.ai.getProviderStatus();
  }

  @Post('score/:ticker')
  @Throttle({ ai: {} })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Generate AI buy/sell score (0–100) with 15-factor breakdown' })
  @ApiQuery({ name: 'provider', required: false, enum: ['anthropic', 'gemini', 'openai', 'llama'] })
  @ApiQuery({ name: 'multi', required: false, type: Boolean })
  async scoreStock(
    @Param('ticker') ticker: string,
    @Body() stockData: Record<string, unknown>,
    @Query('provider') provider?: AiProvider,
    @Query('multi') useMultiProvider?: boolean,
    @Query('combine') combine?: string,
  ) {
    const combineProviders = combine?.split(',') as AiProvider[] | undefined;
    return this.ai.generateStockScore(ticker.toUpperCase(), stockData, {
      provider,
      useMultiProvider,
      combineProviders,
    });
  }

  @Get('market-summary')
  @Throttle({ ai: {} })
  @ApiOperation({ summary: 'AI-generated 5-bullet daily market brief' })
  async marketSummary(
    @Query('provider') provider?: AiProvider,
    @Body() macroData?: Record<string, unknown>,
  ) {
    return this.ai.generateMarketSummary(macroData ?? {}, { provider });
  }

  @Post('price-target/:ticker')
  @Throttle({ ai: {} })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Bull/base/bear price targets with 30/90/365-day horizons' })
  async priceTarget(
    @Param('ticker') ticker: string,
    @Body() financialData: Record<string, unknown>,
    @Query('provider') provider?: AiProvider,
  ) {
    return this.ai.generatePriceTarget(ticker.toUpperCase(), financialData, { provider });
  }

  @Post('risk-score/:ticker')
  @Throttle({ ai: {} })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Multi-factor risk score with RED/YELLOW/GREEN rating' })
  async riskScore(
    @Param('ticker') ticker: string,
    @Body() riskData: Record<string, unknown>,
    @Query('provider') provider?: AiProvider,
  ) {
    return this.ai.generateRiskScore(ticker.toUpperCase(), riskData, { provider });
  }

  @Post('news-bullets/:ticker')
  @Throttle({ ai: {} })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Compress news articles to 3 AI bullets each' })
  async newsBullets(
    @Param('ticker') ticker: string,
    @Body() articles: Array<{ title: string; description: string; source: string }>,
    @Query('provider') provider?: AiProvider,
  ) {
    return this.ai.compressNewsBullets(articles, ticker.toUpperCase(), { provider });
  }

  @Post('earnings/:ticker')
  @Throttle({ ai: {} })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Digest earnings call transcript to positives, concerns, guidance' })
  async earningsDigest(
    @Param('ticker') ticker: string,
    @Body('transcript') transcript: string,
    @Query('provider') provider?: AiProvider,
  ) {
    return this.ai.analyzeEarningsCall(transcript, ticker.toUpperCase(), { provider });
  }

  @Post('macro-impact')
  @Throttle({ ai: {} })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Instantly score macro event impact on portfolio stocks' })
  async macroImpact(
    @Body('event') event: string,
    @Body('data') data: Record<string, unknown>,
    @Body('tickers') tickers: string[],
    @Query('provider') provider?: AiProvider,
  ) {
    return this.ai.analyzeMacroImpact(event, data, tickers, { provider });
  }

  @Post('compare')
  @Throttle({ ai: {} })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Run query across multiple AI providers and synthesize' })
  async compareProviders(
    @Body('messages') messages: Array<{ role: 'user' | 'assistant'; content: string }>,
    @Body('providers') providers: AiProvider[],
    @Body('systemPrompt') systemPrompt?: string,
  ) {
    return this.ai.compareProviders(messages, { combineProviders: providers, systemPrompt });
  }
}
