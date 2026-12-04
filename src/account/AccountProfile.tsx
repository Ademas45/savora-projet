import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowUpRight, Check, ShieldCheck } from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import { isAdminRole } from '../lib/auth';
import { MINIMUM_PASSWORD_LENGTH } from '../lib/password';
import { AccountError, AccountLoading } from './AccountShell';
import type { AccountData } from './useAccountData';

type Feedback = { kind: 'success' | 'error'; text: string } | null;

export function AccountProfile() {
  const account = useOutletContext<AccountData>();
  const [name, setName] = useState(account.displayName);
  const [password, setPassword] = useState('');
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [busy, setBusy] = useState<'name' | 'password' | null>(null);

  useEffect(() => { setName(account.displayName); }, [account.displayName]);

  const saveName = async (event: FormEvent) => {
    event.preventDefault();
    setBusy('name');
    setFeedback(null);
    const error = await account.saveDisplayName(name);
    setBusy(null);
    setFeedback(error ? { kind: 'error', text: error } : { kind: 'success', text: 'Profil mis à jour.' });
  };

  const savePassword = async (event: FormEvent) => {
    event.preventDefault();
    setBusy('password');
    setFeedback(null);
    const error = await account.changePassword(password);
    if (!error) setPassword('');
    setBusy(null);
    setFeedback(error ? { kind: 'error', text: error } : { kind: 'success', text: 'Mot de passe modifié.' });
  };

  const heading = <header className="account-section-head">
    <span className="eyebrow">VOS INFORMATIONS</span>
    <h1 tabIndex={-1}>Mon profil</h1>
  </header>;

  if (account.demoMode) {
    return <>
      {heading}
      <div className="account-setup-note">
        <ShieldCheck size={20}/>
        <p>La gestion du profil sera disponible après configuration de Supabase. Aucun compte de démonstration n’est créé.</p>
      </div>
    </>;
  }

  if (account.profileState === 'loading') {
    return <>{heading}<AccountLoading label="Chargement de votre profil…"/></>;
  }

  if (account.profileState === 'error') {
    return <>{heading}<AccountError message="Votre profil n’a pas pu être chargé." onRetry={account.retryProfile}/></>;
  }

  return <>
    {heading}
    {feedback && <p className={feedback.kind === 'error' ? 'account-alert' : 'account-message'} role={feedback.kind === 'error' ? 'alert' : 'status'}>
      {feedback.text}
    </p>}

    <h2>Informations personnelles</h2>
    <form className="account-form" onSubmit={saveName}>
      <label>Nom affiché
        <input value={name} onChange={event => setName(event.target.value)} placeholder="Votre nom" autoComplete="name"/>
      </label>
      <label>Adresse e-mail
        <input value={account.email ?? ''} readOnly autoComplete="email" aria-describedby="account-email-note"/>
      </label>
      <p className="account-form-help" id="account-email-note">L’adresse e-mail ne peut pas être modifiée depuis cet espace.</p>
      <button className="button button-primary" type="submit" disabled={busy === 'name'}>
        <Check size={16}/> {busy === 'name' ? 'Enregistrement…' : 'Enregistrer'}
      </button>
    </form>

    <h2>Mot de passe</h2>
    <form className="account-form" onSubmit={savePassword}>
      <label>Nouveau mot de passe
        <input
          type="password"
          minLength={MINIMUM_PASSWORD_LENGTH}
          value={password}
          onChange={event => setPassword(event.target.value)}
          placeholder={`${MINIMUM_PASSWORD_LENGTH} caractères minimum`}
          autoComplete="new-password"
          required
        />
      </label>
      <p className="account-form-help">{MINIMUM_PASSWORD_LENGTH} caractères minimum.</p>
      <button className="button button-outline" type="submit" disabled={busy === 'password'}>
        {busy === 'password' ? 'Modification…' : 'Modifier le mot de passe'}
      </button>
    </form>

    {isAdminRole(account.role) && <section className="account-card account-admin-card" aria-labelledby="account-admin-title">
      <h2 id="account-admin-title">Console d’administration</h2>
      <p>Vous disposez d’un accès administrateur.</p>
      <a className="button button-outline" href="/admin/">Ouvrir la console admin <ArrowUpRight size={16}/></a>
    </section>}
  </>;
}
