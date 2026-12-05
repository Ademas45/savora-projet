import { describe, expect, it } from 'vitest';
import { addLine, cartCount, cartTotal, MAX_LINE_QUANTITY, setLineQuantity } from './cart';
import type { Product } from '../data';

const product = (id: string, price: number): Product => ({
  id,
  slug: id,
  title: id,
  category: 'Pâtisserie',
  price,
  image: '',
  description: '',
});

describe('addLine', () => {
  it('ajoute une nouvelle ligne', () => {
    expect(addLine([], 'a')).toEqual([{ productId: 'a', quantity: 1 }]);
  });

  it('fusionne les lignes du même produit', () => {
    expect(addLine([{ productId: 'a', quantity: 2 }], 'a')).toEqual([{ productId: 'a', quantity: 3 }]);
  });

  it('borne la quantité à la limite serveur', () => {
    expect(addLine([{ productId: 'a', quantity: MAX_LINE_QUANTITY }], 'a')).toEqual([
      { productId: 'a', quantity: MAX_LINE_QUANTITY },
    ]);
  });

  it('ignore un identifiant vide ou une quantité invalide', () => {
    expect(addLine([], '')).toEqual([]);
    expect(addLine([], 'a', 0)).toEqual([]);
  });
});

describe('setLineQuantity', () => {
  it('supprime la ligne quand la quantité passe sous 1', () => {
    expect(setLineQuantity([{ productId: 'a', quantity: 2 }], 'a', 0)).toEqual([]);
  });

  it('borne la quantité à la limite serveur', () => {
    expect(setLineQuantity([{ productId: 'a', quantity: 2 }], 'a', 99)).toEqual([
      { productId: 'a', quantity: MAX_LINE_QUANTITY },
    ]);
  });
});

describe('cartCount et cartTotal', () => {
  const products = [product('a', 1000), product('b', 2500)];

  it('compte les unités, pas les lignes', () => {
    expect(cartCount([{ productId: 'a', quantity: 2 }, { productId: 'b', quantity: 1 }])).toBe(3);
  });

  it('calcule le total des produits connus', () => {
    expect(cartTotal([{ productId: 'a', quantity: 2 }, { productId: 'b', quantity: 1 }], products)).toBe(4500);
  });

  it('ignore les produits absents du catalogue', () => {
    expect(cartTotal([{ productId: 'inconnu', quantity: 2 }], products)).toBe(0);
  });
});
