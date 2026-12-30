import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import express from 'express';
import multer from 'multer';
import { config } from './config.js';
import {
  formatIsoDateOnly,
  initDatabase,
  pool,
  serializeCheckIn,
  serializeUser,
  type DbCheckInRow,
  type DbUserRow
} from './db.js';
import {
  clearSessionCookie,
  hashPassword,
  requireAuth,
  setSessionCookie,
  verifyPassword,
  type AuthedRequest
} from './auth.js';
import {
  analyzePhotosServer,
  analyzeTrendsServer,
  askCoachServer,
  normalizeAiError
} from './ai.js';

const app = express();
app.set('trust proxy', 1);
app.use(cookieParser());
app.use(express.json({ limit: '2mb' }));

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, config.uploadDir),
  filename: (req, file, cb) => {
    const authed = req as AuthedRequest;
    const uid = authed.user?.userId ?? 0;
    const ext =
      file.mimetype === 'image/png'
        ? '.png'
        : file.mimetype === 'image/webp'
          ? '.webp'
          : '.jpg';
    cb(null, `u${uid}_${crypto.randomUUID()}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024, files: 3 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Solo se permiten archivos de imagen.'));
    }
  }
});

const photoFields = upload.fields([
  { name: 'front', maxCount: 1 },
  { name: 'side', maxCount: 1 },
  { name: 'back', maxCount: 1 }
]);

async function safeUnlink(filename?: string) {
  if (!filename) return;
  try {
    await fs.unlink(path.join(config.uploadDir, path.basename(filename)));
  } catch {
    // Ignore missing files
  }
}

// Health check
app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true });
  } catch {
    res.status(503).json({ ok: false });
  }
});

// Auth routes
app.post('/api/auth/register', async (req, res) => {
  try {
    const { email, password, name, inviteCode } = req.body ?? {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPassword = String(password || '');
    const cleanName = String(name || '').trim();
    const cleanInvite = String(inviteCode || '').trim();

    if (config.inviteCode && cleanInvite.toLowerCase() !== config.inviteCode.toLowerCase()) {
      res.status(403).json({ error: 'El código de invitación no es válido.' });
      return;
    }

    if (!cleanEmail || !cleanEmail.includes('@')) {
      res.status(400).json({ error: 'Ingresá un correo electrónico válido.' });
      return;
    }

    if (cleanPassword.length < 6) {
      res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres.' });
      return;
    }

    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [cleanEmail]);
    if (existing.rows.length > 0) {
      res.status(409).json({ error: 'Ya existe una cuenta con ese correo.' });
      return;
    }

    const passwordHash = hashPassword(cleanPassword);
    const inserted = await pool.query<DbUserRow>(
      `INSERT INTO users (email, password_hash, name)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [cleanEmail, passwordHash, cleanName]
    );

    const user = inserted.rows[0];
    setSessionCookie(req, res, { userId: user.id, email: user.email });
    res.status(201).json({ user: serializeUser(user) });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'No se pudo crear la cuenta. Intentá nuevamente.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body ?? {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPassword = String(password || '');

    if (!cleanEmail || !cleanPassword) {
      res.status(400).json({ error: 'Completá tu correo y contraseña.' });
      return;
    }

    const result = await pool.query<DbUserRow>('SELECT * FROM users WHERE email = $1', [cleanEmail]);
    const user = result.rows[0];

    if (!user || !verifyPassword(cleanPassword, user.password_hash)) {
      res.status(401).json({ error: 'Correo o contraseña incorrectos.' });
      return;
    }

    setSessionCookie(req, res, { userId: user.id, email: user.email });
    res.json({ user: serializeUser(user) });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'No se pudo iniciar sesión.' });
  }
});

app.post('/api/auth/logout', (_req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const result = await pool.query<DbUserRow>('SELECT * FROM users WHERE id = $1', [
      req.user!.userId
    ]);
    const user = result.rows[0];
    if (!user) {
      clearSessionCookie(res);
      res.status(401).json({ error: 'Usuario no encontrado.' });
      return;
    }
    res.json({ user: serializeUser(user) });
  } catch (err) {
    console.error('Me error:', err);
    res.status(500).json({ error: 'No se pudo cargar tu perfil.' });
  }
});

