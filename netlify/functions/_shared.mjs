import { createClient } from '@supabase/supabase-js';

export const db = () =>
  createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });

// Netlify Functions v2 : le handler reçoit une Request web et doit renvoyer
// une Response. Toute réponse JSON passe par ce helper.
export const reply = (statusCode, body) =>
  new Response(JSON.stringify(body), {
    status: statusCode,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });

export async function userFrom(request, client) {
  const header = request.headers.get('authorization') || '';
  if (!header.startsWith('Bearer ')) return null;
  const { data } = await client.auth.getUser(header.slice(7));
  return data.user || null;
}

export async function adminOnly(request, client) {
  const user = await userFrom(request, client);
  if (!user) return null;
  const { data } = await client.from('profiles').select('role').eq('id', user.id).maybeSingle();
  return data?.role === 'admin' ? user : null;
}

// Le staff (admin ou manager) peut contrôler un contenu, y compris un brouillon.
export async function isStaff(client, userId) {
  if (!userId) return false;
  const { data } = await client.from('profiles').select('role').eq('id', userId).maybeSingle();
  return data?.role === 'admin' || data?.role === 'manager';
}
