import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, NavLink, Navigate, Outlet, Route, Routes, useLocation, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowDown, ArrowRight, ArrowUpRight, BookOpen, Check, ChevronDown, ChevronRight, CirclePlay,
  CakeSlice, Clock, CreditCard, FileText, Filter, Heart, Home, LockKeyhole, Mail, MapPin, Minus,
  Phone, Plus, Search, ShoppingBag, ShoppingBasket, ShoppingCart, Star, UserRound, Video,
  Wallet, X,
} from 'lucide-react';
import { CartLine, courseDetails, defaultCourseFaq, money, Order, photos, previewVideo, Product, ProductType, Review, products as starterProducts, Story } from './data';
import { AccountFormations } from './account/AccountFormations';
import { AccountGate } from './account/AccountGate';
import { AccountOrders } from './account/AccountOrders';
import { AccountOverview } from './account/AccountOverview';
import { AccountProfile } from './account/AccountProfile';
import { AccountPurchases } from './account/AccountPurchases';
import { AccountShell } from './account/AccountShell';
import { CoursePlayer } from './account/CoursePlayer';
import { AuthPage } from './AuthPage';
import { EbookPage } from './EbookPage';
import { useAuthState } from './lib/auth';
import { cartTotal, setLineQuantity } from './lib/cart';
import { formatLessonDuration, lessonProgressPercent } from './lib/course';
import type { CourseCurriculum, CourseLesson } from './lib/course';
import { fetchCourseCurriculum, fetchLessonVideo } from './lib/courseApi';
import type { LessonVideoPayload } from './lib/courseApi';
import { useMediaSource } from './lib/media';
import { isExternalMediaUrl, mapContentToStory, type PublicContentRow } from './lib/journal';
import { STORAGE_KEYS, readStored, writeStored } from './lib/storage';
import { supabase, supabaseConfigured } from './lib/supabase';
import { DEFAULT_SITE_SETTINGS, PAYMENT_METHODS, normalizeSiteSettings, paymentMethodLabel, sitePhoneDisplay, sitePhoneUri, whatsappUrl } from './lib/siteSettings';
import type { SiteSettings } from './lib/siteSettings';
import { SiteSettingsContext, useSiteSettings } from './lib/siteSettingsContext';

const paymentsEnabled = import.meta.env.VITE_PAYMENTS_ENABLED === 'true';

type PublicProductRow = { id: string; slug: string; title: string; product_type: string; price_xof: number; description: string | null; cover_url: string | null; created_at: string; video_provider?: string | null; video_asset_id?: string | null; preview_video_path?: string | null; video_asset_path?: string | null };
const typeLabel: Record<string, ProductType> = { formation: 'Formation', ebook: 'E-book', pastry: 'Pâtisserie' };
const mapProduct = (row: PublicProductRow): Product => ({
  id: row.id,
  slug: row.slug,
  title: row.title,
  category: typeLabel[row.product_type] ?? 'Pâtisserie',
  price: row.price_xof,
  image: row.cover_url || (row.product_type === 'formation' ? photos.croissants : row.product_type === 'ebook' ? photos.viennoiseries : photos.display),
  description: row.description || '',
  assetUrl: row.video_asset_id && !row.preview_video_path ? previewVideo : undefined,
  previewPath: row.preview_video_path || undefined,
  hasFullVideo: Boolean(row.video_asset_path || row.video_asset_id),
  badge: row.product_type === 'formation' ? 'Nouveau' : undefined,
});


function TikTokLogo() {
  return <svg className="social-logo tiktok-logo" viewBox="0 0 32 32" aria-hidden="true"><path fill="#25F4EE" d="M19 3h5c.4 3.1 2.2 5.4 5 6.4v5.1a14 14 0 0 1-5-1.8v9.1a9 9 0 1 1-9-9h1v5.2h-1a3.8 3.8 0 1 0 3.8 3.8V3z"/><path fill="#FE2C55" d="M16 5h5c.4 3.1 2.2 5.4 5 6.4v5.1a14 14 0 0 1-5-1.8v9.1a9 9 0 1 1-9-9h1v5.2h-1a3.8 3.8 0 1 0 3.8 3.8V5z"/><path fill="#111" d="M17.5 3h5c.4 3.1 2.2 5.4 5 6.4v5.1a14 14 0 0 1-5-1.8v9.1a9 9 0 1 1-9-9h1v5.2h-1a3.8 3.8 0 1 0 3.8 3.8V3z"/></svg>;
}

function WhatsAppLogo() {
  return <svg className="social-logo whatsapp-logo" viewBox="0 0 32 32" aria-hidden="true"><path fill="#25D366" d="M16 2.5A13.2 13.2 0 0 0 4.7 22.5L3 29l6.7-1.7A13.2 13.2 0 1 0 16 2.5z"/><path fill="#fff" d="M22.8 19.3c-.3-.2-2.1-1-2.4-1.1-.3-.1-.6-.2-.8.2s-.9 1.1-1.1 1.3-.4.2-.7.1a9.4 9.4 0 0 1-2.8-1.7 10.5 10.5 0 0 1-1.9-2.4c-.2-.3 0-.5.1-.7l.5-.6.3-.5c.1-.2 0-.4 0-.6s-.8-2-1.1-2.7c-.3-.7-.6-.6-.8-.6h-.7c-.2 0-.6.1-.9.4-.3.3-1.2 1.2-1.2 2.9s1.2 3.4 1.4 3.6c.2.2 2.4 3.7 5.8 5.1.8.3 1.4.5 1.9.6.8.2 1.5.2 2 .1.6-.1 2.1-.9 2.4-1.8.3-.9.3-1.6.2-1.8s-.3-.3-.6-.5z"/></svg>;
}

function FacebookLogo() {
  return <svg className="social-logo facebook-logo" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="15" fill="#1877F2"/><path fill="#fff" d="M18.3 27V17.4h3.2l.5-3.8h-3.7v-2.4c0-1.1.3-1.8 1.9-1.8h2V6a26 26 0 0 0-2.9-.2c-2.9 0-4.9 1.8-4.9 5.1v2.8h-3.3v3.8h3.3V27z"/></svg>;
}

function InstagramLogo() {
  return <svg className="social-logo instagram-logo" viewBox="0 0 32 32" fill="none" aria-hidden="true"><rect x="3.5" y="3.5" width="25" height="25" rx="7" stroke="#C13584" strokeWidth="2.5"/><circle cx="16" cy="16" r="5.5" stroke="#C13584" strokeWidth="2.5"/><circle cx="23.5" cy="8.8" r="1.6" fill="#C13584"/></svg>;
}

function Brand() {
  const { business_name, logo_url } = useSiteSettings();
  return <Link className="brand savora-brand" to="/" aria-label={`${business_name}, accueil`}><img className="brand-image" src={logo_url} alt={`Logo ${business_name} — L’art de créer, le plaisir de transmettre.`} /></Link>;
}