// Profile update
app.patch('/api/profile', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const uid = req.user!.userId;
    const body = req.body ?? {};
    const currentRes = await pool.query<DbUserRow>('SELECT * FROM users WHERE id = $1', [uid]);
    const current = currentRes.rows[0];
    if (!current) {
      res.status(404).json({ error: 'Usuario no encontrado.' });
      return;
    }

    const nextName = typeof body.name === 'string' ? body.name.trim() : current.name;
    const nextGoal = ['fat_loss', 'recomp', 'muscle_gain'].includes(body.goal)
      ? body.goal
      : current.goal;
    const nextUnits = ['metric', 'imperial'].includes(body.units) ? body.units : current.units;
    const nextHeight =
      body.heightCm === null
        ? null
        : typeof body.heightCm === 'number'
          ? body.heightCm
          : current.height_cm;
    const nextStart =
      body.startWeightKg === null
        ? null
        : typeof body.startWeightKg === 'number'
          ? body.startWeightKg
          : current.start_weight_kg;
    const nextTarget =
      body.targetWeightKg === null
        ? null
        : typeof body.targetWeightKg === 'number'
          ? body.targetWeightKg
          : current.target_weight_kg;
    const nextOnboarding =
      typeof body.onboardingCompleted === 'boolean'
        ? body.onboardingCompleted
        : current.onboarding_completed;

    const updated = await pool.query<DbUserRow>(
      `UPDATE users
       SET name = $1, goal = $2, height_cm = $3, start_weight_kg = $4, target_weight_kg = $5,
           units = $6, onboarding_completed = $7, updated_at = NOW()
       WHERE id = $8
       RETURNING *`,
      [nextName, nextGoal, nextHeight, nextStart, nextTarget, nextUnits, nextOnboarding, uid]
    );

    res.json({ user: serializeUser(updated.rows[0]) });
  } catch (err) {
    console.error('Profile patch error:', err);
    res.status(500).json({ error: 'No se pudo actualizar tu perfil.' });
  }
});

// Check-ins CRUD
app.get('/api/checkins', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const result = await pool.query<DbCheckInRow>(
      'SELECT * FROM checkins WHERE user_id = $1 ORDER BY date ASC, id ASC',
      [req.user!.userId]
    );
    res.json({ checkins: result.rows.map(serializeCheckIn) });
  } catch (err) {
    console.error('List checkins error:', err);
    res.status(500).json({ error: 'No se pudieron cargar los registros.' });
  }
});

function parseJsonField<T>(raw: unknown, fallback: T): T {
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }
  if (raw && typeof raw === 'object') return raw as T;
  return fallback;
}

app.post('/api/checkins', requireAuth, photoFields, async (req: AuthedRequest, res) => {
  try {
    const uid = req.user!.userId;
    const files = (req.files as Record<string, Express.Multer.File[]>) || {};
    const date = String(req.body.date || '').slice(0, 10);
    const weightKg = Number(req.body.weightKg);

    if (!date || !Number.isFinite(weightKg) || weightKg <= 15 || weightKg > 400) {
      res.status(400).json({ error: 'Ingresá una fecha y un peso válidos.' });
      return;
    }

    const bodyFatPct =
      req.body.bodyFatPct !== undefined && req.body.bodyFatPct !== ''
        ? Number(req.body.bodyFatPct)
        : null;
    const energy =
      req.body.energy !== undefined && req.body.energy !== ''
        ? Number(req.body.energy)
        : null;
    const notes = typeof req.body.notes === 'string' && req.body.notes.trim() ? req.body.notes.trim() : null;
    const measurements = parseJsonField<Record<string, number>>(req.body.measurements, {});

    const photos: { front?: string; side?: string; back?: string } = {};
    if (files.front?.[0]) photos.front = files.front[0].filename;
    if (files.side?.[0]) photos.side = files.side[0].filename;
    if (files.back?.[0]) photos.back = files.back[0].filename;

    const inserted = await pool.query<DbCheckInRow>(
      `INSERT INTO checkins (user_id, date, weight_kg, body_fat_pct, measurements, photos, notes, energy)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7, $8)
       RETURNING *`,
      [
        uid,
        date,
        weightKg,
        Number.isFinite(bodyFatPct) ? bodyFatPct : null,
        JSON.stringify(measurements),
        JSON.stringify(photos),
        notes,
        Number.isFinite(energy) ? energy : null
      ]
    );

    // Automatically set start_weight_kg if not set yet
    await pool.query(
      'UPDATE users SET start_weight_kg = COALESCE(start_weight_kg, $1) WHERE id = $2',
      [weightKg, uid]
    );

    res.status(201).json({ checkin: serializeCheckIn(inserted.rows[0]) });
  } catch (err) {
    console.error('Create checkin error:', err);
    res.status(500).json({ error: 'No se pudo guardar el registro.' });
  }
});

