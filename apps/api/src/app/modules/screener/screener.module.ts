// screener.module.ts
import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { ScreenerController } from './screener.controller';
import { ScreenerService } from './screener.service';

@Module({ imports: [HttpModule], controllers: [ScreenerController], providers: [ScreenerService] })
export class ScreenerModule {}
