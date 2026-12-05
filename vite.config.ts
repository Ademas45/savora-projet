import { defineConfig, loadEnv } from 'vite';
import type { Plugin, ViteDevServer } from 'vite';
import react from '@vitejs/plugin-react';
import { existsSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// Variables consommées par les fonctions Netlify. Elles restent côté serveur :
// seules les variables préfixées VITE_ sont exposées au navigateur par Vite.
const serverEnvKeys = [
  'SUPABASE_URL',
  'SUPABASE_SERVICE_ROLE_KEY',
  'SITE_URL',
  'FEDAPAY_ENV',
  'FEDAPAY_SECRET_KEY',
  'FEDAPAY_WEBHOOK_SECRET',
  'CF_ACCOUNT_ID',
  'CF_API_TOKEN',
  'CF_STREAM_CUSTOMER_CODE',
];

function readRequestBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolveBody, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > 1_000_000) {
        reject(new Error('Corps de requête trop volumineux'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolveBody(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function runFunction(
  file: string,
  req: IncomingMessage,
  res: ServerResponse,
  url: URL,
  server: ViteDevServer,
) {
  try {
    const body = await readRequestBody(req);
    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (Array.isArray(value)) headers.set(key, value.join(','));
      else if (typeof value === 'string') headers.set(key, value);
    }
    const method = req.method ?? 'GET';
    // Les fonctions suivent le contrat Netlify Functions v2 : Request en entrée,
    // Response en sortie. Le middleware reproduit ce contrat en local.
    const request = new Request(url, {
      method,
      headers,
      body: method === 'GET' || method === 'HEAD' ? undefined : body,
    });
    const module = await import(`${pathToFileURL(file).href}?t=${Date.now()}`);
    const result = await module.default(request);
    if (!(result instanceof Response)) {
      throw new Error('La fonction doit renvoyer une Response');
    }
    res.statusCode = result.status;
    result.headers.forEach((value, key) => res.setHeader(key, value));
    res.end(Buffer.from(await result.arrayBuffer()));
  } catch (error) {
    server.config.logger.error(
      `[netlify-functions-dev] ${error instanceof Error ? error.message : String(error)}`,
    );
    res.statusCode = 500;
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ error: 'Fonction locale indisponible' }));
  }
}

// En développement, Vite ne sert pas le dossier netlify/functions. Ce middleware
// exécute les fonctions avec la même forme d'événement que Netlify, afin que les
// téléchargements et paiements fonctionnent sur le serveur local.
function netlifyFunctionsDev(): Plugin {
  return {
    name: 'netlify-functions-dev',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/.netlify/functions', (req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://localhost');
        const name = url.pathname.replace(/^\/+|\/+$/g, '');
        if (!/^[a-z0-9-]+$/.test(name)) {
          next();
          return;
        }
        const file = resolve(process.cwd(), 'netlify', 'functions', `${name}.mjs`);
        if (!existsSync(file)) {
          next();
          return;
        }
        void runFunction(file, req, res, url, server);
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  for (const key of serverEnvKeys) {
    if (env[key] && !process.env[key]) process.env[key] = env[key];
  }

  return {
    plugins: [
      react(),
      netlifyFunctionsDev(),
      {
        name: 'admin-route-fallback',
        configureServer(server) {
          server.middlewares.use((req, _res, next) => {
            // Ne réécrire que l'entrée de la console, pas ses modules (/admin/main.tsx, /admin/AdminApp.tsx…).
            if (req.url && /^\/admin\/?(?:\?|$)/.test(req.url)) req.url = '/admin/index.html';
            next();
          });
        },
      },
    ],
    build: {
      rollupOptions: {
        input: {
          public: resolve(__dirname, 'index.html'),
          admin: resolve(__dirname, 'admin/index.html'),
        },
      },
    },
  };
});
