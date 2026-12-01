import { useEffect, useState } from 'react';
import { supabase } from './supabase';

export type AuthState = { email: string | null; role: string | null; loading: boolean };

const empty: AuthState = { email: null, role: null, loading: false };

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
      const { data } = await supabase!.from('profiles').select('role').eq('id', session.user.id).maybeSingle();
      if (alive) setState({ email: session.user.email ?? null, role: data?.role ?? 'customer', loading: false });
    };
    void supabase.auth.getSession().then(({ data }) => { void read(data.session); });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => { void read(session); });
    return () => { alive = false; listener.subscription.unsubscribe(); };
  }, []);

  return state;
}