function Frame({ count, email }: { count: number; email: string | null }) {
  const demoMode = !supabaseConfigured;
  const settings = useSiteSettings();
  const { business_name, tiktok_url, facebook_url, instagram_url } = settings;
  const phoneDisplay = sitePhoneDisplay(settings);
  const phoneUri = sitePhoneUri(settings);
  const contactWhatsappUrl = whatsappUrl(settings);
  const floatWhatsappUrl = whatsappUrl(settings, `Bonjour ${business_name}, je vous contacte via votre site.`);
  const canOpenAccount = demoMode || Boolean(email);
  const accountTarget = canOpenAccount ? '/compte' : '/connexion';
  const accountLabel = canOpenAccount ? 'Compte' : 'Connexion';
  const mobilePrimaryItems = [
    { to: '/', label: 'Accueil', icon: Home, end: true },
    { to: '/boutique', label: 'Boutique', icon: ShoppingBag },
  ];
  return <>
    <header className="site-header"><div className="header-inner"><Brand />
      <nav className="desktop-nav" aria-label="Navigation publique">
        <NavLink to="/" end>Accueil</NavLink><NavLink to="/boutique">Boutique</NavLink>
        <NavLink to="/journal">Blog / Vlog</NavLink>
        <NavLink to={accountTarget}>{accountLabel}</NavLink>
      </nav>
      <Link to="/panier" className="cart-shortcut" aria-label={`Panier, ${count} articles`}><ShoppingCart size={19}/><span>Panier</span><b>{count}</b></Link>
    </div></header>
    <main className="page-shell"><Outlet /></main>
    <footer className="site-footer"><div className="footer-inner">
      <Brand />
      <p>L’art de créer, le plaisir de transmettre.</p>
      <div className="footer-socials" aria-label="Réseaux sociaux et contact">
        <div className="footer-social-item">
          {tiktok_url
            ? <a className="footer-icon-link" href={tiktok_url} target="_blank" rel="noopener noreferrer" aria-label={`TikTok de ${business_name}`} title="TikTok"><TikTokLogo/></a>
            : <span className="footer-icon-static" role="img" aria-label="TikTok — lien de profil à configurer" title="Lien TikTok à configurer"><TikTokLogo/></span>}
        </div>
        <div className="footer-social-item">
          <a className="footer-icon-link" href={contactWhatsappUrl} target="_blank" rel="noopener noreferrer" aria-label={`Contacter ${business_name} sur WhatsApp au ${phoneDisplay}`} title={`WhatsApp : ${phoneDisplay}`}><WhatsAppLogo/></a>
        </div>
        <div className="footer-social-item">
          {facebook_url
            ? <a className="footer-icon-link" href={facebook_url} target="_blank" rel="noopener noreferrer" aria-label={`Facebook de ${business_name}`} title="Facebook"><FacebookLogo/></a>
            : <span className="footer-icon-static" role="img" aria-label="Facebook — lien de profil à configurer" title="Lien Facebook à configurer"><FacebookLogo/></span>}
        </div>
        <div className="footer-social-item">
          {instagram_url
            ? <a className="footer-icon-link" href={instagram_url} target="_blank" rel="noopener noreferrer" aria-label={`Instagram de ${business_name}`} title="Instagram"><InstagramLogo/></a>
            : <span className="footer-icon-static" role="img" aria-label="Instagram — lien de profil à configurer" title="Lien Instagram à configurer"><InstagramLogo/></span>}
        </div>
      </div>
      <address className="footer-contact" aria-label="Coordonnées de l’atelier">
        <a href={phoneUri}><Phone size={13} aria-hidden="true"/> {phoneDisplay}</a>
        {settings.contact_email && <a href={`mailto:${settings.contact_email}`}><Mail size={13} aria-hidden="true"/> {settings.contact_email}</a>}
        {settings.address && <span><MapPin size={13} aria-hidden="true"/> {settings.address}</span>}
        {settings.hours && <span><Clock size={13} aria-hidden="true"/> {settings.hours}</span>}
      </address>
      <nav className="footer-nav" aria-label="Liens utiles">
        <Link to="/boutique">Boutique</Link>
        <Link to="/journal">Journal</Link>
        <Link to={accountTarget}>{accountLabel}</Link>
        <a href={contactWhatsappUrl} target="_blank" rel="noopener noreferrer">Contact WhatsApp</a>
      </nav>
      <span>© {new Date().getFullYear()} {business_name}</span>
    </div></footer>
    <a className="whatsapp-float" href={floatWhatsappUrl} target="_blank" rel="noopener noreferrer" aria-label={`Écrire à ${business_name} sur WhatsApp au ${phoneDisplay}`} title={`WhatsApp : ${phoneDisplay}`}>Écrire à {business_name}</a>
    <nav className="bottom-nav" aria-label="Navigation mobile">
      {mobilePrimaryItems.map(({ to, label, icon: Icon, end }) => <NavLink key={label} to={to} end={end} className={({ isActive }) => `bottom-link ${isActive ? 'active' : ''}`}>
        <span className="bottom-icon"><Icon size={19}/></span><span>{label}</span>
      </NavLink>)}
      <NavLink to="/panier" className={({ isActive }) => `bottom-link mobile-cart ${isActive ? 'active' : ''}`}><span className="bottom-icon"><ShoppingBasket size={19}/>{count > 0 && <em>{count}</em>}</span><span>Panier</span></NavLink>
      <NavLink to={accountTarget} className={({ isActive }) => `bottom-link ${isActive ? 'active' : ''}`}><span className="bottom-icon"><UserRound size={19}/></span><span>Compte</span></NavLink>
    </nav>
  </>;
}

function ProductCard({ product, onAdd }: { product: Product; onAdd: (id: string) => void }) {
  const isCustomCake = product.id === 'cake-custom' || product.slug === 'gateau-signature-sur-mesure';
  const destination = product.category === 'Formation' ? `/formation/${product.slug}` : product.category === 'E-book' ? `/ebook/${product.slug}` : '/boutique';
  const actionLabel = product.category === 'Formation' ? 'Acheter la formation' : product.category === 'E-book' ? 'Commander / Réserver' : 'Ajouter au panier';
  return <article className="product-card">
    <Link to={destination} className="product-photo"><img src={product.image} alt={product.title} loading="lazy" />{product.badge && <span className="photo-badge">{product.badge}</span>}<span className="photo-arrow"><ArrowUpRight size={16}/></span></Link>
    <div className="product-details"><span className="eyebrow product-type">{product.category}</span><Link to={destination} className="product-title">{product.title}</Link><p className="product-price">{product.priceLabel || (product.price===0 ? 'Gratuit' : money(product.price))}</p>
      {isCustomCake
        ? <Link to="/commande-gateau" className="button button-outline add-button"><CakeSlice size={16}/><span>Personnaliser</span></Link>
        : product.category === 'E-book'
          ? <Link to={`/ebook/${product.slug}`} className="button button-outline add-button"><BookOpen size={16}/><span>{product.price===0 ? 'Télécharger le PDF' : 'Voir l’e-book'}</span></Link>
          : <button className="button button-outline add-button" onClick={() => onAdd(product.id)}><Plus size={16}/><span>{actionLabel}</span></button>}
    </div>
  </article>;
}

