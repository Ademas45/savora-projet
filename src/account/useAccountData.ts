import { useCallback, useEffect, useState } from 'react';
import type { Order } from '../data';
import { PASSWORD_MINIMUM_MESSAGE, isPasswordLongEnough } from '../lib/password';
import { slugify } from '../lib/slug';
import { supabase, supabaseConfigured } from '../lib/supabase';
import { readDemoOrders } from './accountUtils';

export type Entitlement = {
  product_id: string;
  product_title: string;
  product_type: string;
  order_id: string;
  created_at: string;
};

export type SupabaseOrder = {
  id: string;
  created_at: string;
  status: string;
  amount_xof: number;
  order_items: { title_snapshot: string; quantity: number; unit_price_xof: number }[];
};

export type CourseProgress = { total: number; completed: number };

export type LoadState = 'loading' | 'ready' | 'error' | 'demo';

export type AccountData = {
  demoMode: boolean;
  email: string | null;
  role: string | null;
  displayName: string;
  items: Entitlement[];
  orders: SupabaseOrder[];
  demoOrders: Order[];
  progress: Record<string, CourseProgress>;
  profileState: LoadState;
  itemsState: LoadState;
  ordersState: LoadState;
  retryProfile: () => void;
  retryItems: () => void;
  retryOrders: () => void;
  refreshProgress: () => void;
  saveDisplayName: (name: string) => Promise<string | null>;
  changePassword: (password: string) => Promise<string | null>;
  downloadItem: (productId: string, title: string) => Promise<string | null>;
  signOut: () => Promise<void>;
};

/**
 * Charge les données de l’espace client. Chaque ressource expose son propre
 * état pour afficher un chargement, une erreur réessayable ou un contenu prêt.
 * Les commandes locales ne sont lues qu’en mode démonstration.
 */
export function useAccountData(): AccountData {
  const demoMode = !supabaseConfigured;
  const [email, setEmail] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [items, setItems] = useState<Entitlement[]>([]);
  const [orders, setOrders] = useState<SupabaseOrder[]>([]);
  const [demoOrders] = useState<Order[]>(() => (demoMode ? readDemoOrders() : []));
  const [progress, setProgress] = useState<Record<string, CourseProgress>>({});
  const [profileState, setProfileState] = useState<LoadState>(demoMode ? 'demo' : 'loading');
  const [itemsState, setItemsState] = useState<LoadState>(demoMode ? 'demo' : 'loading');
  const [ordersState, setOrdersState] = useState<LoadState>(demoMode ? 'ready' : 'loading');
  const [profileVersion, setProfileVersion] = useState(0);
  const [itemsVersion, setItemsVersion] = useState(0);
  const [ordersVersion, setOrdersVersion] = useState(0);
  const [progressVersion, setProgressVersion] = useState(0);

  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!alive) return;
      setUserId(data.session?.user.id ?? null);
      setEmail(data.session?.user.email ?? null);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserId(session?.user.id ?? null);
      setEmail(session?.user.email ?? null);
    });
    return () => { alive = false; listener.subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!supabase || !userId) return;
    let alive = true;
    setProfileState('loading');
    void supabase
      .from('profiles')
      .select('role,display_name')
      .eq('id', userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) {
          setProfileState('error');
          return;
        }
        setRole(data?.role ?? 'customer');
        setDisplayName(data?.display_name ?? '');
        setProfileState('ready');
      });
    return () => { alive = false; };
  }, [userId, profileVersion]);

  useEffect(() => {
    if (!supabase || !userId) return;
    let alive = true;
    setItemsState('loading');
    void supabase
      .from('purchase_access')
      .select('product_id,product_title,product_type,order_id,created_at')
      .eq('customer_id', userId)
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) {
          setItemsState('error');
          return;
        }
        setItems((data ?? []) as Entitlement[]);
        setItemsState('ready');
      });
    return () => { alive = false; };
  }, [userId, itemsVersion]);

  useEffect(() => {
    if (!supabase || !userId) return;
    let alive = true;
    setOrdersState('loading');
    void supabase
      .from('orders')
      .select('id,created_at,status,amount_xof,order_items(title_snapshot,quantity,unit_price_xof)')
      .eq('customer_id', userId)
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) {
          setOrdersState('error');
          return;
        }
        setOrders((data ?? []) as SupabaseOrder[]);
        setOrdersState('ready');
      });
    return () => { alive = false; };
  }, [userId, ordersVersion]);

  useEffect(() => {
    const formations = items.filter(item => item.product_type === 'formation');
    if (!supabase || !formations.length) {
      setProgress({});
      return;
    }
    const client = supabase;
    let alive = true;
    const loadProgress = async () => {
      const entries = await Promise.all(formations.map(async item => {
        const { data } = await client.rpc('get_course_progress', { p_product_id: item.product_id });
        const row = (Array.isArray(data) ? data[0] : data) as CourseProgress | undefined;
        if (!row) return null;
        return [item.product_id, { total: Number(row.total) || 0, completed: Number(row.completed) || 0 }] as const;
      }));
      if (!alive) return;
      const result: Record<string, CourseProgress> = {};
      for (const entry of entries) {
        if (entry) result[entry[0]] = entry[1];
      }
      setProgress(result);
    };
    void loadProgress();
    return () => { alive = false; };
  }, [items, progressVersion]);

  const saveDisplayName = useCallback(async (name: string) => {
    if (!supabase || !userId) return 'Session indisponible. Reconnectez-vous pour modifier votre profil.';
    const trimmedName = name.trim();
    const { error } = await supabase.from('profiles').update({ display_name: trimmedName }).eq('id', userId);
    if (error) return error.message;
    setDisplayName(trimmedName);
    return null;
  }, [userId]);

  const changePassword = useCallback(async (password: string) => {
    if (!supabase) return 'Session indisponible. Reconnectez-vous pour modifier votre mot de passe.';
    if (!isPasswordLongEnough(password)) return PASSWORD_MINIMUM_MESSAGE;
    const { error } = await supabase.auth.updateUser({ password });
    return error ? error.message : null;
  }, []);

  const downloadItem = useCallback(async (productId: string, title: string) => {
    if (!supabase) return 'Le téléchargement est indisponible en mode démonstration.';
    const { data } = await supabase.auth.getSession();
    const response = await fetch('/.netlify/functions/secure-download', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${data.session?.access_token ?? ''}`,
      },
      body: JSON.stringify({ productId }),
    });
    const payload: { url?: string; error?: string } | null = await response.json().catch(() => null);
    const downloadUrl = payload?.url;
    if (!response.ok || !downloadUrl) {
      return payload?.error || (response.status === 404
        ? 'Le service de téléchargement n’est pas disponible sur ce serveur.'
        : 'Le lien sécurisé est momentanément indisponible.');
    }
    try {
      const fileResponse = await fetch(downloadUrl);
      const blob = await fileResponse.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = `${slugify(title) || 'ebook'}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
    } catch {
      window.location.assign(downloadUrl);
    }
    return null;
  }, []);

  const signOut = useCallback(async () => {
    await supabase?.auth.signOut();
  }, []);

  return {
    demoMode,
    email,
    role,
    displayName,
    items,
    orders,
    demoOrders,
    progress,
    profileState,
    itemsState,
    ordersState,
    retryProfile: () => setProfileVersion(version => version + 1),
    retryItems: () => setItemsVersion(version => version + 1),
    retryOrders: () => setOrdersVersion(version => version + 1),
    refreshProgress: () => setProgressVersion(version => version + 1),
    saveDisplayName,
    changePassword,
    downloadItem,
    signOut,
  };
}
