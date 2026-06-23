import {
  ExceptionFilter, Catch, ArgumentsHost,
  HttpException, HttpStatus, Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';

@Catch(HttpException)
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: HttpException, host: ArgumentsHost) {
    const ctx  = host.switchToHttp();
    const res  = ctx.getResponse<Response>();
    const req  = ctx.getRequest<Request>();
    const status = exception instanceof HttpException
      ? exception.getStatus()
      : HttpStatus.INTERNAL_SERVER_ERROR;

    const errorResp = exception.getResponse();
    const requestId = uuidv4();

    const body = {
      statusCode: status,
      timestamp: new Date().toISOString(),
      requestId,
      path: req.url,
      message:
        typeof errorResp === 'object'
          ? (errorResp as any).message ?? exception.message
          : errorResp,
      ...(typeof errorResp === 'object' && (errorResp as any).errors
        ? { errors: (errorResp as any).errors }
        : {}),
    };

    if (status >= 500) {
      this.logger.error(`[${requestId}] ${req.method} ${req.url} → ${status}`, exception.stack);
    } else {
      this.logger.warn(`[${requestId}] ${req.method} ${req.url} → ${status}`);
    }

    res.status(status).json(body);
  }
}
