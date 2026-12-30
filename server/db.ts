import pg from 'pg';
import { config } from './config.js';

const { Pool } = pg;

export const pool = new Pool({
  connectionString: config.databaseUrl,
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000
});

export async function initDatabase(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL DEFAULT '',
      goal TEXT NOT NULL DEFAULT 'fat_loss',
      height_cm REAL,
      start_weight_kg REAL,
      target_weight_kg REAL,
      units TEXT NOT NULL DEFAULT 'metric',
      onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS checkins (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      date DATE NOT NULL,
      weight_kg REAL NOT NULL,
      body_fat_pct REAL,
      measurements JSONB NOT NULL DEFAULT '{}'::jsonb,
      photos JSONB NOT NULL DEFAULT '{}'::jsonb,
      notes TEXT,
      energy SMALLINT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_checkins_user_date ON checkins(user_id, date ASC, id ASC);

    CREATE TABLE IF NOT EXISTS ai_reports (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      related_checkin_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
      payload JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_ai_reports_user_created ON ai_reports(user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS chat_messages (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
      text TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_chat_messages_user_created ON chat_messages(user_id, created_at ASC);
  `);
}

export interface DbUserRow {
  id: number;
  email: string;
  password_hash: string;
  name: string;
  goal: 'fat_loss' | 'recomp' | 'muscle_gain';
  height_cm: number | null;
  start_weight_kg: number | null;
  target_weight_kg: number | null;
  units: 'metric' | 'imperial';
  onboarding_completed: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface DbCheckInRow {
  id: number;
  user_id: number;
  date: Date | string;
  weight_kg: number;
  body_fat_pct: number | null;
  measurements: Record<string, number>;
  photos: { front?: string; side?: string; back?: string };
  notes: string | null;
  energy: 1 | 2 | 3 | 4 | 5 | null;
  created_at: Date;
}

export function serializeUser(row: DbUserRow) {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    goal: row.goal,
    heightCm: row.height_cm ?? undefined,
    startWeightKg: row.start_weight_kg ?? undefined,
    targetWeightKg: row.target_weight_kg ?? undefined,
    units: row.units,
    onboardingCompleted: row.onboarding_completed,
    updatedAt: new Date(row.updated_at).getTime()
  };
}

export function formatIsoDateOnly(d: Date | string): string {
  if (typeof d === 'string') return d.slice(0, 10);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function serializeCheckIn(row: DbCheckInRow) {
  const photos = row.photos || {};
  return {
    id: row.id,
    date: formatIsoDateOnly(row.date),
    createdAt: new Date(row.created_at).getTime(),
    weightKg: Number(row.weight_kg),
    bodyFatPct: row.body_fat_pct !== null ? Number(row.body_fat_pct) : undefined,
    measurements: row.measurements || {},
    photos: {
      front: photos.front ? `/api/photos/${photos.front}` : undefined,
      side: photos.side ? `/api/photos/${photos.side}` : undefined,
      back: photos.back ? `/api/photos/${photos.back}` : undefined
    },
    notes: row.notes ?? undefined,
    energy: row.energy ?? undefined
  };
}
