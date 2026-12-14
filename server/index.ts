import fs from 'node:fs';
import path from 'node:path';
import { createDatabase } from './db.ts';
import { createApp } from './app.ts';

function loadDotEnv(): void {
  const envPath = path.resolve(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    const val = line.slice(eqIndex + 1).trim();
    if (process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

loadDotEnv();

const PORT = Number(process.env.PORT ?? 3001);
const DB_PATH = path.resolve(process.cwd(), process.env.DB_PATH ?? './data/ttj_nokis.db');
const TOKEN_SECRET =
  process.env.TOKEN_SECRET ?? 'qmu-ttj-nokis-hmac-sha256-secret-key-2026-fallback';
const TOKEN_TTL_SECONDS = Number(process.env.TOKEN_TTL_SECONDS ?? 28_800);

const db = createDatabase({
  dbPath: DB_PATH,
  adminUsername: process.env.ADMIN_USERNAME ?? 'komendant',
  adminPassword: process.env.ADMIN_INITIAL_PASSWORD ?? 'Qmu_Ttj_2026!',
  seedData: true,
});

const { app } = createApp({
  db,
  tokenSecret: TOKEN_SECRET,
  tokenTtlSeconds: TOKEN_TTL_SECONDS,
});

app.listen(PORT, '127.0.0.1', () => {
  console.log(`[TTJ-Nokis API] Server http://127.0.0.1:${PORT} adresinde iske tústi.`);
  console.log(`[TTJ-Nokis DB] SQLite (WAL): ${DB_PATH}`);
});
