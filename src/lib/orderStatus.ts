export type OrderStatus = 'pending' | 'paid' | 'failed' | 'cancelled' | 'refunded';

/**
 * Une commande ne peut être validée ou annulée manuellement que tant que le
 * paiement n'a pas abouti. Une commande payée, annulée ou remboursée est
 * finale : ses droits d'accès ne doivent plus être modifiés par erreur.
 */
export function canAdminActOnOrder(status: string): boolean {
  return status === 'pending' || status === 'failed';
}

export function orderStatusLabel(status: string): string {
  switch (status) {
    case 'paid': return 'Payée';
    case 'pending': return 'En attente';
    case 'cancelled': return 'Annulée';
    case 'failed': return 'Échouée';
    case 'refunded': return 'Remboursée';
    default: return status;
  }
}
