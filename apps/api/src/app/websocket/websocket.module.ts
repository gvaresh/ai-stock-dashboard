import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MarketGateway } from './market.gateway';

@Module({
  imports: [
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (c: ConfigService) => ({
        secret: c.get('auth.jwtSecret'),
        signOptions: { expiresIn: c.get('auth.jwtExpiresIn', '15m') },
      }),
    }),
  ],
  providers: [MarketGateway],
  exports: [MarketGateway],
})
export class WebSocketModule {}