app.put('/api/checkins/:id', requireAuth, photoFields, async (req: AuthedRequest, res) => {
  try {
    const uid = req.user!.userId;
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'ID inválido.' });
      return;
    }

    const existingRes = await pool.query<DbCheckInRow>(
      'SELECT * FROM checkins WHERE id = $1 AND user_id = $2',
      [id, uid]
    );
    const existing = existingRes.rows[0];
    if (!existing) {
      res.status(404).json({ error: 'Registro no encontrado.' });
      return;
    }

    const files = (req.files as Record<string, Express.Multer.File[]>) || {};
    const date = String(req.body.date || formatIsoDateOnly(existing.date)).slice(0, 10);
    const weightKg = Number(req.body.weightKg);
    if (!Number.isFinite(weightKg) || weightKg <= 15 || weightKg > 400) {
      res.status(400).json({ error: 'Ingresá un peso válido.' });
      return;
    }

    const bodyFatPct =
      req.body.bodyFatPct !== undefined && req.body.bodyFatPct !== ''
        ? Number(req.body.bodyFatPct)
        : null;
    const energy =
      req.body.energy !== undefined && req.body.energy !== ''
        ? Number(req.body.energy)
        : null;
    const notes = typeof req.body.notes === 'string' && req.body.notes.trim() ? req.body.notes.trim() : null;
    const measurements = parseJsonField<Record<string, number>>(req.body.measurements, {});
    const removeAngles = parseJsonField<string[]>(req.body.removePhotos, []);

    const nextPhotos: { front?: string; side?: string; back?: string } = {
      ...(existing.photos || {})
    };

    for (const angle of ['front', 'side', 'back'] as const) {
      if (files[angle]?.[0]) {
        await safeUnlink(nextPhotos[angle]);
        nextPhotos[angle] = files[angle][0].filename;
      } else if (removeAngles.includes(angle)) {
        await safeUnlink(nextPhotos[angle]);
        delete nextPhotos[angle];
      }
    }

    const updated = await pool.query<DbCheckInRow>(
      `UPDATE checkins
       SET date = $1, weight_kg = $2, body_fat_pct = $3, measurements = $4::jsonb,
           photos = $5::jsonb, notes = $6, energy = $7
       WHERE id = $8 AND user_id = $9
       RETURNING *`,
      [
        date,
        weightKg,
        Number.isFinite(bodyFatPct) ? bodyFatPct : null,
        JSON.stringify(measurements),
        JSON.stringify(nextPhotos),
        notes,
        Number.isFinite(energy) ? energy : null,
        id,
        uid
      ]
    );

    res.json({ checkin: serializeCheckIn(updated.rows[0]) });
  } catch (err) {
    console.error('Update checkin error:', err);
    res.status(500).json({ error: 'No se pudo actualizar el registro.' });
  }
});

app.delete('/api/checkins/:id', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const uid = req.user!.userId;
    const id = Number(req.params.id);
    const existingRes = await pool.query<DbCheckInRow>(
      'DELETE FROM checkins WHERE id = $1 AND user_id = $2 RETURNING *',
      [id, uid]
    );
    const deleted = existingRes.rows[0];
    if (!deleted) {
      res.status(404).json({ error: 'Registro no encontrado.' });
      return;
    }

    await Promise.all([
      safeUnlink(deleted.photos?.front),
      safeUnlink(deleted.photos?.side),
      safeUnlink(deleted.photos?.back)
    ]);

    res.json({ ok: true });
  } catch (err) {
    console.error('Delete checkin error:', err);
    res.status(500).json({ error: 'No se pudo eliminar el registro.' });
  }
});

// Authenticated private photo serving (strict per-user ownership)
app.get('/api/photos/:filename', requireAuth, (req: AuthedRequest, res) => {
  const safeName = path.basename(String(req.params.filename || ''));
  const expectedPrefix = `u${req.user!.userId}_`;
  if (!safeName.startsWith(expectedPrefix)) {
    res.status(403).json({ error: 'No tenés permiso para ver esta foto.' });
    return;
  }

  const fullPath = path.join(config.uploadDir, safeName);
  if (!fsSync.existsSync(fullPath)) {
    res.status(404).json({ error: 'Foto no encontrada.' });
    return;
  }

  res.setHeader('Cache-Control', 'private, max-age=86400');
  res.sendFile(fullPath);
});

