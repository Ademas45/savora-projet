import { db, reply, adminOnly } from './_shared.mjs';

export default async (request) => {
  if (request.method !== 'POST') return reply(405, { error: 'Méthode refusée' });
  const client = db();
  if (!(await adminOnly(request, client))) {
    return reply(403, { error: 'Réservé à l’administrateur principal' });
  }
  try {
    const body = await request.json().catch(() => ({}));
    const { email, role = 'manager' } = body || {};
    if (!/^\S+@\S+\.\S+$/.test(email || '')) return reply(400, { error: 'E-mail invalide' });
    if (!['manager', 'admin'].includes(role)) return reply(400, { error: 'Rôle invalide' });
    const { data, error } = await client.auth.admin.inviteUserByEmail(email, {
      redirectTo: `${process.env.SITE_URL}/connexion`,
    });
    if (error) throw error;
    const { error: profileError } = await client.from('profiles').upsert({ id: data.user.id, role });
    if (profileError) throw profileError;
    return reply(200, { sent: true, role });
  } catch (error) {
    return reply(400, { error: error?.message || 'Invitation impossible' });
  }
};
