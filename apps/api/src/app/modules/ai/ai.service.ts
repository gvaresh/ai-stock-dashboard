import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Anthropic from '@anthropic-ai/sdk';
import { GoogleGenerativeAI } from '@google/generative-ai';
import OpenAI from 'openai';
import { PrismaService } from '../../prisma/prisma.service';

export type AiProvider = 'anthropic' | 'gemini' | 'openai' | 'llama';

export interface AiMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AiCompletionOptions {
  provider?: AiProvider;
  model?: string;
  maxTokens?: number;
  temperature?: number;
  systemPrompt?: string;
  useMultiProvider?: boolean;      // run on multiple providers, compare
  combineProviders?: AiProvider[]; // chain providers (output of A → input of B)
}

export interface AiCompletionResult {
  content: string;
  provider: AiProvider;
  model: string;
  usage?: { inputTokens: number; outputTokens: number };
  multiResults?: Array<{ provider: AiProvider; content: string }>;
}

// ─── Scoring & Analysis Types ────────────────────────────────────────────────

export interface AiStockScore {
  ticker: string;
  score: number;          // 0–100
  signal: 'BUY' | 'HOLD' | 'SELL';
  confidence: number;     // 0–100 %
  factors: Array<{ name: string; weight: number; score: number; comment: string }>;
  summary: string;
  generatedAt: string;
  provider: AiProvider;
}

export interface AiPriceTarget {
  ticker: string;
  current: number;
  targets: {
    bull: { price: number; probability: number };
    base: { price: number; probability: number };
    bear: { price: number; probability: number };
  };
  timeframes: { days30: number; days90: number; days365: number };
  rationale: string;
  provider: AiProvider;
}

export interface AiRiskScore {
  ticker: string;
  overall: number;         // 0–100 (higher = riskier)
  level: 'LOW' | 'MEDIUM' | 'HIGH' | 'VERY_HIGH';
  components: {
    volatility: number;
    debtStress: number;
    sectorHeadwinds: number;
    regulatoryExposure: number;
    insiderSellingTrend: number;
  };
  summary: string;
  provider: AiProvider;
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private anthropicClient!: Anthropic;
  private geminiClient!: GoogleGenerativeAI;
  private openaiClient!: OpenAI;
  private llamaClient!: OpenAI; // LLaMA via OpenAI-compatible API

  constructor(
    private config: ConfigService,
    private prisma: PrismaService,
  ) {
    this.initClients();
  }

  private initClients() {
    const ai = this.config.get('ai');

    if (ai.providers.anthropic.apiKey) {
      this.anthropicClient = new Anthropic({ apiKey: ai.providers.anthropic.apiKey });
    }
    if (ai.providers.gemini.apiKey) {
      this.geminiClient = new GoogleGenerativeAI(ai.providers.gemini.apiKey);
    }
    if (ai.providers.openai.apiKey) {
      this.openaiClient = new OpenAI({
        apiKey: ai.providers.openai.apiKey,
        baseURL: ai.providers.openai.baseUrl,
      });
    }
    if (ai.providers.llama.apiKey) {
      this.llamaClient = new OpenAI({
        apiKey: ai.providers.llama.apiKey,
        baseURL: ai.providers.llama.baseUrl,
      });
    }
  }

  // ─── Core Completion Engine ──────────────────────────────────────────────

  async complete(
    messages: AiMessage[],
    options: AiCompletionOptions = {},
  ): Promise<AiCompletionResult> {
    const provider = (options.provider ?? this.config.get<string>('ai.defaultProvider') ?? 'anthropic') as AiProvider;

    if (options.useMultiProvider && options.combineProviders) {
      return this.combinedProviderCompletion(messages, options);
    }

    try {
      switch (provider) {
        case 'anthropic': return this.anthropicComplete(messages, options);
        case 'gemini':    return this.geminiComplete(messages, options);
        case 'openai':    return this.openaiComplete(messages, options);
        case 'llama':     return this.llamaComplete(messages, options);
        default:
          throw new BadRequestException(`Unknown AI provider: ${provider}`);
      }
    } catch (error: unknown) {
      this.logger.error(`AI completion failed [${provider}]: ${(error as Error).message}`);
      // Fallback chain: try next available provider
      return this.fallbackCompletion(messages, options, provider);
    }
  }

