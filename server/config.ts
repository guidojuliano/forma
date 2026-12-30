import fs from 'node:fs';
import path from 'node:path';

// Load local env files when running outside Docker (Node 22 built-in)
for (const envFile of ['.env', '.env.local']) {
  const full = path.resolve(process.cwd(), envFile);
  if (fs.existsSync(full) && typeof process.loadEnvFile === 'function') {
    try {
      process.loadEnvFile(full);
    } catch {
      // Ignore parse warnings on optional local files
    }
  }
}

export const config = {
  port: Number(process.env.PORT || 3000),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  databaseUrl:
    process.env.DATABASE_URL || 'postgresql://forma:forma_dev@127.0.0.1:5432/forma',
  jwtSecret:
    process.env.JWT_SECRET || 'forma-dev-secret-change-in-production-min-32-chars',
  inviteCode: (process.env.INVITE_CODE || 'FORMA2026').trim(),
  aiApiKey: (
    process.env.AI_API_KEY ||
    process.env.VITE_AI_API_KEY ||
    process.env.GEMINI_API_KEY ||
    ''
  ).trim(),
  uploadDir: path.resolve(process.env.UPLOAD_DIR || path.join(process.cwd(), 'data', 'uploads')),
  clientDistDir: path.resolve(process.cwd(), 'dist')
};

fs.mkdirSync(config.uploadDir, { recursive: true });
