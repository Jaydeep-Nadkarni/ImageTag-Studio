import express from 'express';
import cors from 'cors';
import { apiRouter } from './routes/api.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';
import { config } from './utils/config.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(
    cors({
      origin(origin, cb) {
        // Same-origin and non-browser requests have no Origin header.
        cb(null, !origin || config.corsOrigins.includes(origin));
      },
      exposedHeaders: ['X-Image-Width', 'X-Image-Height'],
    })
  );
  app.use((req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff');
    next();
  });
  app.use(express.json({ limit: '100kb' }));
  app.use('/api', apiRouter);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