function ShareButtons({ title }: { title: string }) {
  const { business_name } = useSiteSettings();
  const url = window.location.href;
  const text = `Découvrez ${title} chez ${business_name}`;
  return <div className="share-row" aria-label="Partager">
    <span>Partager</span>
    <button type="button" aria-label="Partager par WhatsApp" onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, '_blank', 'noopener,noreferrer')}>WhatsApp</button>
    <button type="button" aria-label="Partager sur Facebook" onClick={() => window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`, '_blank', 'noopener,noreferrer')}>Facebook</button>
  </div>;
}

function StoryCard({ story }: { story: Story }) {
  const cover = useMediaSource(story.cover || photos.atelier);
  const video = useMediaSource(story.video || '');
  return <article className="story-card"><div className="story-photo">{video || story.coverType === 'video' ? <video src={video || cover} poster={video && story.cover ? story.cover : undefined} muted playsInline preload="metadata"/> : <img src={cover || photos.atelier} alt="" loading="lazy"/>}<span className="story-type">{story.kind === 'Vlog' ? <><CirclePlay size={13}/> VLOG</> : <><FileText size={13}/> ARTICLE</>}</span></div><div className="story-meta"><span>{story.category}</span><span>·</span><span>{story.duration}</span></div><h3>{story.title}</h3><Link to={`/article/${story.slug}`} className="story-read">Lire l’histoire <ArrowRight size={15}/></Link></article>;
}

function HomePage({ products, stories, reviews, onAdd, onReview }: { products: Product[]; stories: Story[]; reviews: Review[]; onAdd: (id: string) => void; onReview: (rating: number, text: string) => Promise<string> }) {
  const settings = useSiteSettings();
  const [storyFilter, setStoryFilter] = useState('Toutes');
  const [newsletter, setNewsletter] = useState(false);
  const [reviewText, setReviewText] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewMsg, setReviewMsg] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);
  const visibleStories = storyFilter === 'Toutes' ? stories.filter(story => story.status === 'Publié') : stories.filter(story => story.status === 'Publié' && story.category === storyFilter);
  const recentFormations = products.filter(product => product.category === 'Formation').slice(0, 2);
  const recentEbooks = products.filter(product => product.category === 'E-book').slice(0, 3);
  return <>
    <section className="hero-section hero-video-section">
      <video className="hero-video" src={previewVideo} poster={photos.atelier} autoPlay muted loop playsInline aria-label="Les mains du pâtissier déposent des croissants sur une plaque"/>
      <div className="hero-video-shade"/>
      <div className="hero-copy"><span className="hero-kicker"><span className="kicker-dot"/> L’ATELIER {settings.business_name} · FORMATIONS CULINAIRES</span>
        <h1>Un gâteau pensé<br/>pour votre <em>moment.</em></h1>
        <p className="hero-description">Créations sur mesure, douceurs de saison et savoir-faire à apprendre à votre rythme.</p>
        <div className="hero-actions"><Link to="/commande-gateau" className="button button-primary">Commander un gâteau <ArrowRight size={17}/></Link></div>
      </div><div className="hero-image-caption"><span className="caption-line"/><span>Gestes d’atelier · vidéo de démonstration</span></div>
    </section>
    <section className="home-proof trust-proof"><div><b>Paiement sécurisé</b><span>{settings.payment_methods.map(paymentMethodLabel).join(' · ')}</span></div><i/><div><b>Formations à votre rythme</b><span>Accès illimité après achat</span></div><i/><div><b>Livraison à Cotonou</b><span>zones à confirmer</span></div></section>

    <section className="content-section gallery-section"><div className="section-heading"><div><span className="eyebrow">SORTIES DE L’ATELIER</span><h2>De belles choses,<br className="mobile-break"/> faites avec patience.</h2></div><Link to="/boutique" className="section-link">Toutes les créations <ArrowRight size={16}/></Link></div>
      <div className="gallery-strip"><div className="gallery-tile tile-large"><img src={photos.display} alt="Vitrine de pâtisseries, photo d’inspiration"/><span>Tartes de saison</span></div><div className="gallery-tile"><img src={photos.croissants} alt="Croissants dorés et feuilletés"/><span>Viennoiseries</span></div><div className="gallery-tile gallery-note"><span className="note-ornament">✳</span><p>Le bon goût,<br/><i>celui du fait-main.</i></p><Link to="/boutique">Voir la boutique <ArrowRight size={15}/></Link></div></div>
    </section>

    <section className="content-section featured-section"><div className="section-heading"><div><span className="eyebrow">APPRENDRE À VOTRE RYTHME</span><h2>La prochaine fournée<br className="mobile-break"/> peut être la vôtre.</h2></div></div>
      <div className="product-grid featured-grid">{recentFormations.map(product => <ProductCard key={product.id} product={product} onAdd={onAdd}/>)}</div>
    </section>

    <section className="content-section featured-section"><div className="section-heading"><div><span className="eyebrow">DERNIERS E-BOOKS PUBLIÉS</span><h2>Des recettes à garder<br className="mobile-break"/> près du four.</h2></div></div>
      <div className="product-grid featured-grid">{recentEbooks.map(product => <ProductCard key={product.id} product={product} onAdd={onAdd}/>)}</div>
    </section>

    <section className="chef-band"><img src={photos.portrait} alt="Portrait de pâtissière dans son atelier"/><div className="chef-copy"><span className="eyebrow eyebrow-light">DU SAVOIR-FAIRE, PAS DES SECRETS</span><h2>La pâtisserie<br/>devient plus simple<br/>quand on la partage.</h2><p>Des gestes expliqués sans détour, des recettes mises au point dans notre atelier, et l’envie de vous voir réussir.</p></div><div className="chef-side-note">{settings.business_name} <span>·</span> {settings.address.toUpperCase()}</div></section>

    <section className="content-section testimonials-section"><div className="section-heading"><div><span className="eyebrow">AVIS CLIENTS</span><h2>La pâtisserie se partage.</h2><p>Les avis sont vérifiés par l’atelier avant publication.</p></div></div>{reviews.length ? <div className="testimonial-grid">{reviews.map(review => <article className="testimonial-card" key={review.id}><div className="review-avatar" aria-hidden="true">{review.name.slice(0,1).toUpperCase()}</div><div><div className="stars">{'★'.repeat(review.rating)}{'☆'.repeat(5-review.rating)} <small>{review.rating}/5</small></div><p>« {review.text} »</p><b>{review.name}</b></div></article>)}</div> : <div className="review-empty"><Star size={20}/><p>Aucun avis publié pour le moment. Votre retour sera examiné avant d’apparaître ici.</p></div>}
      <form className="review-form" onSubmit={async e=>{e.preventDefault();setReviewBusy(true);setReviewMsg('');try{const confirmation=await onReview(reviewRating,reviewText);setReviewText('');setReviewMsg(confirmation);}catch(err){setReviewMsg(err instanceof Error?err.message:'Avis impossible.');}finally{setReviewBusy(false);}}}>
        <label>Votre note<select value={reviewRating} onChange={e=>setReviewRating(Number(e.target.value))}>{[5,4,3,2,1].map(n=><option key={n} value={n}>{n} étoile{n>1?'s':''}</option>)}</select></label>
        <label className="review-form-full">Votre avis<textarea required minLength={5} maxLength={800} value={reviewText} onChange={e=>setReviewText(e.target.value)} placeholder="Partagez votre expérience…"/></label>
        <button className="button button-primary" disabled={reviewBusy} type="submit">{reviewBusy?'Envoi…':'Envoyer mon avis'}</button>{reviewMsg&&<p className="review-msg" role="status">{reviewMsg}</p>}
      </form>
    </section>
    <section className="content-section offer-section"><div className="offer-copy"><span className="eyebrow">OFFRE DE LANCEMENT</span><h2>Le pack feuilletage,<br/>pour apprendre et pratiquer.</h2><p>Formation vidéo + e-book inclus, réunis à prix découverte.</p><Link to="/formation/pack-feuilletage" className="button button-primary">Découvrir le pack <ArrowRight size={16}/></Link></div><img src={photos.viennoiseries} alt="Viennoiseries de démonstration"/></section>
    <section className="content-section reels-section"><div className="section-heading"><div><span className="eyebrow">COULISSES · VIDÉO DE DÉMONSTRATION</span><h2>Un geste après l’autre.</h2></div></div><div className="reel-card"><video src={previewVideo} poster={photos.atelier} muted loop autoPlay playsInline controls aria-label="Les mains déposent des croissants sur une plaque"/><div><span className="eyebrow">LE GESTE DU JOUR</span><h3>Avant le four, chaque croissant trouve sa place.</h3><p>Clip de démonstration de l’atelier.</p></div></div></section>
    <section className="newsletter-section"><div><span className="eyebrow eyebrow-light">UNE RECETTE POUR VOTRE PROCHAINE FOURNÉE</span><h2>Un peu de douceur dans votre boîte mail.</h2><p>Recevez une recette gratuite et les nouveautés de l’atelier.</p></div><form onSubmit={event=>{event.preventDefault();setNewsletter(true)}}><input type="email" required placeholder="Votre adresse e-mail" aria-label="Votre adresse e-mail"/><button className="button button-light">{newsletter?'Inscription enregistrée':'Recevoir la recette'} <ArrowRight size={16}/></button>{newsletter&&<small role="status">Inscription de démonstration enregistrée sur cet appareil.</small>}</form></section>
    <section className="content-section journal-section"><div className="section-heading journal-heading"><div><span className="eyebrow">LES CARNETS DE L’ATELIER</span><h2>Vlog et articles</h2><p>Petites astuces, gestes filmés et nouvelles de l’atelier.</p></div><Link to="/journal" className="section-link">Voir le journal <ArrowRight size={16}/></Link></div>
      <div className="story-filters" role="group" aria-label="Filtrer les articles">{['Toutes',...Array.from(new Set(stories.filter(story => story.status === 'Publié').map(story => story.category)))].map(item => <button key={item} onClick={() => setStoryFilter(item)} className={`filter-pill ${storyFilter === item ? 'selected' : ''}`}>{item}</button>)}</div>
      <div className="story-grid">{visibleStories.map(story => <StoryCard key={story.id} story={story}/>)}</div>
    </section>
    <section className="cta-strip"><div><span className="eyebrow eyebrow-light">VOTRE PROCHAINE CRÉATION COMMENCE ICI</span><h2>Quelque chose vous fait envie ?</h2></div><Link to="/commande-gateau" className="button button-light">Commander un gâteau <ArrowRight size={16}/></Link></section>
  </>;
}

function ShopPage({ products, onAdd, initialFilter }: { products: Product[]; onAdd: (id: string) => void; initialFilter?: string }) {
  const [term, setTerm] = useState('');
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const queryFilter = params.get('type') === 'Formation' ? 'Formations' : params.get('type') === 'E-book' ? 'E-books' : params.get('type');
  const [filter, setFilter] = useState(initialFilter ?? queryFilter ?? 'Tout voir');
  useEffect(() => { setFilter(initialFilter ?? queryFilter ?? 'Tout voir'); }, [initialFilter, queryFilter]);
  const categories = ['Tout voir', 'Formations', 'E-books', 'Gâteaux'];
  const filterCategory: Record<string, ProductType | null> = { 'Tout voir': null, 'Formations': 'Formation', 'E-books': 'E-book', 'Gâteaux': 'Pâtisserie' };
  const filtered = products.filter(product => (!filterCategory[filter] || product.category === filterCategory[filter]) && `${product.title} ${product.category}`.toLowerCase().includes(term.toLowerCase()));
  return <div className="page-content shop-page"><div className="page-intro"><div className="breadcrumb"><Link to="/">Accueil</Link><ChevronRight size={13}/> Boutique</div><span className="eyebrow">LA BOUTIQUE DE L’ATELIER</span><h1>De quoi vous<br className="mobile-break"/> régaler ?</h1><p>Une petite gourmandise, un nouveau geste à apprendre ou un guide à garder près du four.</p></div>
    <div className="shop-controls"><label className="search-box"><Search size={18}/><input value={term} onChange={event => setTerm(event.target.value)} placeholder="Rechercher une création…" aria-label="Rechercher dans la boutique"/><kbd>⌘ K</kbd></label><div className="shop-filters" role="group" aria-label="Filtrer par catégorie"><Filter size={16}/>{categories.map(category => <button className={`filter-pill ${filter === category ? 'selected' : ''}`} onClick={() => setFilter(category)} key={category}>{category}</button>)}</div></div>
    <div className="shop-results"><span>{filtered.length} {filtered.length === 1 ? 'création' : 'créations'}</span><span>Trier : <button className="sort-button">Les plus appréciés <ChevronDown size={14}/></button></span></div>
    {filtered.length > 0 ? <div className="product-grid shop-grid">{filtered.map(product => <ProductCard key={product.id} product={product} onAdd={onAdd}/>)}</div> : <div className="empty-state"><Search size={26}/><h3>Aucune création trouvée</h3><p>Essayez un autre mot ou choisissez une autre catégorie.</p><button className="button button-outline" onClick={() => {setTerm(''); setFilter('Tout voir')}}>Voir toute la boutique</button></div>}
  </div>;
}

function CoursePage({ products, onAdd }: { products: Product[]; onAdd: (id: string) => void }) {
  const settings = useSiteSettings();
  const { slug } = useParams();
  const product = products.find(item => item.slug === slug && item.category === 'Formation');
  const courseProductId = product?.id;
  const [saved, setSaved] = useState(false);
  const [videoBusy, setVideoBusy] = useState(false);
  const [videoMsg, setVideoMsg] = useState('');
  const [fullVideoUrl, setFullVideoUrl] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [curriculum, setCurriculum] = useState<CourseCurriculum | null>(null);
  const [previewLesson, setPreviewLesson] = useState<{ lesson: CourseLesson; video: LessonVideoPayload } | null>(null);
  const [previewBusyId, setPreviewBusyId] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState('');
  useEffect(() => {
    let active = true;
    setPreviewUrl('');
    if (!supabase || !product?.previewPath) return;
    void supabase.storage.from('course-videos-private').createSignedUrl(product.previewPath, 3600)
      .then(({ data }) => { if (active && data?.signedUrl) setPreviewUrl(data.signedUrl); })
      .catch(() => undefined);
    return () => { active = false; };
  }, [product?.previewPath]);
  useEffect(() => {
    let active = true;
    setCurriculum(null);
    setPreviewLesson(null);
    setPreviewError('');
    if (!courseProductId || !supabase) return;
    void fetchCourseCurriculum(courseProductId)
      .then(data => { if (active) setCurriculum(data); })
      .catch(() => undefined);
    return () => { active = false; };
  }, [courseProductId]);
  if (!product) return <div className="page-content empty-state"><h1>Formation introuvable.</h1><Link to="/" className="button button-primary">Retour à l’accueil</Link></div>;
  const previewSrc = previewUrl || product.assetUrl || previewVideo;
  const isFree = (product.price ?? 0) === 0;
  const course = courseDetails[product.slug];
  const faq = course?.faq ?? defaultCourseFaq;
  const programLessons = curriculum?.sections.reduce((total, section) => total + section.lessons.length, 0) ?? 0;
  const accessPercent = curriculum?.product.has_access
    ? lessonProgressPercent(curriculum.progress.completed, curriculum.progress.total)
    : 0;

  const loadLessonPreview = async (lesson: CourseLesson) => {
    setPreviewBusyId(lesson.id);
    setPreviewError('');
    try {
      const video = await fetchLessonVideo(lesson.id);
      setPreviewLesson({ lesson, video });
      // La vidéo de la formation cède la place à l'aperçu ; le bouton
      // « Voir la vidéo complète » reste ainsi disponible pour revenir.
      setFullVideoUrl('');
    } catch (error) {
      setPreviewError(error instanceof Error ? error.message : 'Aperçu indisponible.');
    } finally {
      setPreviewBusyId(null);
    }
  };

  const loadFullVideo = async (download = false) => {
    if (!supabase) { setVideoMsg('Connexion requise pour la vidéo complète.'); return; }
    setVideoBusy(true); setVideoMsg('');
    try {
      const { data } = await supabase.auth.getSession();
      const res = await fetch(`/.netlify/functions/secure-video?product_id=${encodeURIComponent(product.id)}`, { headers: data.session?.access_token ? { Authorization: `Bearer ${data.session.access_token}` } : {} });
      const out: { videoUrl?: string; playerUrl?: string; error?: string } | null = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(out?.error || (res.status === 404
          ? 'Le service vidéo n’est pas disponible sur ce serveur.'
          : 'Vidéo indisponible.'));
      }
      if (out?.playerUrl) { window.open(out.playerUrl, '_blank', 'noopener'); return; }
      const videoUrl = out?.videoUrl;
      if (!videoUrl) throw new Error(out?.error || 'Vidéo indisponible.');
      setPreviewLesson(null);
      setPreviewError('');
      setFullVideoUrl(videoUrl);
      if (download) {
        const fileRes = await fetch(videoUrl);
        const blob = await fileRes.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a'); a.href = url; a.download = `${product.slug || 'formation'}.mp4`;
        document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
      }
    } catch (e) { setVideoMsg(e instanceof Error ? e.message : 'Vidéo indisponible.'); }
    finally { setVideoBusy(false); }
  };
  return <div className="page-content course-page">
    <div className="breadcrumb">
      <Link to="/boutique">Boutique</Link><ChevronRight size={13}/> Formations <ChevronRight size={13}/> {product.title}
    </div>

    <div className="course-layout">
      <div className="course-main">
        <div className="course-video">
          {previewLesson?.video.playerUrl
            ? <iframe
              className="course-video-frame"
              src={previewLesson.video.playerUrl}
              title={`Aperçu de la leçon ${previewLesson.lesson.title}`}
              allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              allowFullScreen
            />
            : <video
              controls
              playsInline
              preload="metadata"
              poster={product.image}
              aria-label={previewLesson
                ? `Aperçu de la leçon : ${previewLesson.lesson.title}`
                : fullVideoUrl
                  ? `Vidéo complète : ${product.title}`
                  : `Aperçu gratuit : ${product.title}`}
              src={previewLesson?.video.videoUrl || fullVideoUrl || previewSrc}
              controlsList="nodownload"
              onContextMenu={event => event.preventDefault()}
            >
              Votre navigateur ne prend pas en charge la lecture vidéo.
            </video>}
          <span className="video-label">
            <CirclePlay size={14}/> {previewLesson
              ? `APERÇU · ${previewLesson.lesson.title}`
              : fullVideoUrl
                ? 'VIDÉO COMPLÈTE'
                : (product.previewPath ? 'APERÇU GRATUIT' : 'APERÇU')}
          </span>
          <p className="video-lock-note">
            <LockKeyhole size={14}/> {previewLesson
              ? 'Aperçu gratuit de cette leçon.'
              : fullVideoUrl
                ? 'Accès confirmé.'
                : isFree
                  ? 'Vidéo complète gratuite après connexion.'
                  : 'Vidéo complète disponible après achat confirmé.'}
          </p>
          {previewError && <p className="form-message" role="status">{previewError}</p>}
        </div>

        <div className="course-title-row">
          <div>
            <span className="eyebrow">{settings.business_name} · FORMATION CULINAIRE EN LIGNE</span>
            <h1>{product.title}</h1>
            <p className="course-subtitle">{course?.lead ?? product.description}</p>
          </div>
          <button className={`icon-action ${saved ? 'saved' : ''}`} onClick={() => setSaved(!saved)} aria-label={saved ? 'Retiré des favoris' : 'Ajouter aux favoris'}>
            <Heart size={20} fill={saved ? 'currentColor' : 'none'}/>
          </button>
        </div>

        <div className="course-facts">
          <span><Video size={16}/> {programLessons ? `${programLessons} leçons vidéo` : course ? `${course.lessons.length} leçons vidéo` : 'Vidéos à la demande'}</span><i/>
          <span><BookOpen size={16}/> Accès à vie</span><i/>
          <span><UserRound size={16}/> Tous niveaux</span>
        </div>

        {course && <section className="course-presentation" aria-labelledby="course-presentation-title">
          <span className="eyebrow">PRÉSENTATION</span>
          <h2 id="course-presentation-title">La formation en détail</h2>
          <div className="course-presentation-text">
            {course.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
          </div>
          <div className="course-audience">
            <h3>À qui s’adresse cette formation</h3>
            <ul>
              {course.audience.map(item => <li key={item}><Check size={16}/> {item}</li>)}
            </ul>
          </div>
        </section>}

        {(course || programLessons > 0) && <section className="learn-card" aria-labelledby="course-program-title">
          <span className="eyebrow">PROGRAMME · {programLessons || course?.lessons.length || 0} LEÇONS</span>
          <h2 id="course-program-title">Ce que vous allez apprendre</h2>
          {curriculum?.sections.length
            ? <div className="public-curriculum">
              {curriculum.sections.map((section, sectionIndex) => {
                const offset = curriculum.sections
                  .slice(0, sectionIndex)
                  .reduce((total, item) => total + item.lessons.length, 0);
                return <div className="public-module" key={section.id}>
                  <div className="public-module-head">
                    <span className="public-module-index">{String(sectionIndex + 1).padStart(2, '0')}</span>
                    <h3>{section.title}</h3>
                    <small>{section.lessons.length} {section.lessons.length === 1 ? 'leçon' : 'leçons'}</small>
                  </div>
                  <ul>
                    {section.lessons.map((lesson, lessonIndex) => <li key={lesson.id} className={lesson.is_preview ? 'is-preview' : ''}>
                      <span className="public-lesson-icon">
                        {lesson.is_preview ? <CirclePlay size={15}/> : <LockKeyhole size={14}/>}
                      </span>
                      <div>
                        <b>{String(offset + lessonIndex + 1).padStart(2, '0')} · {lesson.title}</b>
                        <small>{[
                          formatLessonDuration(lesson.duration_seconds),
                          lesson.is_preview ? 'Aperçu gratuit' : 'Réservé aux inscrits',
                        ].filter(Boolean).join(' · ')}</small>
                      </div>
                      {lesson.is_preview && lesson.has_video && <button
                        type="button"
                        className="public-lesson-preview"
                        onClick={() => void loadLessonPreview(lesson)}
                        disabled={previewBusyId === lesson.id}
                      >{previewBusyId === lesson.id ? 'Chargement…' : 'Regarder'}</button>}
                    </li>)}
                  </ul>
                </div>;
              })}
            </div>
            : course
              ? <div className="curriculum-list">
                {course.lessons.map((lesson, index) => <span key={lesson}>{String(index + 1).padStart(2, '0')} · {lesson}</span>)}
              </div>
              : <p className="course-subtitle">Le programme sera publié prochainement.</p>}
          {course?.outcomes?.length ? <div className="learn-list">
            {course.outcomes.map(outcome => <span key={outcome}><Check size={17}/> {outcome}</span>)}
          </div> : null}
        </section>}

        {course && <section className="course-includes" aria-labelledby="course-includes-title">
          <span className="eyebrow">CE QUI EST INCLUS</span>
          <h2 id="course-includes-title">Votre accès</h2>
          <ul className="course-includes-list">
            {course.includes.map(item => <li key={item}><Check size={17}/> {item}</li>)}
          </ul>
        </section>}
      </div>

      <aside className="course-aside">
        <div className="course-purchase">
          {curriculum?.product.has_access
            ? <>
              <span className="eyebrow">VOTRE FORMATION</span>
              <div className="course-access-progress">
                <b>{curriculum.progress.completed}/{curriculum.progress.total} leçons terminées</b>
                <span>{accessPercent} %</span>
              </div>
              <span
                className="progress-track"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={accessPercent}
                aria-label="Progression de la formation"
              ><span style={{ width: `${accessPercent}%` }}/></span>
              <Link to={`/compte/formations/${product.id}`} className="button button-primary full-button">
                Reprendre mon cours <ArrowRight size={16}/>
              </Link>
              <Link to="/compte/achats" className="button button-outline full-button">Mes achats</Link>
            </>
            : <>
              <span className="eyebrow">{isFree ? 'GRATUIT' : 'ACCÈS ILLIMITÉ'}</span>
              <div className="course-price">{isFree ? '0 FCFA' : money(product.price)}</div>
              <span className="price-detail">{isFree ? 'Connexion requise · accès formation' : 'Paiement unique · accès à vie'}</span>
              {!fullVideoUrl
                ? <button className="button button-primary full-button" onClick={() => void loadFullVideo(false)} disabled={videoBusy}><CirclePlay size={16}/> {videoBusy ? 'Chargement…' : 'Voir la vidéo complète'}</button>
                : <button className="button button-primary full-button" onClick={() => void loadFullVideo(true)} disabled={videoBusy}><ArrowDown size={16}/> {videoBusy ? 'Préparation…' : 'Télécharger la vidéo'}</button>}
              {!isFree && <button className="button button-outline full-button" onClick={() => onAdd(product.id)}>Acheter la formation <ArrowRight size={16}/></button>}
            </>}
          {videoMsg && <p className="form-message" role="status">{videoMsg}</p>}
          <div className="accepted-payment">
            {settings.payment_methods.map(code => <span key={code}>{code === 'card' ? <CreditCard size={16}/> : <Wallet size={16}/>} {paymentMethodLabel(code)}</span>)}
          </div>
          <div className="secure-note">
            <LockKeyhole size={14}/> {curriculum?.product.has_access
              ? 'Votre accès est actif.'
              : isFree
                ? 'Vidéo accessible après connexion.'
                : 'Paiement confirmé requis pour la vidéo complète.'}
          </div>
        </div>
        <div className="course-help">
          <span>Une question avant de commencer ?</span>
          <a href={whatsappUrl(settings)} target="_blank" rel="noreferrer">Parler à l’atelier <ArrowUpRight size={14}/></a>
        </div>
      </aside>
    </div>

    {faq.length > 0 && <section className="course-faq" aria-labelledby="course-faq-title">
      <div className="course-faq-heading">
        <span className="eyebrow">QUESTIONS FRÉQUENTES</span>
        <h2 id="course-faq-title">Avant de commencer</h2>
        <p>Les réponses aux questions les plus courantes sur l’accès, le paiement et le déroulé de la formation.</p>
      </div>
      <div className="faq-list">
        {faq.map(item => <details className="faq-item" key={item.question}>
          <summary>
            <span>{item.question}</span>
            <ChevronDown size={18} aria-hidden="true"/>
          </summary>
          <p>{item.answer}</p>
        </details>)}
      </div>
    </section>}
  </div>;
}

function CakeOrderPage() {
  const [submitted,setSubmitted]=useState(false); const [delivery,setDelivery]=useState('Livraison'); const [budget,setBudget]=useState('25000'); const [zone,setZone]=useState('Cotonou centre'); const [fileName,setFileName]=useState('');
  const fee=delivery==='Livraison'?(zone==='Cotonou centre'?1500:3000):0; const deposit=Math.round((Number(budget)+fee)*0.3);
  if(submitted) return <div className="page-content payment-success"><span className="eyebrow">DEMANDE DE DÉMONSTRATION</span><h1>Votre idée est notée.</h1><p>Demande enregistrée uniquement dans cette maquette. L’acompte indicatif de {money(deposit)} n’a pas été payé.</p><Link to="/" className="button button-primary">Retour à l’accueil</Link></div>;
  return <div className="page-content custom-order-page"><div className="breadcrumb"><Link to="/">Accueil</Link><ChevronRight size={13}/> Gâteau sur mesure</div><span className="eyebrow">UNE CRÉATION POUR VOTRE MOMENT</span><h1>Parlons de votre gâteau.</h1><p>Indiquez vos envies : l’atelier vous recontactera pour confirmer la faisabilité et le devis.</p><form className="custom-order-form" onSubmit={e=>{e.preventDefault();setSubmitted(true)}}><label className="field-label">Date souhaitée<input type="date" required min={new Date().toISOString().slice(0,10)}/></label><label className="field-label">Nombre de parts<input type="number" min="4" max="200" defaultValue="12" required/></label><label className="field-label">Thème / occasion<input required placeholder="Anniversaire, mariage, couleurs…"/></label><label className="field-label">Budget indicatif<select value={budget} onChange={e=>setBudget(e.target.value)}><option value="25000">25 000 FCFA</option><option value="40000">40 000 FCFA</option><option value="60000">60 000 FCFA</option><option value="100000">100 000 FCFA et plus</option></select></label><label className="field-label field-full">Photo d’inspiration<input type="file" accept="image/*" onChange={e=>setFileName(e.target.files?.[0]?.name||'')}/><small>{fileName||'Facultatif · JPG ou PNG'}</small></label><fieldset className="delivery-choice"><legend>Livraison ou retrait</legend><label><input type="radio" checked={delivery==='Livraison'} onChange={()=>setDelivery('Livraison')}/> Livraison</label><label><input type="radio" checked={delivery==='Retrait à l’atelier'} onChange={()=>setDelivery('Retrait à l’atelier')}/> Retrait à l’atelier</label></fieldset>{delivery==='Livraison'&&<label className="field-label">Zone de livraison<select value={zone} onChange={e=>setZone(e.target.value)}><option>Cotonou centre</option><option>Abomey-Calavi</option><option>Autre zone</option></select></label>}<div className="deposit-summary"><span>Frais estimés : <b>{money(fee)}</b></span><span>Acompte indicatif (30 %) : <b>{money(deposit)}</b></span><small>Mobile Money · aucun paiement réel dans cette maquette</small></div><button className="button button-primary field-full" type="submit">Envoyer ma demande <ArrowRight size={16}/></button></form></div>;
}

function CartPage({ cart, products, setCart, onPaid }: { cart: CartLine[]; products: Product[]; setCart: (cart: CartLine[]) => void; onPaid: (order: Order) => void }) {
  const settings = useSiteSettings();
  const paymentOptions = settings.payment_methods.map(code => ({ code, ...PAYMENT_METHODS[code], icon: code === 'card' ? CreditCard : Wallet }));
  const [method, setMethod] = useState(settings.payment_methods[0]);
  const activeMethod = settings.payment_methods.includes(method) ? method : (settings.payment_methods[0] ?? 'mtn');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [complete, setComplete] = useState(false);
  const [confirmedOnline, setConfirmedOnline] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    void supabase.auth.getSession().then(({ data }) => { if (alive) setSessionEmail(data.session?.user.email ?? null); });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setSessionEmail(session?.user.email ?? null));
    return () => { alive = false; data.subscription.unsubscribe(); };
  }, []);
  const lines = cart.map(line => ({ ...line, product: products.find(product => product.id === line.productId) })).filter(line => line.product) as (CartLine & { product: Product })[];
  const total = cartTotal(cart, products);
  const updateQuantity = (id: string, quantity: number) => setCart(setLineQuantity(cart, id, quantity));
  const pay = async (event: FormEvent) => {
    event.preventDefault();
    if (!lines.length) { setMessage('Ajoutez d’abord une création à votre panier.'); return; }
    const digits = phone.trim().replace(/\D/g, '');
    if (digits.length < 8) { setMessage('Saisissez un numéro de téléphone valide pour continuer.'); return; }
    setMessage('');

    const methodCode = activeMethod;
    if (supabaseConfigured && supabase && sessionEmail) {
      setBusy(true);
      try {
        const { data } = await supabase.auth.getSession();
        if (!data.session?.access_token) throw new Error('Session expirée, reconnectez-vous.');
        if (paymentsEnabled) {
          const response = await fetch('/.netlify/functions/create-payment', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session.access_token}` },
            body: JSON.stringify({
              method: methodCode,
              phone: `+229${digits}`,
              email: sessionEmail,
              items: lines.map(line => ({ productId: line.product.slug, quantity: line.quantity })),
            }),
          });
          const result = await response.json().catch(() => ({}));
          if (!response.ok || !result.paymentUrl) throw new Error(result.error || 'Paiement indisponible.');
          if (result.orderId) sessionStorage.setItem('savora-pending-order', String(result.orderId));
          window.location.assign(result.paymentUrl);
          return;
        }
        const { data: orderId, error } = await supabase.rpc('create_client_order', {
          p_items: lines.map(line => ({ slug: line.product.slug, quantity: line.quantity })),
          p_phone: `+229${digits}`,
          p_email: sessionEmail,
        });
        if (error || !orderId) throw new Error(error?.message || 'Commande impossible.');
        setCart([]);
        setConfirmedOnline(true);
        setMessage('Commande enregistrée dans votre compte, en attente de paiement. Aucun contenu n’est débloqué pour le moment.');
        setComplete(true);
        return;
      } catch (error) {
        setMessage(error instanceof Error ? error.message : 'Commande impossible.');
        setBusy(false);
        return;
      }
    }

    const order: Order = {
      id: crypto.randomUUID(),
      date: new Date().toISOString(),
      total,
      items: lines.map(line => `${line.product.title} × ${line.quantity}`),
      payment: PAYMENT_METHODS[activeMethod].name,
      status: 'demo',
    };
    onPaid(order);
    setMessage('Commande de démonstration enregistrée sur cet appareil. Aucun paiement réel n’a été effectué.');
    setComplete(true);
  };
  if (complete) return <div className="page-content checkout-page"><div className="payment-success"><span className="success-mark"><Check size={30}/></span><span className="eyebrow">{confirmedOnline ? 'COMMANDE ENREGISTRÉE' : 'COMMANDE DE DÉMONSTRATION'}</span><h1>Merci pour votre commande.</h1><p>{message}</p><div className="success-order">Votre récapitulatif est disponible dans votre espace client, rubrique Mes achats.</div><div className="hero-actions"><Link to="/compte/achats" className="button button-primary">Voir mes achats <ArrowRight size={16}/></Link><Link to="/boutique" className="button button-outline">Retour à la boutique</Link></div></div></div>;
  return <div className="page-content checkout-page"><div className="breadcrumb"><Link to="/boutique">Boutique</Link><ChevronRight size={13}/> Votre panier</div><div className="checkout-heading"><span className="eyebrow">ON Y EST PRESQUE</span><h1>Votre panier</h1><p>Vérifiez votre sélection, puis choisissez votre moyen de paiement.</p></div>
    {!lines.length ? <div className="empty-cart"><span className="empty-cart-icon"><ShoppingBasket size={25}/></span><h2>Votre panier est encore vide.</h2><p>Il y a sûrement une recette ou une douceur qui vous attend.</p><Link to="/boutique" className="button button-primary">Explorer la boutique <ArrowRight size={16}/></Link></div> : <div className="checkout-layout"><div className="cart-lines"><div className="checkout-step"><span>1</span><div><b>Votre sélection</b><small>{lines.reduce((sum, line) => sum + line.quantity, 0)} article(s)</small></div></div>
      {lines.map(line => <article className="cart-line" key={line.productId}><img src={line.product.image} alt=""/><div className="cart-line-info"><span className="eyebrow">{line.product.category}</span><b>{line.product.title}</b><span>{money(line.product.price)}</span></div><div className="quantity-control"><button onClick={() => updateQuantity(line.productId, line.quantity - 1)} aria-label="Retirer un article"><Minus size={14}/></button><span>{line.quantity}</span><button onClick={() => updateQuantity(line.productId, line.quantity + 1)} aria-label="Ajouter un article"><Plus size={14}/></button></div><button className="remove-line" onClick={() => updateQuantity(line.productId, 0)} aria-label="Supprimer"><X size={17}/></button></article>)}
      <Link to="/boutique" className="continue-shopping"><ArrowDown size={15}/> Continuer mes achats</Link>
    </div><form className="payment-card" onSubmit={pay}><div className="checkout-step"><span>2</span><div><b>Paiement</b><small>Choisissez votre moyen de paiement</small></div></div><div className="payment-options">{paymentOptions.map(option => <label className={`payment-option ${activeMethod === option.code ? 'chosen' : ''}`} key={option.code}><input type="radio" name="method" value={option.code} checked={activeMethod === option.code} onChange={() => setMethod(option.code)}/><span className="radio-dot"/><option.icon size={19}/><span><b>{option.name}</b><small>{option.detail}</small></span>{activeMethod === option.code && <Check className="payment-check" size={17}/>}</label>)}</div><label className="field-label" htmlFor="phone">Numéro de téléphone</label><div className="phone-field"><span>+229</span><input id="phone" type="tel" placeholder="01 90 00 00 00" value={phone} onChange={event => setPhone(event.target.value)} required/></div><p className="payment-hint">Ce numéro sert à vous contacter au sujet de votre commande.</p>
      <div className="order-total"><span>Total à payer</span><b>{money(total)}</b></div>{message && <p className="form-message" role="status">{message}</p>}<button className="button button-primary full-button pay-button" type="submit" disabled={busy}>{busy ? 'Enregistrement…' : supabaseConfigured && sessionEmail && !paymentsEnabled ? `Valider la commande · ${money(total)}` : `Payer ${money(total)}`} <ArrowRight size={16}/></button><div className="secure-note"><LockKeyhole size={14}/> {supabaseConfigured && sessionEmail ? paymentsEnabled ? 'Redirection sécurisée vers FedaPay après validation.' : 'Commande enregistrée sur votre compte · paiement à activer' : 'Commande de démonstration · aucun paiement réel'}</div></form></div>}
  </div>;
}

