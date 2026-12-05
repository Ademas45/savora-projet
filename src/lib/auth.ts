import { useEffect, useState } from 'react';
import { supabase } from './supabase';

export type AuthState = { email: string | null; role: string | null; loading: boolean; error: string | null };

const empty: AuthState = { email: null, role: null, loading: false, error: null };

export const isAdminRole = (role: string | null) => role === 'admin' || role === 'manager';

export function useAuthState(): AuthState {
  const [state, setState] = useState<AuthState>({ ...empty, loading: Boolean(supabase) });

  useEffect(() => {
    if (!supabase) {
      setState({ ...empty });
      return;
    }
    let alive = true;
    const read = async (session: { user: { id: string; email?: string } } | null) => {
      if (!session) {
        if (alive) setState({ ...empty });
        return;
      }
      const { data, error } = await supabase!.from('profiles').select('role').eq('id', session.user.id).maybeSingle();
      if (!alive) return;
      if (error) {
        setState({
          email: session.user.email ?? null,
          role: null,
          loading: false,
          error: 'Le profil de cette session n’a pas pu être chargé.',
        });
        return;
      }
      setState({ email: session.user.email ?? null, role: data?.role ?? 'customer', loading: false, error: null });
    };
    void supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (error) {
          if (alive) setState({ ...empty, error: 'La session n’a pas pu être vérifiée.' });
          return;
        }
        void read(data.session);
      })
      .catch(() => {
        if (alive) setState({ ...empty, error: 'La session n’a pas pu être vérifiée.' });
      });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => { void read(session); });
    return () => { alive = false; listener.subscription.unsubscribe(); };
  }, []);

  return state;
}
