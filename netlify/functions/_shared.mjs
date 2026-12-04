import { createClient } from '@supabase/supabase-js';

export const db = () =>
  createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });

export const reply = (statusCode, body) => ({
  statusCode,
  headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  body: JSON.stringify(body),
});

// Netlify transmet le corps en clair pour le JSON, mais peut l'encoder en base64
// selon le type de contenu. La signature FedaPay doit porter sur le corps brut.
export function rawBody(event) {
  const body = event.body || '';
  return event.isBase64Encoded ? Buffer.from(body, 'base64').toString('utf8') : body;
}

export async function userFrom(event, client) {
  const header = event.headers.authorization || event.headers.Authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const { data } = await client.auth.getUser(header.slice(7));
  return data.user || null;
}

export async function adminOnly(event, client) {
  const user = await userFrom(event, client);
  if (!user) return null;
  const { data } = await client.from('profiles').select('role').eq('id', user.id).maybeSingle();
  return data?.role === 'admin' ? user : null;
}