function PaymentReturnPage({ onConfirmed }: { onConfirmed: () => void }) {
  const [params] = useSearchParams();
  const [state, setState] = useState<'checking'|'paid'|'pending'|'failed'|'unavailable'>('checking');
  const [detail, setDetail] = useState('Nous vérifions la confirmation auprès du serveur.');
  // FedaPay ajoute ses propres paramètres au callback : on ne retient la
  // référence de commande que si c'est un UUID valide, sinon on se rabat sur
  // celle enregistrée avant la redirection.
  const orderId = useMemo(() => {
    const fromUrl = params.get('order') || '';
    const valid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(fromUrl);
    return (valid ? fromUrl : '') || sessionStorage.getItem('savora-pending-order') || '';
  }, [params]);
  useEffect(() => {
    if (!orderId) { setState('unavailable'); setDetail('Référence de commande absente. Consultez votre espace client, rubrique Mes achats, pour vérifier votre commande.'); return; }
    if (!supabase) { setState('unavailable'); setDetail('La vérification du paiement nécessite la configuration Supabase.'); return; }
    const client = supabase;
    let alive = true;
    let timer = 0;
    let attempts = 0;
    const check = async () => {
      const { data: session } = await client.auth.getSession();
      if (!alive) return;
      if (!session.session) { setState('unavailable'); setDetail('Reconnectez-vous pour vérifier cette commande.'); return; }
      // La commande n'est marquée payée que par le webhook FedaPay via
      // mark_order_paid : cette page se contente de relire son statut.
      const { data: order, error } = await client.from('orders').select('status').eq('id', orderId).eq('customer_id', session.session.user.id).maybeSingle();
      if (!alive) return;
      if (error || !order) { setState('unavailable'); setDetail('Commande introuvable ou accès non autorisé.'); return; }
      if (order.status === 'paid') {
        sessionStorage.removeItem('savora-pending-order');
        setState('paid');
        setDetail('Votre paiement est confirmé et vos contenus sont débloqués.');
        onConfirmed();
        return;
      }
      if (order.status === 'failed' || order.status === 'cancelled') {
        setState('failed');
        setDetail('Le paiement n’a pas abouti. Aucun montant n’a été débité.');
        return;
      }
      attempts += 1;
      if (attempts >= 12) { setState('pending'); setDetail('Le paiement est encore en attente de confirmation. Vérifiez votre espace client, rubrique Mes achats, dans quelques minutes.'); return; }
      setDetail(`Paiement en cours de confirmation… (${attempts}/12)`);
      timer = window.setTimeout(() => { void check(); }, 5000);
    };
    void check();
    return () => { alive = false; window.clearTimeout(timer); };
  }, [orderId, onConfirmed]);
  const title = state === 'paid' ? 'Paiement confirmé.' : state === 'failed' ? 'Paiement non abouti.' : state === 'unavailable' ? 'Vérification impossible.' : state === 'pending' ? 'Confirmation en attente.' : 'Vérification du paiement…';
  return <div className="page-content checkout-page"><div className="payment-success" role="status" aria-live="polite"><span className="success-mark">{state === 'paid' ? <Check size={30}/> : <LockKeyhole size={30}/>}</span><span className="eyebrow">RETOUR DE PAIEMENT</span><h1>{title}</h1><p>{detail}</p>{state !== 'paid' && <p className="payment-hint">Référence : {orderId || 'non fournie'}</p>}<div className="hero-actions"><Link to="/compte/achats" className="button button-primary">Voir mes achats <ArrowRight size={16}/></Link><Link to="/boutique" className="button button-outline">Retour à la boutique</Link></div></div></div>;
}