  private async anthropicComplete(
    messages: AiMessage[],
    options: AiCompletionOptions,
  ): Promise<AiCompletionResult> {
    if (!this.anthropicClient) throw new Error('Anthropic client not initialized');
    const cfg = this.config.get('ai.providers.anthropic');

    const response = await this.anthropicClient.messages.create({
      model: options.model ?? cfg.model,
      max_tokens: options.maxTokens ?? 1024,
      system: options.systemPrompt,
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
    });

    const textBlock = response.content.find((b) => b.type === 'text');
    return {
      content: textBlock?.type === 'text' ? textBlock.text : '',
      provider: 'anthropic',
      model: response.model,
      usage: {
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
      },
    };
  }

  private async geminiComplete(
    messages: AiMessage[],
    options: AiCompletionOptions,
  ): Promise<AiCompletionResult> {
    if (!this.geminiClient) throw new Error('Gemini client not initialized');
    const cfg = this.config.get('ai.providers.gemini');

    const model = this.geminiClient.getGenerativeModel({
      model: options.model ?? cfg.model,
      systemInstruction: options.systemPrompt,
    } as any);

    const chat = model.startChat({
      history: messages.slice(0, -1).map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      })),
    });

    const lastMessage = messages[messages.length - 1];
    const result = await chat.sendMessage(lastMessage.content);
    const text = result.response.text();

    return { content: text, provider: 'gemini', model: cfg.model };
  }

  private async openaiComplete(
    messages: AiMessage[],
    options: AiCompletionOptions,
  ): Promise<AiCompletionResult> {
    if (!this.openaiClient) throw new Error('OpenAI client not initialized');
    const cfg = this.config.get('ai.providers.openai');

    const allMessages: OpenAI.ChatCompletionMessageParam[] = [
      ...(options.systemPrompt ? [{ role: 'system' as const, content: options.systemPrompt }] : []),
      ...messages.map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content })),
    ];

    const response = await this.openaiClient.chat.completions.create({
      model: options.model ?? cfg.model,
      messages: allMessages,
      max_tokens: options.maxTokens ?? 1024,
      temperature: options.temperature ?? 0.3,
    });

    return {
      content: response.choices[0]?.message?.content ?? '',
      provider: 'openai',
      model: response.model,
      usage: {
        inputTokens: response.usage?.prompt_tokens ?? 0,
        outputTokens: response.usage?.completion_tokens ?? 0,
      },
    };
  }

  private async llamaComplete(
    messages: AiMessage[],
    options: AiCompletionOptions,
  ): Promise<AiCompletionResult> {
    if (!this.llamaClient) throw new Error('LLaMA client not initialized');
    const cfg = this.config.get('ai.providers.llama');

    const allMessages: OpenAI.ChatCompletionMessageParam[] = [
      ...(options.systemPrompt ? [{ role: 'system' as const, content: options.systemPrompt }] : []),
      ...messages.map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content })),
    ];

    const response = await this.llamaClient.chat.completions.create({
      model: options.model ?? cfg.model,
      messages: allMessages,
      max_tokens: options.maxTokens ?? 1024,
      temperature: options.temperature ?? 0.3,
    });

    return {
      content: response.choices[0]?.message?.content ?? '',
      provider: 'llama',
      model: response.model,
    };
  }

  // ─── Multi-Provider Strategies ───────────────────────────────────────────

  private async combinedProviderCompletion(
    messages: AiMessage[],
    options: AiCompletionOptions,
  ): Promise<AiCompletionResult> {
    const providers = options.combineProviders ?? [];

    if (providers.length === 0) return this.complete(messages, { ...options, useMultiProvider: false });

    // Strategy: Chain providers (output of first feeds next)
    let current: AiCompletionResult | null = null;
    let currentMessages = [...messages];

    for (const provider of providers) {
      current = await this.complete(currentMessages, { ...options, provider, useMultiProvider: false });
      // Feed output into next provider's context
      currentMessages = [
        ...messages,
        { role: 'assistant' as const, content: current.content },
        {
          role: 'user' as const,
          content: `Review and refine the above analysis for accuracy and completeness.`,
        },
      ];
    }

    return current!;
  }

  async compareProviders(
    messages: AiMessage[],
    options: AiCompletionOptions,
  ): Promise<AiCompletionResult> {
    const providers: AiProvider[] = options.combineProviders ?? ['anthropic', 'gemini'];
    const results = await Promise.allSettled(
      providers.map((provider) => this.complete(messages, { ...options, provider })),
    );

    const successful = results
      .filter((r) => r.status === 'fulfilled')
      .map((r) => (r as PromiseFulfilledResult<AiCompletionResult>).value);

    if (successful.length === 0) throw new InternalServerErrorException('All AI providers failed');

    // Synthesize via primary provider
    const synthesisMessages: AiMessage[] = [
      ...messages,
      {
        role: 'user',
        content: `Multiple AI analyses:\n\n${successful.map((r, i) => `**${r.provider}**:\n${r.content}`).join('\n\n---\n\n')}\n\nSynthesize these into one definitive analysis.`,
      },
    ];

    const synthesized = await this.complete(synthesisMessages, {
      provider: this.config.get('ai.defaultProvider'),
    });

    return { ...synthesized, multiResults: successful };
  }

  private async fallbackCompletion(
    messages: AiMessage[],
    options: AiCompletionOptions,
    failedProvider: AiProvider,
  ): Promise<AiCompletionResult> {
    const fallbackOrder: AiProvider[] = ['anthropic', 'openai', 'gemini', 'llama'];
    const candidates = fallbackOrder.filter((p) => p !== failedProvider);

    for (const provider of candidates) {
      try {
        this.logger.warn(`Falling back to ${provider}`);
        return await this.complete(messages, { ...options, provider, useMultiProvider: false });
      } catch {
        continue;
      }
    }
    throw new InternalServerErrorException('All AI providers failed');
  }

  // ─── Domain-Specific Analysis Methods ────────────────────────────────────

  async generateStockScore(
    ticker: string,
    stockData: Record<string, unknown>,
    options: AiCompletionOptions = {},
  ): Promise<AiStockScore> {
    const cached = await this.getCachedAnalysis(ticker, options.provider ?? 'anthropic', 'score');
    if (cached) return (cached as unknown) as AiStockScore;

    const systemPrompt = `You are an expert quantitative stock analyst. Score stocks 0-100 across exactly 15 weighted factors. 
Always return valid JSON only. Never include markdown fences. Be precise and data-driven.`;

    const userPrompt = `Analyze ${ticker} using this market data:
${JSON.stringify(stockData, null, 2)}

Return ONLY this JSON structure (no markdown, no preamble):
{
  "ticker": "${ticker}",
  "score": <0-100>,
  "signal": "BUY" | "HOLD" | "SELL",
  "confidence": <0-100>,
  "factors": [
    {"name": "Revenue Growth", "weight": 10, "score": <0-10>, "comment": "<brief>"},
    {"name": "Profit Margins", "weight": 8, "score": <0-10>, "comment": "<brief>"},
    {"name": "Debt/Equity", "weight": 7, "score": <0-10>, "comment": "<brief>"},
    {"name": "P/E Valuation", "weight": 8, "score": <0-10>, "comment": "<brief>"},
    {"name": "RSI Momentum", "weight": 6, "score": <0-10>, "comment": "<brief>"},
    {"name": "MACD Signal", "weight": 6, "score": <0-10>, "comment": "<brief>"},
    {"name": "Volume Trend", "weight": 5, "score": <0-10>, "comment": "<brief>"},
    {"name": "Insider Activity", "weight": 8, "score": <0-10>, "comment": "<brief>"},
    {"name": "Institutional Flow", "weight": 7, "score": <0-10>, "comment": "<brief>"},
    {"name": "News Sentiment", "weight": 6, "score": <0-10>, "comment": "<brief>"},
    {"name": "Earnings Quality", "weight": 7, "score": <0-10>, "comment": "<brief>"},
    {"name": "FCF Generation", "weight": 7, "score": <0-10>, "comment": "<brief>"},
    {"name": "Sector Rotation", "weight": 5, "score": <0-10>, "comment": "<brief>"},
    {"name": "Technical Pattern", "weight": 5, "score": <0-10>, "comment": "<brief>"},
    {"name": "Risk/Reward", "weight": 5, "score": <0-10>, "comment": "<brief>"}
  ],
  "summary": "<2-3 sentence decisive investment thesis>",
  "generatedAt": "${new Date().toISOString()}"
}`;

    const result = await this.complete(
      [{ role: 'user', content: userPrompt }],
      { ...options, systemPrompt, maxTokens: 1500, temperature: 0.2 },
    );

    const parsed = this.parseJsonResponse<Omit<AiStockScore, 'provider'>>(result.content);
    const score: AiStockScore = { ...parsed, provider: result.provider };

    await this.cacheAnalysis(ticker, result.provider, 'score', score);
    return score;
  }

  async generateMarketSummary(
    macroData: Record<string, unknown>,
    options: AiCompletionOptions = {},
  ): Promise<{ bullets: string[]; narrative: string; provider: AiProvider }> {
    const systemPrompt = `You are a senior market strategist writing a daily market brief. 
Be precise, actionable, and concise. Return valid JSON only.`;

    const userPrompt = `Based on this macro data, generate today's market intelligence brief:
${JSON.stringify(macroData, null, 2)}

Return ONLY this JSON:
{
  "bullets": [
    "Macro environment: <one sentence>",
    "Sector rotation: <one sentence>",
    "Market breadth: <one sentence>",
    "Volatility regime: <one sentence>",
    "Key levels to watch: <one sentence>"
  ],
  "narrative": "<2-3 paragraph market summary>"
}`;

    const result = await this.complete(
      [{ role: 'user', content: userPrompt }],
      { ...options, systemPrompt, maxTokens: 800, temperature: 0.3 },
    );

    const parsed = this.parseJsonResponse<{ bullets: string[]; narrative: string }>(result.content);
    return { ...parsed, provider: result.provider };
  }

  async generatePriceTarget(
    ticker: string,
    financialData: Record<string, unknown>,
    options: AiCompletionOptions = {},
  ): Promise<AiPriceTarget> {
    const cached = await this.getCachedAnalysis(ticker, options.provider ?? 'anthropic', 'price-target');
    if (cached) return (cached as unknown) as AiPriceTarget;

    const systemPrompt = `You are a sell-side equity analyst generating price targets. 
Use DCF, peer comps, and technical levels. Return valid JSON only.`;

    const userPrompt = `Generate price targets for ${ticker}:
${JSON.stringify(financialData, null, 2)}

Return ONLY this JSON:
{
  "ticker": "${ticker}",
  "current": <current price number>,
  "targets": {
    "bull": {"price": <number>, "probability": <0-100>},
    "base": {"price": <number>, "probability": <0-100>},
    "bear": {"price": <number>, "probability": <0-100>}
  },
  "timeframes": {"days30": <price>, "days90": <price>, "days365": <price>},
  "rationale": "<detailed rationale paragraph>"
}`;

    const result = await this.complete(
      [{ role: 'user', content: userPrompt }],
      { ...options, systemPrompt, maxTokens: 600, temperature: 0.2 },
    );

    const parsed = this.parseJsonResponse<Omit<AiPriceTarget, 'provider'>>(result.content);
    const target: AiPriceTarget = { ...parsed, provider: result.provider };
    await this.cacheAnalysis(ticker, result.provider, 'price-target', target);
    return target;
  }

  async generateRiskScore(
    ticker: string,
    riskData: Record<string, unknown>,
    options: AiCompletionOptions = {},
  ): Promise<AiRiskScore> {
    const systemPrompt = `You are a quantitative risk analyst. Assess multi-factor stock risk. Return valid JSON only.`;

    const userPrompt = `Assess risk for ${ticker}:
${JSON.stringify(riskData, null, 2)}

Return ONLY:
{
  "ticker": "${ticker}",
  "overall": <0-100>,
  "level": "LOW" | "MEDIUM" | "HIGH" | "VERY_HIGH",
  "components": {
    "volatility": <0-100>,
    "debtStress": <0-100>,
    "sectorHeadwinds": <0-100>,
    "regulatoryExposure": <0-100>,
    "insiderSellingTrend": <0-100>
  },
  "summary": "<2-sentence risk summary>"
}`;

    const result = await this.complete(
      [{ role: 'user', content: userPrompt }],
      { ...options, systemPrompt, maxTokens: 400, temperature: 0.2 },
    );

    const parsed = this.parseJsonResponse<Omit<AiRiskScore, 'provider'>>(result.content);
    return { ...parsed, provider: result.provider };
  }

  async compressNewsBullets(
    articles: Array<{ title: string; description: string; source: string }>,
    ticker: string,
    options: AiCompletionOptions = {},
  ): Promise<Array<{ title: string; bullets: string[]; summary: string; sentiment: 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE' }>> {
    const systemPrompt = `You are a financial news editor. Compress articles to key bullets. Return valid JSON only.`;

    const userPrompt = `For ${ticker}, compress these ${articles.length} articles:
${JSON.stringify(articles, null, 2)}

Return ONLY a JSON array:
[
  {
    "title": "<original title>",
    "bullets": ["<key point 1>", "<key point 2>", "<key point 3>"],
    "summary": "<1 paragraph AI summary>",
    "sentiment": "POSITIVE" | "NEUTRAL" | "NEGATIVE"
  }
]`;

    const result = await this.complete(
      [{ role: 'user', content: userPrompt }],
      { ...options, systemPrompt, maxTokens: 2000, temperature: 0.3 },
    );

    return this.parseJsonResponse(result.content);
  }

  async analyzeEarningsCall(
    transcript: string,
    ticker: string,
    options: AiCompletionOptions = {},
  ): Promise<{
    positives: string[];
    concerns: string[];
    guidanceChange: string;
    managementToneScore: number;
    summary: string;
  }> {
    const systemPrompt = `You are a buy-side analyst digesting earnings calls. Be precise and critical. Return valid JSON.`;

    const userPrompt = `Digest this ${ticker} earnings transcript:
${transcript.slice(0, 8000)}

Return ONLY:
{
  "positives": ["<point 1>", "<point 2>", "<point 3>"],
  "concerns": ["<concern 1>", "<concern 2>", "<concern 3>"],
  "guidanceChange": "<summary of guidance revision>",
  "managementToneScore": <0-100, 100=very confident>,
  "summary": "<comprehensive 2-paragraph digest>"
}`;

    const result = await this.complete(
      [{ role: 'user', content: userPrompt }],
      { ...options, systemPrompt, maxTokens: 1000, temperature: 0.2 },
    );

    return this.parseJsonResponse(result.content);
  }

  async analyzeMacroImpact(
    macroEvent: string,
    macroData: Record<string, unknown>,
    heldStocks: string[],
    options: AiCompletionOptions = {},
  ): Promise<Array<{ ticker: string; impact: 'POSITIVE' | 'NEGATIVE' | 'NEUTRAL'; score: number; explanation: string }>> {
    const systemPrompt = `You are a macro strategist. Quickly assess macro event impact on individual stocks.`;

    const userPrompt = `Macro event: ${macroEvent}
Data: ${JSON.stringify(macroData)}
Portfolio stocks: ${heldStocks.join(', ')}

Return ONLY a JSON array for each stock:
[{"ticker":"<sym>","impact":"POSITIVE"|"NEGATIVE"|"NEUTRAL","score":<-100 to 100>,"explanation":"<1 sentence>"}]`;

    const result = await this.complete(
      [{ role: 'user', content: userPrompt }],
      { ...options, systemPrompt, maxTokens: 800, temperature: 0.3 },
    );

    return this.parseJsonResponse(result.content);
  }

  // ─── Cache Helpers ───────────────────────────────────────────────────────

  private async getCachedAnalysis(
    ticker: string,
    provider: AiProvider,
    type: string,
  ): Promise<Record<string, unknown> | null> {
    try {
      const cached = await this.prisma.aiAnalysisCache.findUnique({
        where: { ticker_provider_analysisType: { ticker, provider, analysisType: type } },
      });
      if (!cached || cached.expiresAt < new Date()) return null;
      return cached.result as Record<string, unknown>;
    } catch {
      return null;
    }
  }

  private async cacheAnalysis(
    ticker: string,
    provider: AiProvider,
    type: string,
    result: Record<string, unknown> | AiStockScore | AiPriceTarget,
  ) {
    const ttl = this.config.get('app.cache.aiAnalysisTtl', 1800);
    await this.prisma.aiAnalysisCache.upsert({
      where: { ticker_provider_analysisType: { ticker, provider, analysisType: type } },
      create: {
        ticker,
        provider,
        analysisType: type,
        result,
        expiresAt: new Date(Date.now() + ttl * 1000),
      },
      update: {
        result,
        expiresAt: new Date(Date.now() + ttl * 1000),
      },
    });
  }

  private parseJsonResponse<T>(content: string): T {
    try {
      const cleaned = content
        .replace(/^```(?:json)?\n?/m, '')
        .replace(/\n?```$/m, '')
        .trim();
      return JSON.parse(cleaned) as T;
    } catch (error: unknown) {
      this.logger.error(`Failed to parse AI JSON response: ${content.slice(0, 200)}`);
      throw new InternalServerErrorException('AI returned invalid JSON response');
    }
  }

  // ─── Provider Status ─────────────────────────────────────────────────────

  async getProviderStatus(): Promise<Record<AiProvider, { available: boolean; model: string }>> {
    const ai = this.config.get('ai');
    return {
      anthropic: { available: !!ai.providers.anthropic.apiKey, model: ai.providers.anthropic.model },
      gemini:    { available: !!ai.providers.gemini.apiKey, model: ai.providers.gemini.model },
      openai:    { available: !!ai.providers.openai.apiKey, model: ai.providers.openai.model },
      llama:     { available: !!ai.providers.llama.apiKey, model: ai.providers.llama.model },
    };
  }
}
