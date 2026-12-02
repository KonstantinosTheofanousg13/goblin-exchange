import {Logger} from '@nestjs/common';
import {EventEmitter} from 'node:events';
import type {Request, Response} from 'express';
import {RequestLoggingMiddleware} from './request-logging.middleware';

describe('RequestLoggingMiddleware', () => {
    let middleware: RequestLoggingMiddleware;
    let log: jest.SpyInstance;
    let warn: jest.SpyInstance;
    let error: jest.SpyInstance;

    beforeEach(() => {
        middleware = new RequestLoggingMiddleware();
        log = jest.spyOn(Logger.prototype, 'log').mockImplementation();
        warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
        error = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    });

    afterEach(() => jest.restoreAllMocks());

    /** Runs the middleware, then sends a fake response with the given status. */
    function handle(statusCode: number) {
        const req = {
            method: 'GET',
            originalUrl: '/api/market/movers?limit=5',
        } as Request;
        const res = Object.assign(new EventEmitter(), {
            statusCode,
        }) as unknown as Response;
        const next = jest.fn();

        middleware.use(req, res, next);
        expect(next).toHaveBeenCalledTimes(1);
        expect(log).not.toHaveBeenCalled(); // nothing is logged before the response finishes

        res.emit('finish');
    }

    it('logs successful requests at log level with method, URL, status and duration', () => {
        handle(200);
        expect(log).toHaveBeenCalledWith(
            expect.stringMatching(/^GET \/api\/market\/movers\?limit=5 200 \d+ms$/),
        );
    });

    it('logs 4xx responses as warnings', () => {
        handle(400);
        expect(warn).toHaveBeenCalledWith(expect.stringContaining(' 400 '));
        expect(log).not.toHaveBeenCalled();
    });

    it('logs 5xx responses as errors', () => {
        handle(503);
        expect(error).toHaveBeenCalledWith(expect.stringContaining(' 503 '));
        expect(warn).not.toHaveBeenCalled();
    });
});