export default function App() {
  const auth = useAuthState();
  const [catalog, setCatalog] = useState<Product[]>(() => readStored(STORAGE_KEYS.products, starterProducts, 'damala-products'));
  const [cart, setCart] = useState<CartLine[]>(() => readStored(STORAGE_KEYS.cart, [], 'damala-cart'));
  const [orders, setOrders] = useState<Order[]>(() => readStored(STORAGE_KEYS.orders, [], 'damala-orders'));
  const [stories, setStories] = useState<Story[]>(() => readStored(STORAGE_KEYS.stories, [
    { id:'demo-feuilletage', slug:'secret-feuilletage', kind:'Article', title:'Le secret d’un feuilletage bien croustillant', category:'Technique', content:'Le secret d’un feuilletage réussi tient à la régularité des gestes, au repos de la pâte et à une température maîtrisée. Travaillez une détrempe froide et laissez-la reposer entre chaque tour.', cover:photos.viennoiseries, coverType:'image', duration:'5 min de lecture', status:'Publié', createdAt:'2026-01-01' },
    { id:'demo-tartes', slug:'fruits-de-saison', kind:'Article', title:'Des fruits de saison, de belles tartes toute l’année', category:'Conseils', content:'Choisissez des fruits mûrs mais fermes, une pâte bien cuite et une crème légère pour faire évoluer vos tartes au fil des saisons.', cover:photos.tart, coverType:'image', duration:'4 min de lecture', status:'Publié', createdAt:'2026-01-02' },
    { id:'demo-atelier', slug:'matinee-atelier-cotonou', kind:'Vlog', title:'Une matinée dans notre atelier à Cotonou', category:'Coulisses', content:'Un aperçu des gestes du matin dans notre atelier de Cotonou.', cover:photos.atelier, coverType:'image', duration:'6 min', status:'Publié', createdAt:'2026-01-03' },
  ], 'damala-stories'));
  const [reviews, setReviews] = useState<Review[]>([]);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [toast, setToast] = useState('');
  useEffect(() => { writeStored(STORAGE_KEYS.products, catalog); }, [catalog]);
  useEffect(() => { writeStored(STORAGE_KEYS.cart, cart); }, [cart]);
  useEffect(() => { writeStored(STORAGE_KEYS.orders, orders); }, [orders]);
  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    const load = async () => {
      const client = supabase;
      if (!client) return;
      let res = await client.from('products').select('id,slug,title,product_type,price_xof,description,cover_url,created_at,video_provider,video_asset_id,preview_video_path,video_asset_path').eq('status','published').order('created_at',{ascending:false});
      let rows = res.data as PublicProductRow[] | null;
      if (res.error && /video_asset_path|preview_video_path|column/i.test(res.error.message)) {
        const fallback = await client.from('products').select('id,slug,title,product_type,price_xof,description,cover_url,created_at,video_provider,video_asset_id').eq('status','published').order('created_at',{ascending:false});
        rows = (fallback.data as PublicProductRow[] | null) ?? null;
        res = fallback as typeof res;
      }
      if (!alive || res.error || !rows?.length) return;
      setCatalog(rows.map(mapProduct));
    };
    void load();
    void (async () => {
      const client = supabase;
      if (!client || !alive) return;
      let query = await client.from('contents').select('id,title,slug,kind,body,cover_url,video_url,status,created_at,categories(name)').eq('status','published').order('created_at',{ascending:false});
      if (query.error && /video_url|column/i.test(query.error.message)) {
        query = await client.from('contents').select('id,title,slug,kind,body,cover_url,status,created_at,categories(name)').eq('status','published').order('created_at',{ascending:false}) as typeof query;
      }
      if (!alive || query.error || !query.data?.length) return;
      const rows = query.data as unknown as PublicContentRow[];
      const mapped = await Promise.all(rows.map(async row => {
        const raw = (row.video_url ?? '').trim();
        if (!raw) return mapContentToStory(row);
        if (isExternalMediaUrl(raw)) return mapContentToStory(row, raw);
        const { data: signed, error: signError } = await client.storage.from('course-videos-private').createSignedUrl(raw, 3600);
        return mapContentToStory(row, signError ? undefined : signed?.signedUrl);
      }));
      if (alive) setStories(mapped);
    })();
    void supabase.from('reviews').select('id,customer_name,rating,message,created_at').eq('status','published').order('created_at',{ascending:false}).limit(12)
      .then(({data,error})=>{ if(!alive||error||!data) return; setReviews(data.map((r:any)=>({id:r.id,name:r.customer_name,rating:r.rating,text:r.message,createdAt:r.created_at}))); });
    void supabase.from('app_settings').select('value').eq('key','business').maybeSingle()
      .then(({data,error})=>{ if(!alive||error||!data) return; setSiteSettings(normalizeSiteSettings(data.value)); });
    return () => { alive = false; };
  }, []);
  const count = useMemo(() => cart.reduce((sum, line) => sum + line.quantity, 0), [cart]);
  const showToast = (message: string) => { setToast(message); window.setTimeout(() => setToast(''), 2800); };
  const addToCart = (id: string) => { const product = catalog.find(item => item.id === id); if (!product) return; setCart(current => current.some(line => line.productId === id) ? current.map(line => line.productId === id ? { ...line, quantity: line.quantity + 1 } : line) : [...current, { productId: id, quantity: 1 }]); showToast(`${product.title} ajouté au panier`); };
  const submitReview = async (rating:number, text:string) => {
    if (!supabase) throw new Error('Mode démonstration : les avis ne peuvent pas être enregistrés sans base de données.');
    const { data } = await supabase.auth.getSession();
    if (!data.session) throw new Error('Connectez-vous pour laisser un avis.');
    const name = data.session.user.user_metadata?.display_name || data.session.user.email?.split('@')[0] || 'Client';
    const { error } = await supabase.from('reviews').insert({ customer_id:data.session.user.id, customer_name:name, rating, message:text.trim(), status:'pending' });
    if (error) throw new Error(error.message);
    return 'Merci. Votre avis sera publié après vérification par l’atelier.';
  };
  const paid = (order: Order) => { setOrders(current => [order, ...current]); setCart([]); };
  const confirmPayment = useCallback(() => setCart([]), []);
  return <SiteSettingsContext.Provider value={siteSettings}><Routes>
    <Route element={<Frame count={count} email={auth.email}/>}>
      <Route index element={<HomePage products={catalog} stories={stories} reviews={reviews} onAdd={addToCart} onReview={submitReview}/>} />
      <Route path="commande-gateau" element={<CakeOrderPage/>} />
      <Route path="boutique" element={<ShopPage products={catalog} onAdd={addToCart}/>} />
      <Route path="formations" element={<ShopPage products={catalog} onAdd={addToCart} initialFilter="Formations"/>} />
      <Route path="ebooks" element={<ShopPage products={catalog} onAdd={addToCart} initialFilter="E-books"/>} />
      <Route path="ebook/:slug" element={<EbookPage products={catalog} onAdd={addToCart}/>} />
      <Route path="connexion" element={<AuthPage/>} />
      <Route path="formation/:slug" element={<CoursePage products={catalog} onAdd={addToCart}/>} />
      <Route path="panier" element={<CartPage cart={cart} products={catalog} setCart={setCart} onPaid={paid}/>} />
      <Route path="paiement/retour" element={<PaymentReturnPage onConfirmed={confirmPayment}/>} />
      <Route path="article/:slug" element={<ArticleRoute stories={stories}/>} />
      <Route path="journal" element={<JournalPage stories={stories}/>} />
      <Route path="*" element={<div className="page-content empty-state"><h1>Cette page n’existe pas.</h1><Link to="/" className="button button-primary">Retour à l’accueil</Link></div>} />
    </Route>
    <Route path="achats" element={<Navigate to="/compte/achats" replace/>} />
    <Route element={<AccountGate/>}>
      <Route path="compte" element={<AccountShell/>}>
        <Route index element={<AccountOverview/>} />
        <Route path="achats" element={<AccountPurchases/>} />
        <Route path="formations" element={<AccountFormations/>} />
        <Route path="formations/:productId" element={<CoursePlayer/>} />
        <Route path="commandes" element={<AccountOrders/>} />
        <Route path="profil" element={<AccountProfile/>} />
        <Route path="*" element={<Navigate to="/compte" replace/>} />
      </Route>
    </Route>
  </Routes><Toast message={toast}/></SiteSettingsContext.Provider>;
}