// AI Reports & Analysis routes
app.get('/api/ai/reports', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM ai_reports WHERE user_id = $1 ORDER BY created_at DESC LIMIT 30',
      [req.user!.userId]
    );
    const reports = result.rows.map((r) => ({
      id: r.id,
      createdAt: new Date(r.created_at).getTime(),
      type: r.type,
      title: r.title,
      relatedCheckinIds: r.related_checkin_ids || [],
      trendData: r.type === 'trend' ? r.payload : undefined,
      photoData: r.type !== 'trend' ? r.payload : undefined
    }));
    res.json({ reports });
  } catch (err) {
    console.error('List reports error:', err);
    res.status(500).json({ error: 'No se pudieron cargar los informes.' });
  }
});

app.post('/api/ai/analyze-trends', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const uid = req.user!.userId;
    const [userRes, checkinsRes] = await Promise.all([
      pool.query<DbUserRow>('SELECT * FROM users WHERE id = $1', [uid]),
      pool.query<DbCheckInRow>('SELECT * FROM checkins WHERE user_id = $1 ORDER BY date ASC, id ASC', [uid])
    ]);

    const user = userRes.rows[0];
    const checkins = checkinsRes.rows;
    const payload = await analyzeTrendsServer(user, checkins);

    const relatedIds = checkins.slice(-12).map((c) => c.id);
    const saved = await pool.query(
      `INSERT INTO ai_reports (user_id, type, title, related_checkin_ids, payload)
       VALUES ($1, 'trend', $2, $3::jsonb, $4::jsonb)
       RETURNING *`,
      [uid, payload.headline, JSON.stringify(relatedIds), JSON.stringify(payload)]
    );

    const row = saved.rows[0];
    res.json({
      report: {
        id: row.id,
        createdAt: new Date(row.created_at).getTime(),
        type: 'trend',
        title: row.title,
        relatedCheckinIds: relatedIds,
        trendData: payload
      }
    });
  } catch (err) {
    console.error('Analyze trends error:', err);
    res.status(500).json({ error: normalizeAiError(err) });
  }
});

app.post('/api/ai/analyze-photos', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const uid = req.user!.userId;
    const { beforeId, afterId, angle } = req.body ?? {};
    const validAngle = ['front', 'side', 'back'].includes(angle)
      ? (angle as 'front' | 'side' | 'back')
      : undefined;

    const [userRes, beforeRes, afterRes] = await Promise.all([
      pool.query<DbUserRow>('SELECT * FROM users WHERE id = $1', [uid]),
      pool.query<DbCheckInRow>('SELECT * FROM checkins WHERE id = $1 AND user_id = $2', [
        Number(beforeId),
        uid
      ]),
      afterId && Number(afterId) !== Number(beforeId)
        ? pool.query<DbCheckInRow>('SELECT * FROM checkins WHERE id = $1 AND user_id = $2', [
            Number(afterId),
            uid
          ])
        : Promise.resolve({ rows: [] as DbCheckInRow[] })
    ]);

    const user = userRes.rows[0];
    const beforeCheckIn = beforeRes.rows[0];
    const afterCheckIn = afterRes.rows[0];

    if (!beforeCheckIn) {
      res.status(404).json({ error: 'No se encontró el registro seleccionado.' });
      return;
    }

    const payload = await analyzePhotosServer(user, beforeCheckIn, afterCheckIn, validAngle);
    const type = afterCheckIn ? 'comparison' : 'photo';
    const title = afterCheckIn
      ? `Comparación ${formatIsoDateOnly(beforeCheckIn.date)} vs ${formatIsoDateOnly(afterCheckIn.date)}`
      : `Análisis visual (${formatIsoDateOnly(beforeCheckIn.date)})`;
    const relatedIds = [beforeCheckIn.id, ...(afterCheckIn ? [afterCheckIn.id] : [])];

    const saved = await pool.query(
      `INSERT INTO ai_reports (user_id, type, title, related_checkin_ids, payload)
       VALUES ($1, $2, $3, $4::jsonb, $5::jsonb)
       RETURNING *`,
      [uid, type, title, JSON.stringify(relatedIds), JSON.stringify(payload)]
    );

    const row = saved.rows[0];
    res.json({
      report: {
        id: row.id,
        createdAt: new Date(row.created_at).getTime(),
        type,
        title,
        relatedCheckinIds: relatedIds,
        photoData: payload
      }
    });
  } catch (err) {
    console.error('Analyze photos error:', err);
    res.status(500).json({ error: normalizeAiError(err) });
  }
});

