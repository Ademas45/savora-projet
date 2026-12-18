import { Package } from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import { useSiteSettings } from '../lib/siteSettingsContext';
import { formatMoney } from './accountUtils';
import { AccountError, AccountLoading } from './AccountShell';
import type { AccountData } from './useAccountData';

const STATUS_LABELS: Record<string, string> = {
  paid: 'Payée',
  pending: 'En attente de paiement',
  failed: 'Échouée',
  cancelled: 'Annulée',
  refunded: 'Remboursée',
};

export function AccountOrders() {
  const account = useOutletContext<AccountData>();
  const { business_name } = useSiteSettings();

  return <>
    <header className="account-section-head">
      <span className="eyebrow">VOS COMMANDES</span>
      <h1 tabIndex={-1}>Mes commandes</h1>
      <p>Les commandes enregistrées sur votre compte {business_name}.</p>
    </header>

    {!account.demoMode && (account.ordersState === 'loading'
      ? <AccountLoading label="Chargement de vos commandes…"/>
      : account.ordersState === 'error'
        ? <AccountError message="Vos commandes n’ont pas pu être chargées." onRetry={account.retryOrders}/>
        : account.orders.length
          ? <div className="account-purchases">
            {account.orders.map(order => <article className="account-row" key={order.id}>
              <Package size={20}/>
              <div>
                <b>{order.order_items.map(item => `${item.quantity} × ${item.title_snapshot}`).join(', ')}</b>
                <small>{new Date(order.created_at).toLocaleString('fr-FR')}</small>
              </div>
              <span className="account-status">{STATUS_LABELS[order.status] ?? order.status}</span>
              <span className="account-amount">{formatMoney(order.amount_xof)}</span>
            </article>)}
          </div>
          : <p className="account-empty"><Package size={17}/> Aucune commande pour le moment. Vos commandes apparaîtront ici.</p>)}

    {account.demoMode && <>
      <h2>Commandes de démonstration</h2>
      <p className="account-note">Ces commandes sont enregistrées uniquement sur cet appareil, sans paiement réel.</p>
      {account.demoOrders.length
        ? <div className="account-purchases">
          {account.demoOrders.map(order => <article className="account-row" key={order.id}>
            <Package size={20}/>
            <div>
              <b>{order.items.join(', ')}</b>
              <small>{new Date(order.date).toLocaleString('fr-FR')} · {order.payment}</small>
            </div>
            <span className="account-amount">{formatMoney(order.total)}</span>
          </article>)}
        </div>
        : <p className="account-empty"><Package size={17}/> Aucune commande de démonstration pour le moment.</p>}
    </>}
  </>;
}
