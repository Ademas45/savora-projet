/**
 * Politique de mot de passe du projet. La longueur minimale est appliquée
 * côté application avant l’envoi à Supabase ; le projet Supabase doit être
 * aligné (longueur minimale 8, aucune composition obligatoire).
 */
export const MINIMUM_PASSWORD_LENGTH = 8;

export const PASSWORD_MINIMUM_MESSAGE = `Le mot de passe doit contenir au moins ${MINIMUM_PASSWORD_LENGTH} caractères.`;

export function isPasswordLongEnough(password: string): boolean {
  return password.length >= MINIMUM_PASSWORD_LENGTH;
}
