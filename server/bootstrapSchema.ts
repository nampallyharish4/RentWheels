import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import {
  DEFAULT_CATALOG_VEHICLES,
  DEMO_OWNER_IDS,
} from '../src/data/defaultVehicles.ts';

export interface BootstrapResult {
  status:
    | 'applied_pg'
    | 'applied_api'
    | 'already_ready'
    | 'missing_credentials'
    | 'failed';
  method?: 'postgres' | 'management_api';
  message: string;
}

export interface BootstrapOptions {
  env?: Record<string, string | undefined>;
  sql?: string;
  executePgSql?: (connectionString: string, sql: string) => Promise<void>;
  fetchFn?: typeof fetch;
}

export function extractSupabaseProjectRef(
  supabaseUrl?: string
): string | null {
  if (!supabaseUrl) return null;
  try {
    const parsed = new URL(supabaseUrl.trim());
    const match = parsed.hostname.match(/^([a-z0-9-]+)\.supabase\.co$/i);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

export function resolveDbConnectionString(
  env: Record<string, string | undefined>
): string | null {
  const candidate = (env.SUPABASE_DB_URL || env.DATABASE_URL || '').trim();
  return candidate.length > 0 ? candidate : null;
}

function loadDefaultSchemaSql(): string {
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  const schemaPath = path.resolve(currentDir, '../supabase/schema.sql');
  return fs.readFileSync(schemaPath, 'utf8');
}

async function runPgQuery(connectionString: string, sql: string): Promise<void> {
  const isLocal =
    connectionString.includes('localhost') ||
    connectionString.includes('127.0.0.1');
  const client = new pg.Client({
    connectionString,
    ssl: isLocal ? false : { rejectUnauthorized: false },
  });
  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
}

export async function bootstrapSupabaseSchema(
  options: BootstrapOptions = {}
): Promise<BootstrapResult> {
  const env = options.env ?? process.env;
  const fetchFn = options.fetchFn ?? fetch;
  const executePgSql = options.executePgSql ?? runPgQuery;

  let sql: string;
  try {
    sql = options.sql ?? loadDefaultSchemaSql();
  } catch (err) {
    return {
      status: 'failed',
      message: `Failed to read supabase/schema.sql: ${(err as Error).message}`,
    };
  }

  const dbUrl = resolveDbConnectionString(env);
  if (dbUrl) {
    try {
      await executePgSql(dbUrl, sql);
      return {
        status: 'applied_pg',
        method: 'postgres',
        message: 'Supabase tables and policies verified/created via Postgres.',
      };
    } catch (err) {
      return {
        status: 'failed',
        method: 'postgres',
        message: `Postgres schema bootstrap failed: ${(err as Error).message}`,
      };
    }
  }

  const accessToken = (env.SUPABASE_ACCESS_TOKEN || '').trim();
  const supabaseUrl = (env.VITE_SUPABASE_URL || env.SUPABASE_URL || '').trim();
  const projectRef =
    (env.SUPABASE_PROJECT_REF || '').trim() ||
    extractSupabaseProjectRef(supabaseUrl);

  if (accessToken && projectRef) {
    try {
      const response = await fetchFn(
        `https://api.supabase.com/v1/projects/${projectRef}/database/query`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ query: sql }),
        }
      );

      if (!response.ok) {
        const text = await response.text();
        return {
          status: 'failed',
          method: 'management_api',
          message: `Supabase Management API returned HTTP ${response.status}: ${text}`,
        };
      }

      return {
        status: 'applied_api',
        method: 'management_api',
        message:
          'Supabase tables and policies verified/created via Management API.',
      };
    } catch (err) {
      return {
        status: 'failed',
        method: 'management_api',
        message: `Management API schema bootstrap failed: ${(err as Error).message}`,
      };
    }
  }

  const anonKey = (env.VITE_SUPABASE_ANON_KEY || env.SUPABASE_ANON_KEY || '').trim();
  if (supabaseUrl && anonKey) {
    try {
      const probe = await fetchFn(`${supabaseUrl}/rest/v1/vehicles?select=id&limit=1`, {
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${anonKey}`,
        },
      });
      if (probe.ok) {
        return {
          status: 'already_ready',
          message: 'Supabase tables are already present and accessible.',
        };
      }
    } catch {
      // Ignore network probe error and fall through to missing_credentials
    }
  }

  return {
    status: 'missing_credentials',
    message:
      'Set SUPABASE_DB_URL (or DATABASE_URL) or SUPABASE_ACCESS_TOKEN in server environment to auto-create Supabase tables on startup.',
  };
}

export interface AuthBootstrapResult {
  status: 'enabled_api' | 'confirmed_db' | 'skipped' | 'failed';
  message: string;
}

export async function bootstrapSupabaseAuth(
  options: BootstrapOptions = {}
): Promise<AuthBootstrapResult> {
  const env = options.env ?? process.env;
  const fetchFn = options.fetchFn ?? fetch;
  const executePgSql = options.executePgSql ?? runPgQuery;

  const accessToken = (env.SUPABASE_ACCESS_TOKEN || '').trim();
  const supabaseUrl = (env.VITE_SUPABASE_URL || env.SUPABASE_URL || '').trim();
  const projectRef =
    (env.SUPABASE_PROJECT_REF || '').trim() ||
    extractSupabaseProjectRef(supabaseUrl);

  let apiEnabled = false;
  if (accessToken && projectRef) {
    try {
      const response = await fetchFn(
        `https://api.supabase.com/v1/projects/${projectRef}/config/auth`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ mailer_autoconfirm: true }),
        }
      );
      if (response.ok) {
        apiEnabled = true;
      }
    } catch {
      // Fall through to DB check
    }
  }

  const dbUrl = resolveDbConnectionString(env);
  if (dbUrl) {
    try {
      await executePgSql(
        dbUrl,
        'UPDATE auth.users SET email_confirmed_at = COALESCE(email_confirmed_at, now()) WHERE email_confirmed_at IS NULL;'
      );
      return {
        status: apiEnabled ? 'enabled_api' : 'confirmed_db',
        message: apiEnabled
          ? 'Supabase email auto-confirm enabled and existing unconfirmed users confirmed.'
          : 'Confirmed any pending unconfirmed users via Postgres.',
      };
    } catch (err) {
      if (apiEnabled) {
        return {
          status: 'enabled_api',
          message: 'Supabase email auto-confirm enabled via Management API.',
        };
      }
      return {
        status: 'failed',
        message: `Auth bootstrap failed: ${(err as Error).message}`,
      };
    }
  }

  if (apiEnabled) {
    return {
      status: 'enabled_api',
      message: 'Supabase email auto-confirm enabled via Management API.',
    };
  }

  return {
    status: 'skipped',
    message:
      'Set SUPABASE_ACCESS_TOKEN to disable email confirmation rate limits automatically.',
  };
}

