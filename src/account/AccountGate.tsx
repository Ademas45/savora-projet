import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { RotateCcw } from 'lucide-react';
import { useAuthState } from '../lib/auth';
import { supabaseConfigured } from '../lib/supabase';
import '../account.css';

/**
 * Garde d’accès de l’espace client. En mode démonstration, le shell reste
 * consultable sans redirection. En mode réel, un visiteur anonyme est renvoyé
 * vers la connexion avec la rubrique demandée, validée plus tard par la liste
 * blanche de `resolvePostLoginPath`.
 */
export function AccountGate() {
  const auth = useAuthState();
  const { pathname } = useLocation();

  if (auth.loading) return <AccountSkeleton />;

  if (auth.error) {
    return <div className="account-shell">
      <main className="account-main account-gate-main" id="account-content">
        <div className="account-alert" role="alert">
          <h1>Session indisponible</h1>
          <p>{auth.error} Vos données de compte n’ont pas été modifiées.</p>
          <div className="account-alert-actions">
            <button type="button" className="button button-primary" onClick={() => window.location.reload()}>
              <RotateCcw size={16}/> Réessayer
            </button>
            <Link to="/connexion" className="button button-outline">Aller à la connexion</Link>
          </div>
        </div>
      </main>
    </div>;
  }

  if (!supabaseConfigured) return <Outlet />;

  if (!auth.email) {
    return <Navigate to={`/connexion?redirect=${encodeURIComponent(pathname)}`} replace />;
  }

  return <Outlet />;
}

function AccountSkeleton() {
  return <div className="account-shell" aria-busy="true">
    <div className="account-skeleton" role="status">
      <span className="account-skeleton-line" />
      <span className="account-skeleton-line" />
      <span className="account-skeleton-line" />
      <span>Chargement de votre espace…</span>
    </div>
  </div>;
}
