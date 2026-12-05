import { describe, expect, it } from 'vitest';
import { canAdminActOnOrder, orderStatusLabel } from './orderStatus';

describe('canAdminActOnOrder', () => {
  it('canAdminActOnOrder_pending_autorise', () => {
    expect(canAdminActOnOrder('pending')).toBe(true);
  });

  it('canAdminActOnOrder_failed_autorise', () => {
    expect(canAdminActOnOrder('failed')).toBe(true);
  });

  it('canAdminActOnOrder_paid_refuse', () => {
    expect(canAdminActOnOrder('paid')).toBe(false);
  });

  it('canAdminActOnOrder_cancelled_refuse', () => {
    expect(canAdminActOnOrder('cancelled')).toBe(false);
  });

  it('canAdminActOnOrder_refunded_refuse', () => {
    expect(canAdminActOnOrder('refunded')).toBe(false);
  });
});

describe('orderStatusLabel', () => {
  it('orderStatusLabel_retourne_les_libelles_francais', () => {
    expect(orderStatusLabel('pending')).toBe('En attente');
    expect(orderStatusLabel('paid')).toBe('Payée');
    expect(orderStatusLabel('failed')).toBe('Échouée');
    expect(orderStatusLabel('cancelled')).toBe('Annulée');
    expect(orderStatusLabel('refunded')).toBe('Remboursée');
  });

  it('orderStatusLabel_statut_inconnu_retourne_la_valeur', () => {
    expect(orderStatusLabel('other')).toBe('other');
  });
});
