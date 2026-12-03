import path from 'node:path';
import pg from 'pg';

export const config = {
  port: Number(process.env.AI_PORT || 3001),
  jwtSecret: process.env.JWT_SECRET || '',
  coreUrl: (process.env.CORE_URL || 'http://localhost:8080').replace(/\/$/, ''),
  uploads: path.resolve(process.env.UPLOAD_DIR || 'uploads'),
  geminiKey: process.env.GEMINI_API_KEY?.trim(),
  model: process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite',
  embeddingModel: process.env.GEMINI_EMBEDDING_MODEL || 'gemini-embedding-001'
};

export const db = new pg.Pool({
  connectionString: process.env.AI_DATABASE_URL,
  host: process.env.PGHOST || 'localhost',
  database: process.env.POSTGRES_DB || 'studentos',
  user: process.env.POSTGRES_USER || 'studentos',
  password: process.env.POSTGRES_PASSWORD,
  connectionTimeoutMillis: 5000,
  max: 5
});
db.on('error', () => console.error('Idle PostgreSQL connection dropped.'));
