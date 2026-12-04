import type { Order } from '../data';
import { readStored, STORAGE_KEYS } from '../lib/storage';

export type AccountSectionKey = 'overview' | 'purchases' | 'orders' | 'profile';

export type AccountSectionMeta = {
  key: AccountSectionKey;
  path: string;
  label: string;
  title: string;
};

export const ACCOUNT_SECTIONS: AccountSectionMeta[] = [
  { key: 'overview', path: '/compte', label: 'Vue d’ensemble', title: 'Vue d’ensemble' },
  { key: 'purchases', path: '/compte/achats', label: 'Mes achats', title: 'Mes achats' },
  { key: 'orders', path: '/compte/commandes', label: 'Mes commandes', title: 'Mes commandes' },
  { key: 'profile', path: '/compte/profil', label: 'Mon profil', title: 'Mon profil' },
];

/** Ancienne clé de démonstration, conservée uniquement pour la migration vers `savora-orders`. */
export const DEMO_ORDERS_STORAGE_KEY = 'damala-orders';

export function findAccountSection(pathname: string): AccountSectionMeta {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return ACCOUNT_SECTIONS.find(section => section.path === normalized) ?? ACCOUNT_SECTIONS[0];
}

/** Écarte les entrées corrompues du stockage local avant tout rendu. */
const isDemoOrder = (value: unknown): value is Order => {
  if (!value || typeof value !== 'object') return false;
  const order = value as Record<string, unknown>;
  return typeof order.id === 'string'
    && typeof order.date === 'string'
    && typeof order.total === 'number'
    && typeof order.payment === 'string'
    && typeof order.status === 'string'
    && Array.isArray(order.items)
    && order.items.every(item => typeof item === 'string');
};

export function readDemoOrders(): Order[] {
  const parsed = readStored<unknown>(STORAGE_KEYS.orders, [], DEMO_ORDERS_STORAGE_KEY);
  return Array.isArray(parsed) ? parsed.filter(isDemoOrder) : [];
}

export function formatMoney(value: number): string {
  return `${new Intl.NumberFormat('fr-FR').format(value)} FCFA`;
}
