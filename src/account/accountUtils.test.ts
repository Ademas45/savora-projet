import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Order } from '../data';
import { ACCOUNT_REDIRECT_PATHS } from '../lib/redirect';
import {
  ACCOUNT_SECTIONS,
  DEMO_ORDERS_STORAGE_KEY,
  findAccountSection,
  formatMoney,
  readDemoOrders,
} from './accountUtils';

/**
 * Intl produit des espaces insecables (U+202F ou U+00A0 selon ICU) comme
 * separateur de milliers : on les normalise pour un test stable.
 */
const normalizeSpaces = (value: string) => value.replace(/\s/g, ' ');

function createStorageMock(initial: Record<string, string> = {}): Storage {
  const store = new Map(Object.entries(initial));
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

function installStorage(initial: Record<string, string> = {}): Storage {
  const storage = createStorageMock(initial);
  vi.stubGlobal('localStorage', storage);
  return storage;
}

const demoOrders: Order[] = [
  {
    id: 'cmd-001',
    date: '2026-01-15T10:00:00.000Z',
    total: 15000,
    items: ['Tarte citron'],
    payment: 'Mobile Money',
    status: 'livree',
  },
  {
    id: 'cmd-002',
    date: '2026-02-02T09:30:00.000Z',
    total: 6500,
    items: ['E-book tartes'],
    payment: 'Carte bancaire',
    status: 'payee',
  },
];

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ACCOUNT_SECTIONS', () => {
  it('ACCOUNT_SECTIONS_cinq_sections_cles_et_chemins_uniques', () => {
    expect(ACCOUNT_SECTIONS).toHaveLength(5);
    expect(new Set(ACCOUNT_SECTIONS.map(section => section.key)).size).toBe(5);
    expect(new Set(ACCOUNT_SECTIONS.map(section => section.path)).size).toBe(5);
    expect(ACCOUNT_SECTIONS[0].path).toBe('/compte');
  });

  it('ACCOUNT_REDIRECT_PATHS_liste_blanche_exacte_alignee_sur_les_sections', () => {
    expect([...ACCOUNT_REDIRECT_PATHS]).toEqual([
      '/compte',
      '/compte/achats',
      '/compte/formations',
      '/compte/commandes',
      '/compte/profil',
    ]);
    expect(ACCOUNT_SECTIONS.map(section => section.path)).toEqual([...ACCOUNT_REDIRECT_PATHS]);
  });
});

describe('findAccountSection', () => {
  it('findAccountSection_chemin_exact_retourne_la_section', () => {
    for (const section of ACCOUNT_SECTIONS) {
      expect(findAccountSection(section.path)).toBe(section);
    }
  });

  it('findAccountSection_slash_final_retourne_la_section', () => {
    expect(findAccountSection('/compte/')).toBe(ACCOUNT_SECTIONS[0]);
    expect(findAccountSection('/compte/achats/')).toBe(ACCOUNT_SECTIONS[1]);
    expect(findAccountSection('/compte/profil///')).toBe(ACCOUNT_SECTIONS[4]);
  });

  it('findAccountSection_sous_route_du_lecteur_retourne_mes_formations', () => {
    const formations = ACCOUNT_SECTIONS.find(section => section.key === 'formations');
    expect(findAccountSection('/compte/formations/23eaea43-6ef2-46a4-bcae-01c2a08a93f0')).toBe(formations);
  });

  it('findAccountSection_route_inconnue_retourne_vue_ensemble', () => {
    expect(findAccountSection('/compte/inconnu')).toBe(ACCOUNT_SECTIONS[0]);
    expect(findAccountSection('/compte/achats/archive')).toBe(ACCOUNT_SECTIONS[0]);
    expect(findAccountSection('/admin/')).toBe(ACCOUNT_SECTIONS[0]);
    expect(findAccountSection('/')).toBe(ACCOUNT_SECTIONS[0]);
    expect(findAccountSection('')).toBe(ACCOUNT_SECTIONS[0]);
  });

  it('findAccountSection_casse_alteree_retourne_vue_ensemble', () => {
    expect(findAccountSection('/COMPTE')).toBe(ACCOUNT_SECTIONS[0]);
    expect(findAccountSection('/Compte/Achats')).toBe(ACCOUNT_SECTIONS[0]);
  });
});

describe('formatMoney', () => {
  it('formatMoney_zero_retourne_0_fcfa', () => {
    expect(formatMoney(0)).toBe('0 FCFA');
  });

  it('formatMoney_millier_groupe_retourne_suffixe_fcfa', () => {
    expect(normalizeSpaces(formatMoney(1500))).toBe('1 500 FCFA');
  });

  it('formatMoney_millions_groupes_retournent_suffixe_fcfa', () => {
    expect(normalizeSpaces(formatMoney(1000000))).toBe('1 000 000 FCFA');
  });

  it('formatMoney_decimal_conserve_virgule_francaise', () => {
    expect(normalizeSpaces(formatMoney(1234.56))).toBe('1 234,56 FCFA');
  });

  it('formatMoney_negatif_conserve_le_signe', () => {
    expect(normalizeSpaces(formatMoney(-500))).toBe('-500 FCFA');
  });
});

