import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowRight, BookOpen, Check, LockKeyhole, LogOut, Package, ShoppingBag, UserRound } from 'lucide-react';
import type { Order } from './data';
import { supabase, supabaseConfigured } from './lib/supabase';
import './account.css';

type Entitlement = { product_id: string; product_title: string; product_type: string; order_id: string; created_at: string };
type SupabaseOrder = { id: string; created_at: string; status: string; amount_xof: number; order_items: { title_snapshot: string; quantity: number; unit_price_xof: number }[] };
type Progress = { total: number; completed: number };
type Section = 'overview' | 'purchases' | 'orders' | 'profile';

const slugify = (value: string) => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const formatMoney = (value: number) => `${new Intl.NumberFormat('fr-FR').format(value)} FCFA`;

export function CustomerAccountPage({ view = 'overview' }: { view?: 'overview' | 'purchases' }) {
  const navigate = useNavigate();
  const [section, setSection] = useState<Section>(view === 'purchases' ? 'purchases' : 'overview');
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [profileId, setProfileId] = useState<string | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [items, setItems] = useState<Entitlement[]>([]);
  const [supabaseOrders, setSupabaseOrders] = useState<SupabaseOrder[]>([]);
  const [progress, setProgress] = useState<Record<string, Progress>>({});
  const [demoOrders, setDemoOrders] = useState<Order[]>([]);
  const [newPassword, setNewPassword] = useState('');
  const [message, setMessage] = useState('');

  const loadAccount = async (userId: string, userMail: string) => {
    if (!supabase) return;
    setUserEmail(userMail);
    setProfileId(userId);
    const profile = await supabase.from('profiles').select('role,display_name').eq('id', userId).maybeSingle();
    setRole(profile.data?.role ?? 'customer');
    setDisplayName(profile.data?.display_name ?? '');
    const access = await supabase.from('purchase_access').select('product_id,product_title,product_type,order_id,created_at').order('created_at', { ascending: false });
    if (!access.error) setItems((access.data ?? []) as Entitlement[]);
    const commandes = await supabase.from('orders').select('id,created_at,status,amount_xof,order_items(title_snapshot,quantity,unit_price_xof)').order('created_at', { ascending: false });
    if (!commandes.error) setSupabaseOrders((commandes.data ?? []) as SupabaseOrder[]);
  };

  useEffect(() => {
    try { setDemoOrders(JSON.parse(localStorage.getItem('damala-orders') || '[]') as Order[]); }
    catch { setDemoOrders([]); }
    if (!supabase) return;
    let alive = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (alive && data.session) void loadAccount(data.session.user.id, data.session.user.email ?? '');
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) void loadAccount(session.user.id, session.user.email ?? '');
      else { setUserEmail(null); setProfileId(null); setItems([]); setSupabaseOrders([]); }
    });
    return () => { alive = false; listener.subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!supabase || !items.length) return;
    let alive = true;
    const loadProgress = async () => {
      const result: Record<string, Progress> = {};
      for (const item of items.filter(entry => entry.product_type === 'formation')) {
        const { data } = await supabase!.rpc('get_course_progress', { p_product_id: item.product_id });
        const row = (Array.isArray(data) ? data[0] : data) as Progress | undefined;
        if (row) result[item.product_id] = { total: Number(row.total) || 0, completed: Number(row.completed) || 0 };
      }
      if (alive) setProgress(result);
    };
    void loadProgress();
    return () => { alive = false; };
  }, [items]);

  useEffect(() => {
    if (!supabase || userEmail) return;
    let redirected = false;
    void supabase.auth.getSession().then(({ data }) => {
      if (!data.session && !redirected) {
        redirected = true;
        navigate('/connexion', { replace: true });
      }
    });
    return () => { redirected = true; };
  }, [userEmail, navigate]);

  const signOut = async () => { await supabase?.auth.signOut(); setUserEmail(null); setProfileId(null); setItems([]); setSupabaseOrders([]); setMessage('Vous êtes déconnecté.'); };
  const download = async (productId: string, title: string) => {
    if (!supabase) return;
    const { data } = await supabase.auth.getSession();
    const response = await fetch('/.netlify/functions/secure-download', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token ?? ''}` }, body: JSON.stringify({ productId }) });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || !payload.url) { setMessage(payload.error || 'Le lien sécurisé est momentanément indisponible.'); return; }
    try {
      const fileRes = await fetch(payload.url);
      const blob = await fileRes.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `${slugify(title) || 'ebook'}.pdf`;
      document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
    } catch { window.location.assign(payload.url); }
  };
  const saveProfile = async (event: FormEvent) => {
    event.preventDefault();
    if (!supabase || !profileId) return;
    const { error } = await supabase.from('profiles').update({ display_name: displayName.trim() }).eq('id', profileId);
    setMessage(error ? error.message : 'Profil mis à jour.');
  };
  const changePassword = async (event: FormEvent) => {
    event.preventDefault();
    if (!supabase) return;
    if (newPassword.length < 12) { setMessage('Le mot de passe doit contenir au moins 12 caractères.'); return; }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setMessage(error ? error.message : 'Mot de passe modifié.');
    setNewPassword('');
  };

  const formations = items.filter(item => item.product_type === 'formation');
  const ebooks = items.filter(item => item.product_type === 'ebook');
  const orderCount = demoOrders.length + supabaseOrders.length;
  const tabs: { key: Section; label: string }[] = [
    { key: 'overview', label: 'Vue d’ensemble' },
    { key: 'purchases', label: 'Mes achats' },
    { key: 'orders', label: 'Mes commandes' },
    { key: 'profile', label: 'Mon profil' },
  ];

  return <div className="page-content account-page">
    <div className="breadcrumb"><Link to="/">Accueil</Link><span>›</span> Espace client</div>
    <div className="account-intro"><span className="account-avatar"><UserRound size={20}/></span><div><span className="eyebrow">ESPACE CLIENT SAVORA</span><h1>{userEmail ? 'Bonjour' : 'Votre espace client'}</h1><p>{userEmail ? userEmail : 'Un compte vous permet de suivre vos commandes et d’accéder à vos formations.'}</p></div></div>
    {!supabaseConfigured ? <div className="account-setup-note"><LockKeyhole/><p>La connexion sera activée après configuration de Supabase. Aucun compte de démonstration ne donne accès à une formation ou à un e-book.</p></div>
      : !userEmail ? <div className="account-setup-note"><LockKeyhole/><p>Connectez-vous ou créez un compte pour accéder à vos commandes, formations et e-books.</p><Link to="/connexion" className="button button-primary">Aller à la connexion <ArrowRight size={16}/></Link></div>
        : <div className="account-actions"><span className="account-role">{role === 'admin' || role === 'manager' ? 'Compte administrateur' : 'Compte client'}</span><button className="button button-outline" onClick={() => void signOut()}><LogOut size={16}/> Déconnexion</button></div>}

    {(!supabaseConfigured || userEmail) && <>
      <nav className="account-tabs" aria-label="Rubriques de l’espace client">{tabs.map(tab => <button key={tab.key} className={section === tab.key ? 'active' : ''} onClick={() => setSection(tab.key)}>{tab.label}</button>)}</nav>

      {section === 'overview' && <>
        <div className="account-stats"><div><b>{orderCount}</b><span>commande{orderCount > 1 ? 's' : ''}</span></div><div><b>{formations.length}</b><span>formation{formations.length > 1 ? 's' : ''}</span></div><div><b>{ebooks.length}</b><span>e-book{ebooks.length > 1 ? 's' : ''}</span></div></div>
        <h2>Reprendre là où vous en étiez</h2>
        {formations.length ? <div className="account-purchases">{formations.map(item => {
          const p = progress[item.product_id]; const percent = p?.total ? Math.round(p.completed / p.total * 100) : 0;
          return <article key={item.product_id}><BookOpen size={20}/><div><b>{item.product_title}</b><small>{p ? `${p.completed}/${p.total} leçons terminées` : 'Progression disponible après configuration'}</small><span className="progress-track"><span style={{ width: `${percent}%` }}/></span></div><Link to={`/formation/${slugify(item.product_title)}`} className="button button-outline">Continuer <ArrowRight size={15}/></Link></article>;
        })}</div> : <div className="account-setup-note"><BookOpen/><p>Aucune formation associée à ce compte pour le moment.</p></div>}
        <div className="account-shortcuts"><Link to="/boutique" className="button button-outline">Découvrir la boutique <ArrowRight size={16}/></Link><Link to="/journal" className="button button-outline">Lire le journal <ArrowRight size={16}/></Link></div>
      </>}

      {section === 'purchases' && <>
        <h2>Formations et e-books accessibles</h2>
        {items.length ? <div className="account-purchases">{items.map(item => <article key={`${item.order_id}-${item.product_id}`}><BookOpen size={20}/><div><b>{item.product_title}</b><small>{item.product_type === 'ebook' ? 'E-book · Paiement confirmé' : 'Formation · Accès illimité'}</small></div>{item.product_type === 'ebook' ? <button className="button button-outline" onClick={() => void download(item.product_id, item.product_title)}><ArrowDown size={15}/> Télécharger</button> : <Link to={`/formation/${slugify(item.product_title)}`} className="button button-outline">Continuer <ArrowRight size={15}/></Link>}</article>)}</div>
          : <div className="account-setup-note"><LockKeyhole/><p>Aucun achat confirmé n’est associé à ce compte. Une commande en attente de paiement ne débloque pas encore ses contenus.</p></div>}
      </>}

      {section === 'orders' && <>
        <h2>Commandes enregistrées sur votre compte</h2>
        {supabaseOrders.length ? <div className="account-purchases">{supabaseOrders.map(order => <article key={order.id}><ShoppingBag size={20}/><div><b>{order.order_items.map(item => `${item.quantity} × ${item.title_snapshot}`).join(', ')}</b><small>{new Date(order.created_at).toLocaleString('fr-FR')} · {order.status === 'paid' ? 'Payée' : order.status === 'pending' ? 'En attente de paiement' : order.status}</small></div><span>{formatMoney(order.amount_xof)}</span></article>)}</div>
          : <div className="account-setup-note"><Package/><p>Aucune commande pour le moment. Vos commandes apparaîtront ici.</p></div>}
        <h2>Commandes de démonstration</h2>
        {demoOrders.length ? <div className="account-purchases">{demoOrders.map(order => <article key={order.id}><Package size={20}/><div><b>{order.items.join(', ')}</b><small>{new Date(order.date).toLocaleString('fr-FR')} · {order.payment} · aucun paiement réel</small></div><span>{formatMoney(order.total)}</span></article>)}</div>
          : <div className="account-setup-note"><Package/><p>Aucune commande de démonstration pour le moment.</p></div>}
      </>}

      {section === 'profile' && userEmail && <>
        <h2>Informations personnelles</h2>
        <form className="account-form" onSubmit={saveProfile}><label>Nom affiché<input value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="Votre nom"/></label><button className="button button-primary" type="submit"><Check size={16}/> Enregistrer</button></form>
        <h2>Mot de passe</h2>
        <form className="account-form" onSubmit={changePassword}><label>Nouveau mot de passe<input type="password" minLength={12} value={newPassword} onChange={e => setNewPassword(e.target.value)} required/></label><button className="button button-outline" type="submit">Modifier le mot de passe</button></form>
      </>}
    </>}

    {message && <p className="account-message" role="status">{message}</p>}
    <div className="account-shortcuts"><Link to="/boutique" className="button button-outline">Retour à la boutique <ArrowRight size={16}/></Link></div>
  </div>;
}