function escapeSqlLiteral(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

export function buildCatalogSeedSql(): string {
  const vehicleValues = DEFAULT_CATALOG_VEHICLES.map(
    (v) =>
      `(${escapeSqlLiteral(v.id)}, ${escapeSqlLiteral(v.make)}, ${escapeSqlLiteral(v.model)}, ${v.year}, ${v.dailyRate}, ${escapeSqlLiteral(v.category)}, ${escapeSqlLiteral(v.type)}, ${escapeSqlLiteral(v.description)}, ${escapeSqlLiteral(v.imageUrl)}, ${v.available ? 'true' : 'false'}, ${escapeSqlLiteral(v.ownerId)}, ${escapeSqlLiteral(v.location)}, ${escapeSqlLiteral(v.createdAt)}, ${escapeSqlLiteral(v.updatedAt)})`
  ).join(',\n  ');

  return `
INSERT INTO auth.users (
  id, instance_id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
SELECT
  v.id,
  '00000000-0000-0000-0000-000000000000'::uuid,
  'authenticated',
  'authenticated',
  v.email,
  now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  jsonb_build_object('full_name', v.full_name),
  now(),
  now()
FROM (
  VALUES
    (${escapeSqlLiteral(DEMO_OWNER_IDS.primary)}::uuid, 'owner@rentwheels.example', 'Demo Owner'),
    (${escapeSqlLiteral(DEMO_OWNER_IDS.partner)}::uuid, 'fleet@rentwheels.example', 'Fleet Partner')
) AS v(id, email, full_name)
WHERE NOT EXISTS (
  SELECT 1 FROM auth.users u WHERE u.id = v.id OR u.email = v.email
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.profiles (id, email, first_name, last_name, full_name, created_at, updated_at)
VALUES
  (${escapeSqlLiteral(DEMO_OWNER_IDS.primary)}::uuid, 'owner@rentwheels.example', 'Demo', 'Owner', 'Demo Owner', now(), now()),
  (${escapeSqlLiteral(DEMO_OWNER_IDS.partner)}::uuid, 'fleet@rentwheels.example', 'Fleet', 'Partner', 'Fleet Partner', now(), now())
ON CONFLICT (id) DO UPDATE
  SET first_name = COALESCE(public.profiles.first_name, EXCLUDED.first_name),
      last_name = COALESCE(public.profiles.last_name, EXCLUDED.last_name),
      full_name = COALESCE(NULLIF(public.profiles.full_name, ''), EXCLUDED.full_name);

INSERT INTO public.vehicles (
  id, make, model, year, daily_rate, category, type, description, image_url, available, owner_id, location, created_at, updated_at
)
VALUES
  ${vehicleValues}
ON CONFLICT (id) DO UPDATE
  SET image_url = EXCLUDED.image_url,
      updated_at = now()
  WHERE public.vehicles.image_url IS DISTINCT FROM EXCLUDED.image_url
    AND (
      public.vehicles.image_url IS NULL
      OR public.vehicles.image_url LIKE 'https://images.%'
      OR public.vehicles.image_url LIKE '/src/assets/%'
      OR public.vehicles.image_url LIKE '/assets/%'
    );
`.trim();
}

export interface CatalogSeedResult {
  status: 'seeded_pg' | 'seeded_api' | 'skipped' | 'failed';
  message: string;
}

export async function seedSupabaseCatalog(
  options: BootstrapOptions = {}
): Promise<CatalogSeedResult> {
  const env = options.env ?? process.env;
  const fetchFn = options.fetchFn ?? fetch;
  const executePgSql = options.executePgSql ?? runPgQuery;
  const sql = options.sql ?? buildCatalogSeedSql();

  const dbUrl = resolveDbConnectionString(env);
  if (dbUrl) {
    try {
      await executePgSql(dbUrl, sql);
      return {
        status: 'seeded_pg',
        message: 'Supabase default vehicle catalog verified/seeded via Postgres.',
      };
    } catch (err) {
      return {
        status: 'failed',
        message: `Catalog seed via Postgres failed: ${(err as Error).message}`,
      };
    }
  }

  const accessToken = (env.SUPABASE_ACCESS_TOKEN || '').trim();
  const supabaseUrl = (env.VITE_SUPABASE_URL || env.SUPABASE_URL || '').trim();
  const projectRef =
    (env.SUPABASE_PROJECT_REF || '').trim() ||
    extractSupabaseProjectRef(supabaseUrl);

  if (accessToken && projectRef) {
    try {
      const response = await fetchFn(
        `https://api.supabase.com/v1/projects/${projectRef}/database/query`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ query: sql }),
        }
      );

      if (!response.ok) {
        const text = await response.text();
        return {
          status: 'failed',
          message: `Catalog seed via Management API returned HTTP ${response.status}: ${text}`,
        };
      }

      return {
        status: 'seeded_api',
        message:
          'Supabase default vehicle catalog verified/seeded via Management API.',
      };
    } catch (err) {
      return {
        status: 'failed',
        message: `Catalog seed via Management API failed: ${(err as Error).message}`,
      };
    }
  }

  return {
    status: 'skipped',
    message:
      'Set SUPABASE_DB_URL or SUPABASE_ACCESS_TOKEN to seed catalog vehicles automatically.',
  };
}
