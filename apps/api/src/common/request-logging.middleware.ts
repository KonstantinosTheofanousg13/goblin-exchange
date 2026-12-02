import {Injectable, Logger, type NestMiddleware} from '@nestjs/common';
import type {NextFunction, Request, Response} from 'express';

/** Logs one line per HTTP request: method, URL, status code and duration. */
@Injectable()
export class RequestLoggingMiddleware implements NestMiddleware {
    private readonly logger = new Logger('HTTP');

    use(req: Request, res: Response, next: NextFunction): void {
        const start = performance.now();

        // 'finish' = response fully sent, so the status code is final.
        res.on('finish', () => {
            const ms = Math.round(performance.now() - start);
            const line = `${req.method} ${req.originalUrl} ${res.statusCode} ${ms}ms`;
            if (res.statusCode >= 500) this.logger.error(line);
            else if (res.statusCode >= 400) this.logger.warn(line);
            else this.logger.log(line);
        });

        next();
    }
}
