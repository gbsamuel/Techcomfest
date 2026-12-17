import fs from 'node:fs';
import path from 'node:path';
import type { UserRole } from '@narik-waras/models';

export const LOCAL_SESSION_COOKIE = 'nw_local_session';

export interface LocalProfile {
  id: string;
  email: string;
  role: UserRole;
  display_name: string;
  is_demo: boolean;
  created_at: string;
}

interface LocalDevDatabase {
  profiles: LocalProfile[];
}

const DB_DIR = path.join(process.cwd(), '.local-db');
const DB_FILE = path.join(DB_DIR, 'dev-db.json');

const SEED_PROFILES: LocalProfile[] = [
  {
    id: 'local-demo-driver',
    email: 'demo-pengemudi@narikwaras.example',
    role: 'driver',
    display_name: 'Pak Budi (Contoh)',
    is_demo: true,
    created_at: '2026-12-06T00:00:00.000Z',
  },
  {
    id: 'local-demo-organizer',
    email: 'demo-pengurus@narikwaras.example',
    role: 'organizer',
    display_name: 'Mas Joko (Contoh)',
    is_demo: true,
    created_at: '2026-12-06T00:00:00.000Z',
  },
];

export function isSupabaseConfigured(): boolean {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon =
    process.env.SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(url && anon);
}

/**
 * Mode demo aktif selama env Supabase belum diisi (development maupun deploy, mis. Vercel).
 * Di development profil disimpan di .local-db/; di deploy cukup profil contoh di memori,
 * karena sistem file server tidak bisa ditulis. Data harian pengguna tetap di browser (localStorage).
 * Begitu env Supabase diisi, mode ini mati sendiri dan login Supabase yang dipakai.
 */
export function isLocalDevDbActive(): boolean {
  return !isSupabaseConfigured();
}

function readOrInitDb(): LocalDevDatabase {
  if (process.env.NODE_ENV !== 'development') {
    return { profiles: SEED_PROFILES };
  }
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }

  if (!fs.existsSync(DB_FILE)) {
    const initial: LocalDevDatabase = { profiles: SEED_PROFILES };
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }

  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as LocalDevDatabase;
    if (!Array.isArray(parsed.profiles) || parsed.profiles.length === 0) {
      const initial: LocalDevDatabase = { profiles: SEED_PROFILES };
      fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf8');
      return initial;
    }
    return parsed;
  } catch {
    const initial: LocalDevDatabase = { profiles: SEED_PROFILES };
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
}

export function getLocalDemoProfile(role: UserRole): LocalProfile {
  const db = readOrInitDb();
  const targetId =
    role === 'organizer' ? 'local-demo-organizer' : 'local-demo-driver';
  const found = db.profiles.find((p) => p.id === targetId);
  if (found) return found;
  return SEED_PROFILES.find((p) => p.id === targetId) ?? SEED_PROFILES[0];
}

export function getLocalProfileById(id: string | undefined): LocalProfile | null {
  if (!id) return null;
  const db = readOrInitDb();
  return db.profiles.find((p) => p.id === id) ?? null;
}
