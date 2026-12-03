import { describe, expect, it } from 'vitest';
import { slugify } from './slug';

describe('slugify', () => {
  it('retire les accents et normalise les séparateurs', () => {
    expect(slugify('Gâteau de fête sur mesure')).toBe('gateau-de-fete-sur-mesure');
  });

  it('supprime les séparateurs en début et fin', () => {
    expect(slugify('  --Tarte aux fruits frais--  ')).toBe('tarte-aux-fruits-frais');
  });

  it('retourne une chaîne vide pour un titre sans caractère ASCII', () => {
    expect(slugify('★★★')).toBe('');
  });
});
