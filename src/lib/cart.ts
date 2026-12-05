import type { CartLine, Product } from '../data';

export const MAX_LINE_QUANTITY = 20;

/** Ajoute une unité au panier en fusionnant les lignes du même produit. */
export function addLine(cart: CartLine[], productId: string, quantity = 1): CartLine[] {
  if (!productId || !Number.isInteger(quantity) || quantity < 1) return cart;
  const existing = cart.find(line => line.productId === productId);
  if (existing) {
    return cart.map(line => line.productId === productId
      ? { ...line, quantity: Math.min(MAX_LINE_QUANTITY, line.quantity + quantity) }
      : line);
  }
  return [...cart, { productId, quantity: Math.min(MAX_LINE_QUANTITY, quantity) }];
}

/** Fixe la quantité d'une ligne ; une quantité inférieure à 1 supprime la ligne. */
export function setLineQuantity(cart: CartLine[], productId: string, quantity: number): CartLine[] {
  if (quantity < 1) return cart.filter(line => line.productId !== productId);
  return cart.map(line => line.productId === productId
    ? { ...line, quantity: Math.min(MAX_LINE_QUANTITY, Math.floor(quantity)) }
    : line);
}

export function cartCount(cart: CartLine[]): number {
  return cart.reduce((sum, line) => sum + line.quantity, 0);
}

/** Total local d'affichage. Le serveur recalcule toujours le montant facturé. */
export function cartTotal(cart: CartLine[], products: Product[]): number {
  return cart.reduce((sum, line) => {
    const product = products.find(item => item.id === line.productId);
    return product ? sum + product.price * line.quantity : sum;
  }, 0);
}
