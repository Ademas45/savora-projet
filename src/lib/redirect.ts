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
 * Détermine la destination après connexion : la cible demandée prime sur le
 * rôle, à condition qu'elle appartienne à la liste blanche. Sans cible valide,
 * un administrateur ou manager rejoint la console, un client son espace.
 */
export function resolvePostLoginPath({
  redirect,
  role,
}: {
  redirect: string | null | undefined;
  role: string | null;
}): string {
  const safeRedirect = safeAccountRedirect(redirect);
  if (safeRedirect) return safeRedirect;
  if (isAdminRole(role)) return '/admin/';
  return '/compte';
}
