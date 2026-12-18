import { useEffect, useRef } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import { ArrowLeft, ArrowUpRight, BookOpen, GraduationCap, Home, LockKeyhole, LogOut, Package, UserRound } from 'lucide-react';
import { isAdminRole } from '../lib/auth';
import { useSiteSettings } from '../lib/siteSettingsContext';
import { ACCOUNT_SECTIONS, findAccountSection } from './accountUtils';
import type { AccountSectionKey } from './accountUtils';
import { useAccountData } from './useAccountData';

const sectionIcons: Record<AccountSectionKey, LucideIcon> = {
  overview: Home,
  purchases: BookOpen,
  formations: GraduationCap,
  orders: Package,
  profile: UserRound,
};

/**
 * Coque dédiée à l’espace client : aucun header, footer, panier ni navigation
 * mobile du site public. Le titre du document et le focus sont gérés à chaque
 * changement de rubrique.
 */
export function AccountShell() {
  const { pathname } = useLocation();
  const section = findAccountSection(pathname);
  const account = useAccountData();
  const { business_name, logo_url } = useSiteSettings();
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const originalTitle = document.title;
    return () => { document.title = originalTitle; };
  }, []);

  useEffect(() => {
    document.title = `${business_name} — Espace client · ${section.title}`;
  }, [section.title, business_name]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
    mainRef.current?.querySelector('h1')?.focus();
  }, [pathname]);

  return <div className="account-shell">
    <a className="skip-link" href="#account-content">Aller au contenu</a>
    <header className="account-header">
      <Link to="/" className="brand savora-brand" aria-label={`${business_name}, accueil`}>
        <img className="brand-image" src={logo_url} alt={`Logo ${business_name}`}/>
      </Link>
      <span className="account-header-label">Espace client · {section.title}</span>
      <Link to="/boutique" className="account-header-back" aria-label="Retour à la boutique">
        <ArrowLeft size={16}/><span>Retour à la boutique</span>
      </Link>
      {account.email && <button type="button" className="account-header-signout" onClick={() => void account.signOut()} aria-label="Se déconnecter">
        <LogOut size={18}/>
      </button>}
    </header>

    {account.demoMode && <div className="account-banner" role="status">
      <LockKeyhole size={16}/>
      <span>Mode démonstration : Supabase n’est pas configuré. Les commandes affichées proviennent uniquement de cet appareil.</span>
    </div>}

    <div className="account-body">
      <aside className="account-sidebar">
        <div className="account-identity">
          <span className="account-avatar"><UserRound size={20}/></span>
          <div>
            <b>{account.displayName || account.email || 'Visiteur démo'}</b>
            <small>{account.email || 'Mode démonstration'}</small>
          </div>
        </div>
        <nav className="account-nav" aria-label="Rubriques de l’espace client">
          {ACCOUNT_SECTIONS.map(item => {
            const Icon = sectionIcons[item.key];
            return <NavLink key={item.key} to={item.path} end={item.path === '/compte'} className="account-nav-link">
              <Icon size={18}/><span>{item.label}</span>
            </NavLink>;
          })}
        </nav>
        {isAdminRole(account.role) && <a className="account-nav-link account-admin-link" href="/admin/">
          Console admin <ArrowUpRight size={15}/>
        </a>}
        {account.email && <button type="button" className="account-nav-link account-signout" onClick={() => void account.signOut()}>
          <LogOut size={18}/><span>Déconnexion</span>
        </button>}
      </aside>

      <main className="account-main" id="account-content" ref={mainRef} tabIndex={-1}>
        <div className="account-content"><Outlet context={account}/></div>
      </main>
    </div>

    <nav className="account-mobile-nav" aria-label="Navigation de l’espace client">
      {ACCOUNT_SECTIONS.map(item => {
        const Icon = sectionIcons[item.key];
        return <NavLink key={item.key} to={item.path} end={item.path === '/compte'} className={({ isActive }) => `account-mobile-link ${isActive ? 'active' : ''}`}>
          <Icon size={19}/><span>{item.label}</span>
        </NavLink>;
      })}
    </nav>
  </div>;
}

export function AccountError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <div className="account-alert" role="alert">
    <p>{message}</p>
    <button type="button" className="button button-outline" onClick={onRetry}>Réessayer</button>
  </div>;
}

export function AccountLoading({ label }: { label: string }) {
  return <div className="account-skeleton" role="status"><span>{label}</span></div>;
}
