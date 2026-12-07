import { isAdminRole } from './auth';

/**
 * Liste blanche des cibles autorisées après connexion.
 * Les rubriques sont comparées exactement ; seul le lecteur de cours accepte
 * un identifiant de formation UUID, contrôlé par un motif strict.
 */
export const ACCOUNT_REDIRECT_PATHS = [
  '/compte',
  '/compte/achats',
  '/compte/formations',
  '/compte/commandes',
  '/compte/profil',
] as const;

export type AccountRedirectPath = (typeof ACCOUNT_REDIRECT_PATHS)[number];

const COURSE_PLAYER_PATTERN =
  /^\/compte\/formations\/[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export function safeAccountRedirect(value: string | null | undefined): string | null {
  if (!value) return null;
  if ((ACCOUNT_REDIRECT_PATHS as readonly string[]).includes(value)) return value;
  if (COURSE_PLAYER_PATTERN.test(value)) return value;
  return null;
}

/**
 * Détermine la destination après connexion. Un administrateur ou manager
 * rejoint toujours la console : sinon une déconnexion depuis l'espace client
 * laisse `redirect=/compte` dans l'URL et renvoie l'admin dans l'espace client
 * à la reconnexion. Un client suit la cible demandée si elle appartient à la
 * liste blanche, sinon son espace.
 */
export function resolvePostLoginPath({
  redirect,
  role,
}: {
  redirect: string | null | undefined;
  role: string | null;
}): string {
  if (isAdminRole(role)) return '/admin/';
  const safeRedirect = safeAccountRedirect(redirect);
  if (safeRedirect) return safeRedirect;
  return '/compte';
}
