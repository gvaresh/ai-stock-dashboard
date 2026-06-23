// ─────────────────────────────────────────────────────────────────────────────
// guards/jwt-auth.guard.ts
// ─────────────────────────────────────────────────────────────────────────────
import {
  Injectable, ExecutionContext, UnauthorizedException,
  CanActivate, Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  private readonly logger = new Logger(JwtAuthGuard.name);

  constructor(private jwt: JwtService, private config: ConfigService, private reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest<Request>();
    const token = this.extractToken(req);

    if (!token) throw new UnauthorizedException('No token provided');

    try {
      const payload = this.jwt.verify(token, { secret: this.config.get('auth.jwtSecret') });
      req['user'] = payload;
      return true;
    } catch (err: unknown) {
      this.logger.warn(`JWT verification failed: ${(err as Error).message}`);
      throw new UnauthorizedException('Invalid or expired token');
    }
  }

  private extractToken(req: Request): string | null {
    const auth = req.headers.authorization;
    if (auth?.startsWith('Bearer ')) return auth.slice(7);
    return null;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// guards/jwt-refresh.guard.ts
// ─────────────────────────────────────────────────────────────────────────────
@Injectable()
export class JwtRefreshGuard implements CanActivate {
  constructor(private jwt: JwtService, private config: ConfigService) {}

  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest<Request>();
    const token = req.cookies?.['refresh_token'];

    if (!token) throw new UnauthorizedException('No refresh token');

    try {
      const payload = this.jwt.verify(token, { secret: this.config.get('auth.jwtRefreshSecret') });
      req['user'] = { id: payload.sub };
      return true;
    } catch {
      throw new UnauthorizedException('Refresh token invalid or expired');
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// filters/http-exception.filter.ts
// ─────────────────────────────────────────────────────────────────────────────
import {
  ExceptionFilter, Catch, ArgumentsHost, HttpException, HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';
import { v4 as uuidv4 } from 'uuid';

@Catch(HttpException)
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: HttpException, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request>();
    const status = exception.getStatus();
    const errorResponse = exception.getResponse();
    const requestId = uuidv4();

    const errorBody = {
      statusCode: status,
      timestamp: new Date().toISOString(),
      path: (req as any).url,
      requestId,
      message:
        typeof errorResponse === 'object'
          ? (errorResponse as any).message || exception.message
          : errorResponse,
      ...(typeof errorResponse === 'object' && (errorResponse as any).errors
        ? { errors: (errorResponse as any).errors }
        : {}),
    };

    if (status >= 500) {
      this.logger.error(`${req.method} ${(req as any).url} → ${status}`, exception.stack);
    } else {
      this.logger.warn(`${req.method} ${(req as any).url} → ${status}: ${JSON.stringify(errorBody.message)}`);
    }

    res.status(status).json(errorBody);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// interceptors/transform.interceptor.ts
// ─────────────────────────────────────────────────────────────────────────────
import { Injectable as Inj, NestInterceptor, CallHandler } from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

export interface ApiResponse<T> {
  data: T;
  timestamp: string;
  success: boolean;
}

@Inj()
export class TransformInterceptor<T> implements NestInterceptor<T, ApiResponse<T>> {
  intercept(_ctx: ExecutionContext, next: CallHandler): Observable<ApiResponse<T>> {
    return next.handle().pipe(
      map((data) => ({
        data,
        timestamp: new Date().toISOString(),
        success: true,
      })),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// interceptors/logging.interceptor.ts
// ─────────────────────────────────────────────────────────────────────────────
import { tap } from 'rxjs/operators';

@Inj()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger(LoggingInterceptor.name);

  intercept(ctx: ExecutionContext, next: CallHandler): Observable<any> {
    const req = ctx.switchToHttp().getRequest<Request>();
    const start = Date.now();
    const { method, url } = req as any;

    return next.handle().pipe(
      tap(() => {
        const ms = Date.now() - start;
        if (ms > 2000) this.logger.warn(`SLOW ${method} ${url} → ${ms}ms`);
        else this.logger.debug(`${method} ${url} → ${ms}ms`);
      }),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// decorators/current-user.decorator.ts
// ─────────────────────────────────────────────────────────────────────────────
import { createParamDecorator } from '@nestjs/common';

export const CurrentUser = createParamDecorator((data: string | undefined, ctx: ExecutionContext) => {
  const req = ctx.switchToHttp().getRequest();
  return data ? req.user?.[data] : req.user;
});

// ─────────────────────────────────────────────────────────────────────────────
// decorators/public.decorator.ts
// ─────────────────────────────────────────────────────────────────────────────
import { SetMetadata } from '@nestjs/common';
export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