function JournalPage({ stories }: { stories: Story[] }) { const settings = useSiteSettings(); const [category,setCategory]=useState('Toutes'); const items=stories.filter(s=>s.status==='Publié'&&(category==='Toutes'||s.category===category)); const categories=['Toutes',...Array.from(new Set(stories.filter(s=>s.status==='Publié').map(s=>s.category)))]; return <div className="page-content"><div className="page-intro"><span className="eyebrow">{settings.business_name} · LE JOURNAL</span><h1>Vidéos, recettes et gestes.</h1><p>Des idées pour cuisiner et apprendre à votre rythme.</p></div><div className="story-filters">{categories.map(c=><button key={c} className={`filter-pill ${category===c?'selected':''}`} onClick={()=>setCategory(c)}>{c}</button>)}</div><div className="story-grid">{items.map(story=><StoryCard story={story} key={story.id}/>)}</div><div className="newsletter-section"><div><h2>Une recette gratuite à découvrir</h2><p>Inscription de démonstration uniquement.</p></div></div></div>; }
function ArticleRoute({ stories }: { stories: Story[] }) { const { slug } = useParams(); return <ArticlePage story={stories.find(item => item.slug === slug)}/>; }
function ArticlePage({ story }: { story?: Story }) {
  const cover = useMediaSource(story?.cover || '');
  const video = useMediaSource(story?.video || '');
  if (!story || story.status !== 'Publié') return <div className="page-content empty-state"><h1>Cette histoire n’est pas disponible.</h1><Link to="/" className="button button-primary">Retour à l’accueil</Link></div>;
  return <article className="page-content"><div className="breadcrumb"><Link to="/">Accueil</Link><ChevronRight size={13}/> {story.category}</div><span className="eyebrow">{story.kind.toUpperCase()} · {story.category}</span><h1>{story.title}</h1>{video || (story.cover && story.coverType === 'video') ? <video controls playsInline src={video || cover} poster={video && story.cover ? story.cover : undefined} style={{width:'100%',maxHeight:560,borderRadius:20}}/> : story.cover && <img src={cover} alt={story.title} style={{width:'100%',maxHeight:560,objectFit:'cover',borderRadius:20}}/>}<div style={{maxWidth:760,margin:'32px auto',whiteSpace:'pre-wrap',lineHeight:1.8}}>{story.content}</div><ShareButtons title={story.title}/><Link to="/journal" className="button button-outline">Retour au journal</Link></article>;
}
function Toast({ message }: { message: string }) {
  return message ? <div className="toast" role="status"><span><Check size={17}/></span>{message}</div> : null;
}
