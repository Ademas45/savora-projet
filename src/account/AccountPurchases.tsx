import { useState } from 'react';
import { ArrowDown, ArrowRight, BookOpen, LockKeyhole } from 'lucide-react';
import { Link, useOutletContext } from 'react-router-dom';
import { slugify } from '../lib/slug';
import { AccountError, AccountLoading } from './AccountShell';
import type { AccountData } from './useAccountData';

export function AccountPurchases() {
  const account = useOutletContext<AccountData>();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');

  const handleDownload = async (productId: string, title: string) => {
    setBusyId(productId);
    setFeedback('');
    const error = await account.downloadItem(productId, title);
    setBusyId(null);
    if (error) setFeedback(error);
  };

  return <>
    <header className="account-section-head">
      <span className="eyebrow">VOS CONTENUS</span>
      <h1 tabIndex={-1}>Mes achats</h1>
      <p>Formations et e-books débloqués après confirmation du paiement.</p>
    </header>

    {account.itemsState === 'loading'
      ? <AccountLoading label="Chargement de vos achats…"/>
      : account.itemsState === 'error'
        ? <AccountError message="Vos achats n’ont pas pu être chargés." onRetry={account.retryItems}/>
        : account.items.length
          ? <div className="account-purchases">
            {account.items.map(item => <article className="account-row" key={`${item.order_id}-${item.product_id}`}>
              <BookOpen size={20}/>
              <div>
                <b>{item.product_title}</b>
                <small>{item.product_type === 'ebook' ? 'E-book · Paiement confirmé' : 'Formation · Accès illimité'}</small>
              </div>
              {item.product_type === 'ebook'
                ? <button
                  type="button"
                  className="button button-outline"
                  disabled={busyId === item.product_id}
                  onClick={() => void handleDownload(item.product_id, item.product_title)}
                >
                  <ArrowDown size={15}/> {busyId === item.product_id ? 'Préparation…' : 'Télécharger'}
                </button>
                : <Link to={`/formation/${slugify(item.product_title)}`} className="button button-outline">Continuer <ArrowRight size={15}/></Link>}
            </article>)}
          </div>
          : <p className="account-empty"><LockKeyhole size={17}/> Aucun achat confirmé n’est associé à ce compte. Une commande en attente de paiement ne débloque pas encore ses contenus.</p>}

    {feedback && <p className="account-alert" role="alert">{feedback}</p>}
  </>;
}
