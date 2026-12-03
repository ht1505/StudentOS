import { mkdir } from 'node:fs/promises';
import express from 'express';
import { MulterError } from 'multer';
import { config } from './config.js';
import { HttpError } from './errors.js';
import { authenticate } from './middleware/auth.js';
import chat from './routes/chat.js';
import documents from './routes/documents.js';

if (Buffer.byteLength(config.jwtSecret) < 32) throw new Error('JWT_SECRET must be at least 32 bytes.');
await mkdir(config.uploads, { recursive: true, mode: 0o700 });

const app = express();
app.disable('x-powered-by');
app.use('/api/ai', (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  res.set('X-Content-Type-Options', 'nosniff');
  next();
});
app.get('/api/ai/health', (_req, res) => res.json({ status: 'ok' }));
app.use('/api/ai', authenticate, express.json({ limit: '192kb' }), chat);
app.use('/api/ai/documents', documents);
app.use((_req, _res, next) => next(new HttpError(404, 'Endpoint not found.')));
app.use((error, _req, res, next) => {
  if (res.headersSent) return next(error);
  if (error instanceof HttpError) return res.status(error.status).json({ message: error.message });
  if (error instanceof MulterError) {
    const large = error.code === 'LIMIT_FILE_SIZE';
    return res.status(large ? 413 : 400).json({ message: large ? 'PDFs must be 10 MB or smaller.' : 'Upload one PDF at a time.' });
  }
  if (error.type === 'entity.too.large') return res.status(413).json({ message: 'This request is too large.' });
  if (error.type === 'entity.parse.failed') return res.status(400).json({ message: 'Request body is not valid JSON.' });
  console.error('AI service request failed.', error.code || error.name);
  return res.status(500).json({ message: 'The request could not be completed. Try again shortly.' });
});
app.listen(config.port, '0.0.0.0', () => console.log('StudentOS AI listening on port', config.port));
