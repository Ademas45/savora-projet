import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowDown, ArrowRight, BookOpen, ChevronRight, LockKeyhole } from 'lucide-react';
import type { Product } from './data';
import { money } from './data';
import { useSiteSettings } from './lib/siteSettingsContext';
import { supabase } from './lib/supabase';

export function EbookPage({ products, onAdd }: { products: Product[]; onAdd: (id: string) => void }) {
  const { business_name } = useSiteSettings();
  const { slug } = useParams();
  const product = products.find(p => p.slug === slug && p.category === 'E-book');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const isFree = (product?.price ?? 0) === 0;

  const download = async () => {
    if (!product) return;
    if (!supabase) { setMsg('Le téléchargement sera disponible après configuration Supabase.'); return; }
    setBusy(true); setMsg('');
    try {
      const { data } = await supabase.auth.getSession();
      if (!data.session) throw new Error('Connectez-vous pour télécharger cet e-book.');
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (data.session?.access_token) headers.Authorization = `Bearer ${data.session.access_token}`;
      const res = await fetch('/.netlify/functions/secure-download', { method: 'POST', headers, body: JSON.stringify({ productId: product.id }) });
      const out: { url?: string; error?: string } | null = await res.json().catch(() => null);
      const downloadUrl = out?.url;
      if (!res.ok || !downloadUrl) {
        throw new Error(out?.error || (res.status === 404
          ? 'Le service de téléchargement n’est pas disponible sur ce serveur.'
          : 'Téléchargement indisponible.'));
      }
      const fileRes = await fetch(downloadUrl);
      if (!fileRes.ok) throw new Error('Téléchargement indisponible.');
      const blob = await fileRes.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `${product.slug || 'ebook'}.pdf`;
      document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
    } catch (e) { setMsg(e instanceof Error ? e.message : 'Téléchargement impossible.'); }
    finally { setBusy(false); }
  };

  useEffect(() => { setMsg(''); }, [slug]);

  if (!product) return <div className="page-content empty-state"><h1>E-book introuvable.</h1><Link to="/" className="button button-primary">Retour à l’accueil</Link></div>;
  return <div className="page-content course-page"><div className="breadcrumb"><Link to="/boutique">Boutique</Link><ChevronRight size={13}/> {product.title}</div>
    <div className="course-layout"><div className="course-main">
      <div className="course-video" style={{display:'grid',placeItems:'center',background:'#f5f1ea',minHeight:320}}><img src={product.image} alt={product.title} style={{maxHeight:320,objectFit:'cover',width:'100%'}}/></div>
      <span className="eyebrow">E-BOOK {business_name}</span><h1>{product.title}</h1><p className="course-subtitle">{product.description}</p>
      <div className="included-card"><div className="included-icon"><BookOpen size={20}/></div><div><span className="eyebrow">FORMAT PDF</span><b>{isFree ? 'Téléchargement gratuit après connexion' : 'Téléchargement après achat confirmé'}</b><p>{isFree ? 'Créez un compte ou connectez-vous pour télécharger ce PDF offert.' : 'Achetez l’e-book pour recevoir l’accès au téléchargement PDF.'}</p></div></div>
    </div>
    <aside className="course-aside"><div className="course-purchase"><span className="eyebrow">{isFree ? 'GRATUIT' : 'ACCÈS PDF'}</span><div className="course-price">{isFree ? '0 FCFA' : money(product.price)}</div>
      {isFree
        ? <button className="button button-primary full-button" onClick={() => void download()} disabled={busy}><ArrowDown size={16}/> {busy ? 'Préparation…' : 'Télécharger le PDF'}</button>
        : <><button className="button button-primary full-button" onClick={() => onAdd(product.id)}>Ajouter au panier <ArrowRight size={16}/></button><button className="button button-outline full-button" onClick={() => void download()} disabled={busy}>{busy ? 'Vérification…' : 'J’ai déjà acheté · Télécharger'}</button></>}
      {msg && <p className="form-message" role="status">{msg}</p>}
      <div className="secure-note"><LockKeyhole size={14}/> {isFree ? 'Connexion requise · PDF offert.' : 'Le PDF est débloqué après confirmation du paiement.'}</div>
    </div></aside></div></div>;
}