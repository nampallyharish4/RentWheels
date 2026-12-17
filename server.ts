import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import {
  bootstrapSupabaseSchema,
  bootstrapSupabaseAuth,
  seedSupabaseCatalog,
} from './server/bootstrapSchema.ts';
import { attachRealtimeHub } from './server/realtimeHub.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json());

  const bootstrapResult = await bootstrapSupabaseSchema();
  if (bootstrapResult.status === 'failed') {
    console.error('[backend]', bootstrapResult.message);
  } else {
    console.log('[backend]', bootstrapResult.message);
  }

  const catalogSeedResult = await seedSupabaseCatalog();
  if (catalogSeedResult.status === 'failed') {
    console.warn('[backend]', catalogSeedResult.message);
  } else {
    console.log('[backend]', catalogSeedResult.message);
  }

  const authBootstrapResult = await bootstrapSupabaseAuth();
  if (authBootstrapResult.status === 'failed') {
    console.warn('[backend]', authBootstrapResult.message);
  } else {
    console.log('[backend]', authBootstrapResult.message);
  }

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      supabaseSchema: bootstrapResult.status,
      message: bootstrapResult.message,
      catalogSeed: catalogSeedResult.status,
      catalogMessage: catalogSeedResult.message,
      supabaseAuth: authBootstrapResult.status,
      authMessage: authBootstrapResult.message,
    });
  });

  attachRealtimeHub(app, httpServer);

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`[backend] RentWheels server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[backend] Fatal startup error:', err);
  process.exit(1);
});
