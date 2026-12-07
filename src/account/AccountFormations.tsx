import { ArrowRight, GraduationCap, LockKeyhole } from 'lucide-react';
import { Link, useOutletContext } from 'react-router-dom';
import { lessonProgressPercent } from '../lib/course';
import { AccountError, AccountLoading } from './AccountShell';
import type { AccountData } from './useAccountData';

export function AccountFormations() {
  const account = useOutletContext<AccountData>();
  const formations = account.items.filter(item => item.product_type === 'formation');

  return <>
    <header className="account-section-head">
      <span className="eyebrow">VOTRE PARCOURS</span>
      <h1 tabIndex={-1}>Mes formations</h1>
      <p>Retrouvez vos cours, reprenez une leçon et suivez votre progression.</p>
    </header>

    {account.demoMode
      ? <p className="account-empty">
        <LockKeyhole size={17}/>
        Le lecteur de cours est disponible avec un compte connecté. Le mode démonstration ne contient pas de programme réel.
      </p>
      : account.itemsState === 'loading'
        ? <AccountLoading label="Chargement de vos formations…"/>
        : account.itemsState === 'error'
          ? <AccountError message="Vos formations n’ont pas pu être chargées." onRetry={account.retryItems}/>
          : formations.length
            ? <div className="account-purchases">
              {formations.map(item => {
                const progress = account.progress[item.product_id];
                const percent = progress ? lessonProgressPercent(progress.completed, progress.total) : 0;
                return <article className="account-row account-course-row" key={item.product_id}>
                  <GraduationCap size={20}/>
                  <div>
                    <b>{item.product_title}</b>
                    <small>{progress && progress.total > 0
                      ? `${progress.completed}/${progress.total} leçons terminées`
                      : 'Programme en préparation'}</small>
                    {progress && progress.total > 0 && <span
                      className="progress-track"
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={percent}
                      aria-label={`Progression de ${item.product_title}`}
                    ><span style={{ width: `${percent}%` }}/></span>}
                  </div>
                  <Link
                    to={`/compte/formations/${item.product_id}`}
                    className="button button-outline"
                    aria-label={`Ouvrir la formation ${item.product_title}`}
                  >
                    Ouvrir <ArrowRight size={15}/>
                  </Link>
                </article>;
              })}
            </div>
            : <p className="account-empty">
              <GraduationCap size={17}/>
              Aucune formation n’est associée à ce compte. <Link to="/formations">Découvrir les formations</Link>.
            </p>}
  </>;
}