// Coach Chat routes
app.get('/api/ai/chat', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM chat_messages WHERE user_id = $1 ORDER BY created_at ASC, id ASC LIMIT 80',
      [req.user!.userId]
    );
    const messages = result.rows.map((m) => ({
      id: m.id,
      createdAt: new Date(m.created_at).getTime(),
      role: m.role,
      text: m.text
    }));
    res.json({ messages });
  } catch (err) {
    console.error('List chat error:', err);
    res.status(500).json({ error: 'No se pudo cargar la conversación.' });
  }
});

app.post('/api/ai/chat', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const uid = req.user!.userId;
    const message = String(req.body?.message || '').trim();
    if (!message) {
      res.status(400).json({ error: 'Escribí un mensaje antes de enviar.' });
      return;
    }

    const [userRes, checkinsRes, historyRes] = await Promise.all([
      pool.query<DbUserRow>('SELECT * FROM users WHERE id = $1', [uid]),
      pool.query<DbCheckInRow>('SELECT * FROM checkins WHERE user_id = $1 ORDER BY date ASC, id ASC', [uid]),
      pool.query<{ role: 'user' | 'assistant'; text: string }>(
        'SELECT role, text FROM chat_messages WHERE user_id = $1 ORDER BY created_at ASC, id ASC',
        [uid]
      )
    ]);

    const userMsgRes = await pool.query(
      `INSERT INTO chat_messages (user_id, role, text) VALUES ($1, 'user', $2) RETURNING *`,
      [uid, message]
    );

    const replyText = await askCoachServer(
      userRes.rows[0],
      checkinsRes.rows,
      historyRes.rows,
      message
    );

    const botMsgRes = await pool.query(
      `INSERT INTO chat_messages (user_id, role, text) VALUES ($1, 'assistant', $2) RETURNING *`,
      [uid, replyText]
    );

    res.json({
      userMessage: {
        id: userMsgRes.rows[0].id,
        createdAt: new Date(userMsgRes.rows[0].created_at).getTime(),
        role: 'user',
        text: userMsgRes.rows[0].text
      },
      assistantMessage: {
        id: botMsgRes.rows[0].id,
        createdAt: new Date(botMsgRes.rows[0].created_at).getTime(),
        role: 'assistant',
        text: botMsgRes.rows[0].text
      }
    });
  } catch (err) {
    console.error('Chat error:', err);
    res.status(500).json({ error: normalizeAiError(err) });
  }
});

app.delete('/api/ai/chat', requireAuth, async (req: AuthedRequest, res) => {
  try {
    await pool.query('DELETE FROM chat_messages WHERE user_id = $1', [req.user!.userId]);
    res.json({ ok: true });
  } catch (err) {
    console.error('Clear chat error:', err);
    res.status(500).json({ error: 'No se pudo limpiar la conversación.' });
  }
});

// Clear user's progress history while preserving their account
app.delete('/api/account/history', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const uid = req.user!.userId;
    const photosRes = await pool.query<{ photos: { front?: string; side?: string; back?: string } }>(
      'SELECT photos FROM checkins WHERE user_id = $1',
      [uid]
    );

    await Promise.all([
      pool.query('DELETE FROM checkins WHERE user_id = $1', [uid]),
      pool.query('DELETE FROM ai_reports WHERE user_id = $1', [uid]),
      pool.query('DELETE FROM chat_messages WHERE user_id = $1', [uid]),
      pool.query('UPDATE users SET start_weight_kg = NULL WHERE id = $1', [uid])
    ]);

    for (const row of photosRes.rows) {
      await Promise.all([
        safeUnlink(row.photos?.front),
        safeUnlink(row.photos?.side),
        safeUnlink(row.photos?.back)
      ]);
    }

    res.json({ ok: true });
  } catch (err) {
    console.error('Clear history error:', err);
    res.status(500).json({ error: 'No se pudo borrar el historial.' });
  }
});

// Serve built PWA static files in production
if (fsSync.existsSync(config.clientDistDir)) {
  app.use(express.static(config.clientDistDir, { index: false }));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api/')) {
      next();
      return;
    }
    res.sendFile(path.join(config.clientDistDir, 'index.html'));
  });
}

async function start() {
  let retries = 10;
  while (retries > 0) {
    try {
      await initDatabase();
      break;
    } catch (err) {
      retries -= 1;
      console.warn(`Waiting for PostgreSQL... (${retries} retries left)`);
      if (retries === 0) throw err;
      await new Promise((r) => setTimeout(r, 2000));
    }
  }

  app.listen(config.port, '0.0.0.0', () => {
    console.log(`forma server listening on http://0.0.0.0:${config.port}`);
  });
}

start().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