describe('readDemoOrders', () => {
  it('readDemoOrders_localStorage_indisponible_retourne_tableau_vide', () => {
    // Environnement Vitest node : aucun localStorage global, readStored retombe sur [].
    expect(readDemoOrders()).toEqual([]);
  });

  it('readDemoOrders_cle_absente_retourne_tableau_vide', () => {
    installStorage();
    expect(readDemoOrders()).toEqual([]);
  });

  it('readDemoOrders_cle_vide_retourne_tableau_vide', () => {
    installStorage({ 'savora-orders': '' });
    expect(readDemoOrders()).toEqual([]);
    installStorage({ [DEMO_ORDERS_STORAGE_KEY]: '' });
    expect(readDemoOrders()).toEqual([]);
  });

  it('readDemoOrders_json_valide_retourne_les_commandes', () => {
    installStorage({ [DEMO_ORDERS_STORAGE_KEY]: JSON.stringify(demoOrders) });
    expect(readDemoOrders()).toEqual(demoOrders);
  });

  it('readDemoOrders_savora_orders_seul_retourne_les_commandes', () => {
    installStorage({ 'savora-orders': JSON.stringify(demoOrders) });
    expect(readDemoOrders()).toEqual(demoOrders);
  });

  it('readDemoOrders_damala_orders_migre_vers_savora_orders', () => {
    const legacy = JSON.stringify(demoOrders);
    const storage = installStorage({ [DEMO_ORDERS_STORAGE_KEY]: legacy });

    expect(readDemoOrders()).toEqual(demoOrders);
    expect(storage.getItem('savora-orders')).toBe(legacy);
    expect(storage.getItem(DEMO_ORDERS_STORAGE_KEY)).toBeNull();
  });

  it('readDemoOrders_les_deux_cles_savora_orders_gagne', () => {
    const current = JSON.stringify([demoOrders[1]]);
    const legacy = JSON.stringify([demoOrders[0]]);
    const storage = installStorage({
      'savora-orders': current,
      [DEMO_ORDERS_STORAGE_KEY]: legacy,
    });

    expect(readDemoOrders()).toEqual([demoOrders[1]]);
    expect(storage.getItem('savora-orders')).toBe(current);
    expect(storage.getItem(DEMO_ORDERS_STORAGE_KEY)).toBe(legacy);
  });

  it('readDemoOrders_racine_non_tableau_retourne_tableau_vide', () => {
    const invalidRoots: unknown[] = [null, { id: 'cmd-001' }, 'commande', 42];
    for (const root of invalidRoots) {
      installStorage({ 'savora-orders': JSON.stringify(root) });
      expect(readDemoOrders()).toEqual([]);
    }
  });

  it('readDemoOrders_tableau_mixte_ne_garde_que_les_commandes_valides', () => {
    const mixed: unknown[] = [
      demoOrders[0],
      null,
      {},
      { ...demoOrders[0], id: 7 },
      { ...demoOrders[0], date: null },
      { ...demoOrders[0], items: 'Tarte citron' },
      { ...demoOrders[0], items: ['Tarte citron', 42] },
      { ...demoOrders[0], total: '15000' },
      { ...demoOrders[0], payment: 42 },
      { ...demoOrders[0], status: undefined },
      demoOrders[1],
    ];
    installStorage({ 'savora-orders': JSON.stringify(mixed) });

    expect(readDemoOrders()).toEqual([demoOrders[0], demoOrders[1]]);
  });

  it('readDemoOrders_tableau_entierement_invalide_retourne_tableau_vide', () => {
    const invalid: unknown[] = [
      null,
      {},
      'commande',
      42,
      { ...demoOrders[0], total: '15000' },
      { ...demoOrders[0], items: [1, 2] },
      { ...demoOrders[0], status: undefined },
    ];
    installStorage({ 'savora-orders': '[]' });
    expect(readDemoOrders()).toEqual([]);
    installStorage({ 'savora-orders': JSON.stringify(invalid) });
    expect(readDemoOrders()).toEqual([]);
  });

  it('readDemoOrders_json_invalide_retourne_tableau_vide', () => {
    installStorage({ 'savora-orders': '{"id":"cmd-001",' });
    expect(readDemoOrders()).toEqual([]);
    installStorage({ [DEMO_ORDERS_STORAGE_KEY]: '{"id":"cmd-001",' });
    expect(readDemoOrders()).toEqual([]);
  });

  it('readDemoOrders_getItem_leve_une_exception_retourne_tableau_vide', () => {
    vi.stubGlobal('localStorage', {
      ...createStorageMock(),
      getItem() {
        throw new Error('SecurityError');
      },
    });
    expect(readDemoOrders()).toEqual([]);
  });

  it('DEMO_ORDERS_STORAGE_KEY_conserve_la_cle_historique', () => {
    expect(DEMO_ORDERS_STORAGE_KEY).toBe('damala-orders');
  });
});