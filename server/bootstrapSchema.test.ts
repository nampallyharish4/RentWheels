import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bootstrapSupabaseAuth,
  bootstrapSupabaseSchema,
  buildCatalogSeedSql,
  extractSupabaseProjectRef,
  resolveDbConnectionString,
  seedSupabaseCatalog,
} from './bootstrapSchema.ts';

test('extractSupabaseProjectRef extracts ref from valid Supabase URL', () => {
  assert.equal(
    extractSupabaseProjectRef('https://bhqagbdiznxruqunbalv.supabase.co'),
    'bhqagbdiznxruqunbalv'
  );
  assert.equal(extractSupabaseProjectRef('https://example.com'), null);
  assert.equal(extractSupabaseProjectRef(undefined), null);
});

test('resolveDbConnectionString prioritizes SUPABASE_DB_URL then DATABASE_URL', () => {
  assert.equal(
    resolveDbConnectionString({
      SUPABASE_DB_URL: 'postgres://user:pass@host:5432/db',
      DATABASE_URL: 'postgres://other',
    }),
    'postgres://user:pass@host:5432/db'
  );
  assert.equal(
    resolveDbConnectionString({
      DATABASE_URL: 'postgres://other',
    }),
    'postgres://other'
  );
  assert.equal(resolveDbConnectionString({}), null);
});

test('bootstrapSupabaseSchema executes SQL via Postgres when SUPABASE_DB_URL is set', async () => {
  let executedSql = '';
  let executedUrl = '';
  const result = await bootstrapSupabaseSchema({
    env: { SUPABASE_DB_URL: 'postgres://user:pass@db.example.com:5432/postgres' },
    sql: 'CREATE TABLE IF NOT EXISTS public.vehicles (id uuid);',
    executePgSql: async (url, sql) => {
      executedUrl = url;
      executedSql = sql;
    },
  });

  assert.equal(result.status, 'applied_pg');
  assert.equal(executedUrl, 'postgres://user:pass@db.example.com:5432/postgres');
  assert.equal(executedSql, 'CREATE TABLE IF NOT EXISTS public.vehicles (id uuid);');
});

test('bootstrapSupabaseSchema uses Supabase Management API when SUPABASE_ACCESS_TOKEN is set', async () => {
  let requestedUrl = '';
  const result = await bootstrapSupabaseSchema({
    env: {
      VITE_SUPABASE_URL: 'https://bhqagbdiznxruqunbalv.supabase.co',
      SUPABASE_ACCESS_TOKEN: 'sbp_test_token',
    },
    sql: 'SELECT 1;',
    fetchFn: (async (url: string) => {
      requestedUrl = url;
      return new Response('[]', { status: 200 });
    }) as typeof fetch,
  });

  assert.equal(result.status, 'applied_api');
  assert.equal(
    requestedUrl,
    'https://api.supabase.com/v1/projects/bhqagbdiznxruqunbalv/database/query'
  );
});

test('bootstrapSupabaseSchema reports already_ready when tables exist and no admin credentials are set', async () => {
  const result = await bootstrapSupabaseSchema({
    env: {
      VITE_SUPABASE_URL: 'https://bhqagbdiznxruqunbalv.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'sb_publishable_test',
    },
    sql: 'SELECT 1;',
    fetchFn: (async () => new Response('[]', { status: 200 })) as typeof fetch,
  });

  assert.equal(result.status, 'already_ready');
});

test('bootstrapSupabaseSchema reports missing_credentials when tables return 404 and no DB/token env is provided', async () => {
  const result = await bootstrapSupabaseSchema({
    env: {
      VITE_SUPABASE_URL: 'https://bhqagbdiznxruqunbalv.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'sb_publishable_test',
    },
    sql: 'SELECT 1;',
    fetchFn: (async () =>
      new Response('{"code":"PGRST205"}', { status: 404 })) as typeof fetch,
  });

  assert.equal(result.status, 'missing_credentials');
});

test('bootstrapSupabaseAuth enables mailer_autoconfirm when SUPABASE_ACCESS_TOKEN is set', async () => {
  let patchUrl = '';
  let patchBody = '';
  const result = await bootstrapSupabaseAuth({
    env: {
      VITE_SUPABASE_URL: 'https://bhqagbdiznxruqunbalv.supabase.co',
      SUPABASE_ACCESS_TOKEN: 'sbp_test',
    },
    fetchFn: (async (url: string, init?: RequestInit) => {
      patchUrl = url;
      patchBody = String(init?.body || '');
      return new Response('{}', { status: 200 });
    }) as typeof fetch,
  });

  assert.equal(result.status, 'enabled_api');
  assert.equal(
    patchUrl,
    'https://api.supabase.com/v1/projects/bhqagbdiznxruqunbalv/config/auth'
  );
  assert.match(patchBody, /mailer_autoconfirm.*true/);
});

test('bootstrapSupabaseAuth confirms pending users via Postgres when SUPABASE_DB_URL is set', async () => {
  let executedSql = '';
  const result = await bootstrapSupabaseAuth({
    env: {
      SUPABASE_DB_URL: 'postgres://user:pass@host:5432/db',
    },
    executePgSql: async (_url, sql) => {
      executedSql = sql;
    },
  });

  assert.equal(result.status, 'confirmed_db');
  assert.match(executedSql, /UPDATE auth\.users/);
});

test('buildCatalogSeedSql generates valid UUID seed statements for default fleet vehicles', () => {
  const sql = buildCatalogSeedSql();
  assert.match(sql, /00000000-0000-4000-8000-000000000101/);
  assert.match(sql, /00000000-0000-4000-8000-000000000104/);
  assert.match(sql, /Maruti Suzuki/);
  assert.match(sql, /\/images\/vehicles\/suzuki-swift\.jpg/);
  assert.doesNotMatch(sql, /'veh-4'/);
});

test('seedSupabaseCatalog executes catalog SQL via Postgres when SUPABASE_DB_URL is set', async () => {
  let executedSql = '';
  const result = await seedSupabaseCatalog({
    env: { SUPABASE_DB_URL: 'postgres://user:pass@host:5432/db' },
    executePgSql: async (_url, sql) => {
      executedSql = sql;
    },
  });

  assert.equal(result.status, 'seeded_pg');
  assert.match(executedSql, /INSERT INTO public\.vehicles/);
});
