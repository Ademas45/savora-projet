import { isAdminRole } from './auth';

/**
 * Liste blanche exacte des cibles autorisées après connexion.
 * Aucun préfixe, aucun paramètre, aucune casse alternative : la comparaison
 * est stricte pour fermer toute redirection ouverte.
 */
export const ACCOUNT_REDIRECT_PATHS = [
  '/compte',
  '/compte/achats',
  '/compte/commandes',
  '/compte/profil',
] as const;

export type AccountRedirectPath = (typeof ACCOUNT_REDIRECT_PATHS)[number];

export function safeAccountRedirect(value: string | null | undefined): AccountRedirectPath | null {
  if (!value) return null;
  const isAllowed = (ACCOUNT_REDIRECT_PATHS as readonly string[]).includes(value);
  return isAllowed ? (value as AccountRedirectPath) : null;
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
