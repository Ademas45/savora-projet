import { describe, expect, it } from 'vitest';
import { MINIMUM_PASSWORD_LENGTH, PASSWORD_MINIMUM_MESSAGE, isPasswordLongEnough } from './password';

describe('password', () => {
  it('minimumPasswordLength_vaut_8', () => {
    expect(MINIMUM_PASSWORD_LENGTH).toBe(8);
  });

  it('isPasswordLongEnough_moins_de_8_caracteres_retourne_false', () => {
    expect(isPasswordLongEnough('1234567')).toBe(false);
  });

  it('isPasswordLongEnough_8_caracteres_retourne_true', () => {
    expect(isPasswordLongEnough('12345678')).toBe(true);
  });

  it('isPasswordLongEnough_plus_de_8_caracteres_retourne_true', () => {
    expect(isPasswordLongEnough('123456789')).toBe(true);
  });

  it('isPasswordLongEnough_chaine_vide_retourne_false', () => {
    expect(isPasswordLongEnough('')).toBe(false);
  });

  it('passwordMinimumMessage_contient_la_longueur_minimale', () => {
    expect(PASSWORD_MINIMUM_MESSAGE).toContain('8');
    expect(PASSWORD_MINIMUM_MESSAGE).toContain('caractères');
  });
});
