import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import * as bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { RegisterDto, LoginDto } from './dto/auth.dto';

export interface JwtPayload {
  sub: string;
  email: string;
  role: string;
  jti?: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
    private config: ConfigService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthTokens> {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) throw new ConflictException('Email already registered');

    const rounds = this.config.get('app.bcryptRounds', 12);
    const passwordHash = await bcrypt.hash(dto.password, rounds);

    const user = await this.prisma.user.create({
      data: { email: dto.email, name: dto.name, passwordHash },
    });

    this.logger.log(`New user registered: ${user.email}`);
    return this.issueTokens({ sub: user.id, email: user.email, role: user.role });
  }

  async login(dto: LoginDto): Promise<AuthTokens> {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (!user) throw new UnauthorizedException('Invalid credentials');

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('Invalid credentials');

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    return this.issueTokens({ sub: user.id, email: user.email, role: user.role });
  }

  async refresh(userId: string, rawRefreshToken: string): Promise<AuthTokens> {
    const tokenHash = await bcrypt.hash(rawRefreshToken, 10);
    const stored = await this.prisma.refreshToken.findFirst({
      where: { userId, isRevoked: false, expiresAt: { gt: new Date() } },
      include: { user: true },
    });

    if (!stored) throw new UnauthorizedException('Refresh token invalid or expired');

    const valid = await bcrypt.compare(rawRefreshToken, stored.token);
    if (!valid) throw new UnauthorizedException('Refresh token mismatch');

    // Rotate: revoke old, issue new
    await this.prisma.refreshToken.update({ where: { id: stored.id }, data: { isRevoked: true } });

    return this.issueTokens({ sub: stored.userId, email: stored.user.email, role: stored.user.role });
  }

  async logout(userId: string, refreshToken?: string): Promise<void> {
    if (refreshToken) {
      await this.prisma.refreshToken.updateMany({
        where: { userId, isRevoked: false },
        data: { isRevoked: true },
      });
    }
  }

  async validateUser(payload: JwtPayload) {
    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user) throw new UnauthorizedException('User not found');
    return user;
  }

  private async issueTokens(payload: JwtPayload): Promise<AuthTokens> {
    const jti = uuidv4();
    const accessToken = this.jwt.sign({ ...payload, jti }, {
      expiresIn: this.config.get('auth.jwtExpiresIn', '15m'),
    });

    const rawRefresh = uuidv4() + '-' + uuidv4();
    const refreshHash = await bcrypt.hash(rawRefresh, 10);
    const expiresAt = new Date(Date.now() + 7 * 24 * 3600 * 1000);

    await this.prisma.refreshToken.create({
      data: { token: refreshHash, userId: payload.sub, expiresAt },
    });

    // Clean up old expired tokens periodically
    await this.pruneExpiredTokens(payload.sub);

    return { accessToken, refreshToken: rawRefresh, expiresIn: 900 };
  }

  private async pruneExpiredTokens(userId: string) {
    await this.prisma.refreshToken.deleteMany({
      where: { userId, OR: [{ expiresAt: { lt: new Date() } }, { isRevoked: true }] },
    });
  }
}
