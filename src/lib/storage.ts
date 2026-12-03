export const STORAGE_KEYS = {
  products: 'savora-products',
  cart: 'savora-cart',
  orders: 'savora-orders',
  stories: 'savora-stories',
} as const;

/**
 * Lit une valeur JSON. Si la nouvelle clé est absente, migre une ancienne clé
 * (préfixe damala) puis la supprime, sans jamais faire échouer le rendu.
 */
export function readStored<T>(key: string, fallback: T, legacyKey?: string): T {
  try {
    const current = localStorage.getItem(key);
    if (current) return JSON.parse(current) as T;
    if (legacyKey) {
      const legacy = localStorage.getItem(legacyKey);
      if (legacy) {
        const parsed = JSON.parse(legacy) as T;
        localStorage.setItem(key, legacy);
        localStorage.removeItem(legacyKey);
        return parsed;
      }
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export function writeStored(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Stockage plein ou navigation privée : l'application reste utilisable en mémoire.
  }
}
