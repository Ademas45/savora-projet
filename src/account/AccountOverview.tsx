import { ArrowRight, BookOpen } from 'lucide-react';
import { Link, useOutletContext } from 'react-router-dom';
import { lessonProgressPercent } from '../lib/course';
import { AccountError, AccountLoading } from './AccountShell';
import type { AccountData } from './useAccountData';

const labelFor = (value: string, singular: string, plural: string) => (value === '1' ? singular : plural);

export function AccountOverview() {
  const account = useOutletContext<AccountData>();
  const formations = account.items.filter(item => item.product_type === 'formation');
  const ebooks = account.items.filter(item => item.product_type === 'ebook');
  const orderCount = account.demoMode ? account.demoOrders.length : account.orders.length;
  const stats = [
    { label: labelFor(String(orderCount), 'commande', 'commandes'), value: account.ordersState === 'ready' ? String(orderCount) : '—' },
    { label: labelFor(String(formations.length), 'formation', 'formations'), value: account.itemsState === 'ready' ? String(formations.length) : '—' },
    { label: labelFor(String(ebooks.length), 'e-book', 'e-books'), value: account.itemsState === 'ready' ? String(ebooks.length) : '—' },
  ];

  return <>
    <header className="account-section-head">
      <span className="eyebrow">ESPACE CLIENT</span>
      <h1 tabIndex={-1}>Vue d’ensemble</h1>
      <p>{account.displayName
        ? `Bonjour ${account.displayName}. Retrouvez ici vos commandes et vos contenus.`
        : 'Retrouvez ici vos commandes, vos formations et vos e-books.'}</p>
    </header>

    <div className="account-stats">
      {stats.map(stat => <div key={stat.label}><b>{stat.value}</b><span>{stat.label}</span></div>)}
    </div>

    <h2>Reprendre là où vous en étiez</h2>
    {account.itemsState === 'loading'
      ? <AccountLoading label="Chargement de vos formations…"/>
      : account.itemsState === 'error'
        ? <AccountError message="Vos formations n’ont pas pu être chargées." onRetry={account.retryItems}/>
        : formations.length
          ? <div className="account-purchases">
            {formations.map(item => {
              const itemProgress = account.progress[item.product_id];
              const percent = itemProgress ? lessonProgressPercent(itemProgress.completed, itemProgress.total) : 0;
              return <article className="account-row" key={item.product_id}>
                <BookOpen size={20}/>
                <div>
                  <b>{item.product_title}</b>
                  <small>{itemProgress ? `${itemProgress.completed}/${itemProgress.total} leçons terminées` : 'Progression bientôt disponible'}</small>
                  <span className="progress-track"><span style={{ width: `${percent}%` }}/></span>
                </div>
                <Link to={`/compte/formations/${item.product_id}`} className="button button-outline">Continuer <ArrowRight size={15}/></Link>
              </article>;
            })}
          </div>
          : <p className="account-empty"><BookOpen size={17}/> Aucune formation associée à ce compte pour le moment.</p>}

    <div className="account-shortcuts">
      <Link to="/boutique" className="button button-outline">Découvrir la boutique <ArrowRight size={16}/></Link>
      <Link to="/journal" className="button button-outline">Lire le journal <ArrowRight size={16}/></Link>
    </div>
  </>;
}
