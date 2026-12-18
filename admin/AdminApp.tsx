import { FormEvent, useEffect, useState } from 'react';
import { ArrowLeft, BookOpen, Eye, EyeOff, FileText, FolderPlus, GraduationCap, LogOut, Package, Pencil, Settings, ShieldCheck, ShoppingCart, Star, Trash2, UserPlus } from 'lucide-react';
import { AdminCourseManager } from './AdminCourseManager';
import { UploadProgress } from './UploadProgress';
import { MINIMUM_PASSWORD_LENGTH, isPasswordLongEnough } from '../src/lib/password';
import { uploadWithProgress } from '../src/lib/uploadProgress';
import { canAdminActOnOrder, orderStatusLabel } from '../src/lib/orderStatus';
import { PAYMENT_METHOD_CODES, PAYMENT_METHODS, digitsOnly, isValidEmail, normalizeLogoUrl, normalizeSiteSettings, normalizeSocialUrl } from '../src/lib/siteSettings';
import type { SiteSettings } from '../src/lib/siteSettings';
import { supabase, supabaseConfigured } from '../src/lib/supabase';
import './admin.css';

let signingOut = false;

type Category = { id: string; name: string; kind: 'product'|'content' };
type Product = { id: string; title: string; product_type: string; price_xof: number; status: string; category_id: string; description?: string|null; cover_url?: string|null; video_provider?: string|null; video_asset_id?: string|null; ebook_asset_path?: string|null; video_asset_path?: string|null; preview_video_path?: string|null };
type Content = { id: string; title: string; kind: string; status: string; category_id: string };
type AdminOrder = { id: string; created_at: string; status: string; amount_xof: number; customer_email: string; customer_phone: string; order_items: { title_snapshot: string; quantity: number; unit_price_xof: number }[] };
type Tab = 'catalogue'|'formations'|'journal'|'categories'|'orders'|'reviews'|'settings'|'profile';
type AdminReview = { id: string; created_at: string; customer_name: string; rating: number; message: string; status: string };
const emptyProduct = { title:'', product_type:'formation', price_xof:'', category_id:'', description:'', cover_url:'', status:'draft', video_provider:'bunny', video_asset_id:'', ebook_asset_path:'', video_asset_path:'', preview_video_path:'' };
const emptyContent = { title:'', kind:'article', category_id:'', body:'', cover_url:'', video_url:'', status:'draft' };

export default function AdminApp() {
  const client = supabase;
  const [sessionEmail,setSessionEmail]=useState<string|null>(null);
  const [adminRole,setAdminRole]=useState<string|null>(null);
  const [checking,setChecking]=useState(true);
  const authorized=adminRole==='admin'||adminRole==='manager';
  const fullAdmin=adminRole==='admin';
  const [email,setEmail]=useState('');const [password,setPassword]=useState('');const [showPassword,setShowPassword]=useState(false);
  const [notice,setNotice]=useState('');const [busy,setBusy]=useState(false);
  const [tab,setTab]=useState<Tab>('catalogue');const [categories,setCategories]=useState<Category[]>([]);const [products,setProducts]=useState<Product[]>([]);const [contents,setContents]=useState<Content[]>([]);const [orders,setOrders]=useState<AdminOrder[]>([]);
  const [editingProductId,setEditingProductId]=useState<string|null>(null);const [product,setProduct]=useState(emptyProduct);const [content,setContent]=useState(emptyContent);const [settings,setSettings]=useState<SiteSettings>(()=>normalizeSiteSettings(null));
  const [reviews,setReviews]=useState<AdminReview[]>([]);
  const [categoryName,setCategoryName]=useState('');const [inviteEmail,setInviteEmail]=useState('');const [oldPassword,setOldPassword]=useState('');const [newPassword,setNewPassword]=useState('');
  const [videoUpload,setVideoUpload]=useState<{kind:'full'|'preview';fileName:string;percent:number}|null>(null);
  const [contentVideoUpload,setContentVideoUpload]=useState<{fileName:string;percent:number}|null>(null);

  const loadData=async()=>{
    if(!client)return;
    const baseSelect='id,title,product_type,price_xof,status,category_id,description,cover_url,video_provider,video_asset_id,ebook_asset_path';
    const fullSelect=`${baseSelect},video_asset_path,preview_video_path`;
    const fullQuery=await client.from('products').select(fullSelect).order('created_at',{ascending:false});
    const baseQuery=fullQuery.error?await client.from('products').select(baseSelect).order('created_at',{ascending:false}):null;
    const itemRows=((baseQuery?baseQuery.data:fullQuery.data)??[]) as unknown as Product[];
    const itemError=baseQuery?baseQuery.error:fullQuery.error;
    const [cats,posts,business,commandes,avis]=await Promise.all([
      client.from('categories').select('id,name,kind').order('name'),
      client.from('contents').select('id,title,kind,status,category_id').order('created_at',{ascending:false}),
      client.from('app_settings').select('value').eq('key','business').maybeSingle(),
      client.from('orders').select('id,created_at,status,amount_xof,customer_email,customer_phone,order_items(title_snapshot,quantity,unit_price_xof)').order('created_at',{ascending:false}),
      client.from('reviews').select('id,created_at,customer_name,rating,message,status').order('created_at',{ascending:false}),
    ]);
    if(cats.error||itemError||posts.error){setNotice(cats.error?.message||itemError?.message||posts.error?.message||'Chargement impossible.');return;}
    setCategories(cats.data as Category[]);setProducts(itemRows);setContents(posts.data as Content[]);setOrders((commandes.data ?? []) as AdminOrder[]);setReviews((avis.data ?? []) as AdminReview[]);
    const businessSettings=business.data?.value;
    if(businessSettings)setSettings(normalizeSiteSettings(businessSettings));
  };
  const verifySession=async()=>{
    if(signingOut)return;
    if(!client){setChecking(false);return;}
    const {data}=await client.auth.getSession();
    if(!data.session){setSessionEmail(null);setAdminRole(null);setChecking(false);return;}
    const profile=await client.from('profiles').select('role').eq('id',data.session.user.id).maybeSingle();
    const role=profile.data?.role??'customer';
    setSessionEmail(data.session.user.email??null);setAdminRole(role);setChecking(false);
    if(role==='admin'||role==='manager'){
      void loadData();
      if(tab==='settings'&&role!=='admin')setTab('catalogue');
    }else{
      setNotice('Ce compte ne dispose pas d’un rôle administrateur. Connectez-vous avec un compte autorisé.');
    }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- verifySession et client sont stables pour la session admin
  useEffect(()=>{void verifySession();if(!client)return;const {data}=client.auth.onAuthStateChange(()=>{void verifySession();});return()=>data.subscription.unsubscribe();},[]);

  const login=async(e:FormEvent)=>{e.preventDefault();if(!client)return;setBusy(true);setNotice('');const {error}=await client.auth.signInWithPassword({email:email.trim(),password});setBusy(false);if(error){setNotice('Connexion refusée. Vérifiez vos identifiants et réessayez.');return;}await verifySession();};
  const logout=async()=>{signingOut=true;await client?.auth.signOut();setAdminRole(null);setSessionEmail(null);setNotice('Session fermée.');setChecking(false);signingOut=false;};
  const saveProduct=async(e:FormEvent)=>{
    e.preventDefault();
    if(!client)return;
    setBusy(true);setNotice('');
    const slug=product.title.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
    const row:Record<string,unknown>={title:product.title.trim(),slug,product_type:product.product_type,price_xof:Number(product.price_xof),category_id:product.category_id,description:product.description,cover_url:product.cover_url||null,status:product.status,video_provider:product.product_type==='formation'?product.video_provider:null,video_asset_id:product.video_asset_id||null,ebook_asset_path:product.product_type==='ebook'?product.ebook_asset_path||null:null,video_asset_path:product.product_type==='formation'?product.video_asset_path||null:null,preview_video_path:product.product_type==='formation'?product.preview_video_path||null:null};
    if(editingProductId){
      // Le slug reste stable en modification pour ne pas casser les URL publiques déjà partagées.
      delete row.slug;
      row.updated_at=new Date().toISOString();
    }
    const write=(payload:Record<string,unknown>)=>editingProductId
      ? client.from('products').update(payload).eq('id',editingProductId).select('id').single()
      : client.from('products').insert(payload).select('id').single();
    let result=await write(row);
    if(result.error && /video_asset_path|preview_video_path|column/i.test(result.error.message)){
      const {video_asset_path:_video,preview_video_path:_preview,...legacy}=row;
      result=await write(legacy);
    }
    const error=result.error;
    // Les leçons sont gérées dans l'onglet Formations : aucune leçon implicite.
    if(error)setNotice(error.message);else setNotice(editingProductId?'Produit modifié.':'Produit enregistré. Composez son programme dans l’onglet Formations.');
    setBusy(false);
    if(!error){setProduct(emptyProduct);setEditingProductId(null);await loadData();}
  };
  const startEditProduct=(item:Product)=>{
    setEditingProductId(item.id);
    setProduct({
      title:item.title,
      product_type:item.product_type,
      price_xof:String(item.price_xof),
      category_id:item.category_id,
      description:item.description??'',
      cover_url:item.cover_url??'',
      status:item.status,
      video_provider:item.video_provider??'bunny',
      video_asset_id:item.video_asset_id??'',
      ebook_asset_path:item.ebook_asset_path??'',
      video_asset_path:item.video_asset_path??'',
      preview_video_path:item.preview_video_path??'',
    });
    setNotice('Produit chargé pour modification.');
  };
  const cancelEditProduct=()=>{setEditingProductId(null);setProduct(emptyProduct);setNotice('Modification annulée.');};
  const deleteProduct=async(item:Product)=>{
    if(!client)return;
    if(!window.confirm(`Supprimer définitivement « ${item.title} » ? Les modules, les leçons et les fichiers de ce produit seront aussi supprimés.`))return;
    setBusy(true);setNotice('');
    const [orderRefs,accessRefs]=await Promise.all([
      client.from('order_items').select('id').eq('product_id',item.id).limit(1),
      client.from('user_entitlements').select('id').eq('product_id',item.id).limit(1),
    ]);
    if(orderRefs.error||accessRefs.error){setBusy(false);setNotice(orderRefs.error?.message||accessRefs.error?.message||'Vérification des commandes impossible.');return;}
    if((orderRefs.data?.length??0)>0||(accessRefs.data?.length??0)>0){
      setBusy(false);
      setNotice('Suppression refusée : ce produit figure dans des commandes ou des achats. Masquez-le pour le retirer de la boutique sans casser l’historique.');
      return;
    }
    const lessonResult=await client.from('lessons').select('video_asset_path').eq('product_id',item.id);
    const lessonRows=(lessonResult.data??[]) as { video_asset_path?: string|null }[];
    const {error}=await client.from('products').delete().eq('id',item.id);
    if(error){setBusy(false);setNotice(error.message);return;}
    const coverPrefix='/storage/v1/object/public/product-images/';
    const imagePaths:string[]=[];
    if(item.cover_url?.includes(coverPrefix)){
      const rawPath=item.cover_url.split(coverPrefix)[1]?.split('?')[0];
      if(rawPath)imagePaths.push(decodeURIComponent(rawPath));
    }
    const videoPaths=[item.video_asset_path,item.preview_video_path,...lessonRows.map(row=>row.video_asset_path)].filter((path):path is string=>Boolean(path));
    if(imagePaths.length)await client.storage.from('product-images').remove(imagePaths);
    if(videoPaths.length)await client.storage.from('course-videos-private').remove(videoPaths);
    if(item.ebook_asset_path)await client.storage.from('ebooks-private').remove([item.ebook_asset_path]);
    if(editingProductId===item.id){setEditingProductId(null);setProduct(emptyProduct);}
    setBusy(false);setNotice('Produit supprimé.');
    await loadData();
  };
  const saveContent=async(e:FormEvent)=>{
    e.preventDefault();
    if(!client)return;
    setBusy(true);
    const slug=content.title.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
    const videoUrl=content.kind==='vlog'?(content.video_url.trim()||null):null;
    const row:Record<string,unknown>={title:content.title.trim(),slug,kind:content.kind,category_id:content.category_id,body:content.body,cover_url:content.cover_url||null,video_url:videoUrl,status:content.status};
    let { error }=await client.from('contents').insert(row);
    if(error&&/video_url/i.test(error.message)){
      if(videoUrl){setNotice('Colonne vidéo du journal absente : appliquez la migration 20261216000000_content_video.sql dans Supabase.');setBusy(false);return;}
      delete row.video_url;
      ({error}=await client.from('contents').insert(row));
    }
    setNotice(error?.message??`${content.kind==='vlog'?'Vlog':'Article'} enregistré.`);
    setBusy(false);
    if(!error){setContent(emptyContent);await loadData();}
  };
  const saveCategory=async(e:FormEvent)=>{e.preventDefault();if(!client)return;const {error}=await client.from('categories').insert({name:categoryName.trim(),kind:tab==='journal'?'content':'product'});setNotice(error?.message??'Catégorie créée.');if(!error){setCategoryName('');await loadData();}};
  const toggleStatus=async(table:'products'|'contents',id:string,status:string)=>{const {error}=await client!.from(table).update({status:status==='published'?'draft':'published'}).eq('id',id);setNotice(error?.message??'Statut mis à jour.');if(!error)await loadData();};
  const saveSettings=async(e:FormEvent)=>{
    e.preventDefault();
    if(!fullAdmin){setNotice('Seul l’administrateur principal peut modifier les informations du site.');return;}
    if(!settings.business_name.trim()){setNotice('Le nom du site est obligatoire.');return;}
    if(digitsOnly(settings.whatsapp).length<8){setNotice('Le numéro WhatsApp doit contenir au moins 8 chiffres.');return;}
    if(settings.phone.trim()&&digitsOnly(settings.phone).length<8){setNotice('Le téléphone affiché doit contenir au moins 8 chiffres.');return;}
    if(settings.logo_url.trim()&&!normalizeLogoUrl(settings.logo_url)){setNotice('L’adresse du logo n’est pas valide (URL http(s) ou chemin local commençant par /).');return;}
    if(settings.contact_email.trim()&&!isValidEmail(settings.contact_email)){setNotice('L’adresse e-mail de contact n’est pas valide.');return;}
    if(!settings.payment_methods.length){setNotice('Activez au moins un moyen de paiement.');return;}
    const socialLinks:[ 'tiktok'|'facebook'|'instagram', string, string ][]=[['tiktok',settings.tiktok_url,'TikTok'],['facebook',settings.facebook_url,'Facebook'],['instagram',settings.instagram_url,'Instagram']];
    for(const [platform,value,label] of socialLinks){
      if(value.trim()&&!normalizeSocialUrl(value,platform)){setNotice(`Le lien ${label} n’est pas valide (adresse complète ou identifiant @).`);return;}
    }
    const payload=normalizeSiteSettings(settings);
    setBusy(true);
    const {error}=await client!.from('app_settings').upsert({key:'business',value:payload,updated_at:new Date().toISOString()});
    setBusy(false);
    setNotice(error?.message??'Informations du site enregistrées.');
    if(!error)setSettings(payload);
  };
  const changePassword=async(e:FormEvent)=>{e.preventDefault();if(!client)return;if(!isPasswordLongEnough(newPassword)){setNotice('Le nouveau mot de passe doit contenir au moins '+MINIMUM_PASSWORD_LENGTH+' caractères.');return;}const {data,error}=await client.auth.getUser();if(error||!data.user?.email){setNotice('Session expirée. Reconnectez-vous.');return;}const verify=await client.auth.signInWithPassword({email:data.user.email,password:oldPassword});if(verify.error){setNotice('Le mot de passe actuel est incorrect.');return;}const changed=await client.auth.updateUser({password:newPassword});setNotice(changed.error?.message??'Mot de passe modifié.');setOldPassword('');setNewPassword('');};
  const inviteAdmin=async(e:FormEvent)=>{e.preventDefault();if(!client||!fullAdmin)return;const {data}=await client.auth.getSession();const response=await fetch('/.netlify/functions/invite-admin',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${data.session?.access_token??''}`},body:JSON.stringify({email:inviteEmail.trim(),role:'manager'})});const result=await response.json().catch(()=>({}));setNotice(response.ok?'Invitation envoyée : cet administrateur ne pourra pas modifier les informations du site.':result.error||'Invitation impossible.');if(response.ok)setInviteEmail('');};
  const uploadEbook=async(file?:File)=>{if(!client||!file)return;const clean=file.name.normalize('NFKD').replace(/[^a-zA-Z0-9._-]/g,'-');const path=`${crypto.randomUUID()}/${clean}`;const {error}=await client.storage.from('ebooks-private').upload(path,file,{upsert:false,contentType:'application/pdf'});if(error){setNotice(error.message);return;}setProduct(p=>({...p,ebook_asset_path:path}));setNotice('PDF versé dans le stockage privé.');};
  const uploadCourseVideo=async(file?:File,kind:'full'|'preview'='full')=>{if(!client||!file)return;const clean=file.name.normalize('NFKD').replace(/[^a-zA-Z0-9._-]/g,'-');const path=`${kind}/${crypto.randomUUID()}/${clean}`;setBusy(true);setVideoUpload({kind,fileName:file.name,percent:0});setNotice('Téléversement vidéo en cours…');try{await uploadWithProgress({client,bucket:'course-videos-private',path,file,onProgress:percent=>setVideoUpload(current=>current&&current.kind===kind?{...current,percent}:current)});}catch(uploadError){setVideoUpload(null);setBusy(false);setNotice(uploadError instanceof Error?uploadError.message:'Téléversement impossible.');return;}setVideoUpload(null);setBusy(false);setProduct(p=>kind==='preview'?{...p,preview_video_path:path}:{...p,video_asset_path:path,video_provider:'upload'});setNotice(kind==='preview'?'Aperçu vidéo téléversé.':'Vidéo complète téléversée (accès après paiement).');};
  const uploadCover=async(file?:File,target:'product'|'content'='product')=>{if(!client||!file)return;setNotice('Téléversement de l’image…');const clean=file.name.normalize('NFKD').replace(/[^a-zA-Z0-9._-]/g,'-');const path=`covers/${crypto.randomUUID()}/${clean}`;const {error}=await client.storage.from('product-images').upload(path,file,{upsert:false,contentType:file.type||'image/jpeg'});if(error){setNotice(error.message);return;}const url=client.storage.from('product-images').getPublicUrl(path).data.publicUrl;if(target==='content')setContent(c=>({...c,cover_url:url}));else setProduct(p=>({...p,cover_url:url}));setNotice('Image de couverture téléversée.');};
  const uploadContentVideo=async(file?:File)=>{if(!client||!file)return;const clean=file.name.normalize('NFKD').replace(/[^a-zA-Z0-9._-]/g,'-');const path=`preview/vlogs/${crypto.randomUUID()}/${clean}`;setBusy(true);setContentVideoUpload({fileName:file.name,percent:0});setNotice('Téléversement de la vidéo du vlog en cours…');try{await uploadWithProgress({client,bucket:'course-videos-private',path,file,onProgress:percent=>setContentVideoUpload(current=>current?{...current,percent}:current)});}catch(uploadError){setContentVideoUpload(null);setBusy(false);setNotice(uploadError instanceof Error?uploadError.message:'Téléversement impossible.');return;}setContentVideoUpload(null);setBusy(false);setContent(current=>({...current,video_url:path}));setNotice('Vidéo du vlog téléversée.');};
  const setOrderStatus=async(orderId:string,status:string)=>{if(!client)return;const {error}=await client.rpc('admin_set_order_status',{p_order_id:orderId,p_status:status});setNotice(error?.message??'Statut commande mis à jour.');if(!error)await loadData();};
  const setReviewStatus=async(id:string,status:'published'|'hidden'|'pending')=>{if(!client)return;const {error}=await client.from('reviews').update({status}).eq('id',id);setNotice(error?.message??'Avis mis à jour.');if(!error)await loadData();};
  const deleteReview=async(id:string)=>{if(!client)return;const {error}=await client.from('reviews').delete().eq('id',id);setNotice(error?.message??'Avis supprimé.');if(!error)await loadData();};

  if(!supabaseConfigured||!client)return <main className="admin-login-wrap"><section className="admin-login-card"><img src={settings.logo_url} alt={settings.business_name}/><h1>Administration</h1><p>Configurez Supabase dans les variables d’environnement pour activer une connexion sécurisée.</p><a href="/" className="admin-return"><ArrowLeft size={15}/> Retour au site</a></section></main>;
  if(checking)return <main className="admin-login-wrap"><p>Vérification de la session…</p></main>;
  if(!authorized)return <main className="admin-login-wrap"><form className="admin-login-card" onSubmit={login} noValidate><img src={settings.logo_url} alt={settings.business_name}/><span className="admin-kicker">ESPACE PRIVÉ</span><h1>Connexion admin</h1><p>Aucune création de compte public. L’accès est réservé aux administrateurs invités.</p><label>E-mail<input type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} required/></label><label>Mot de passe<span className="admin-password-field"><input type={showPassword?'text':'password'} autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required/><button type="button" className="admin-password-toggle" onClick={()=>setShowPassword(value=>!value)} aria-label={showPassword?'Masquer le mot de passe':'Afficher le mot de passe'} aria-pressed={showPassword}>{showPassword?<EyeOff size={18}/>:<Eye size={18}/>}</button></span></label><button className="admin-primary" disabled={busy}>{busy?'Connexion…':'Se connecter'}</button>{notice&&<p className="admin-notice" role="alert">{notice}</p>}<a href="/" className="admin-return"><ArrowLeft size={15}/> Retour au site</a></form></main>;

  return <main className="admin-app"><aside className="admin-rail"><img src={settings.logo_url} alt={settings.business_name}/><span className="admin-kicker">GESTION DU SITE</span><button onClick={()=>setTab('catalogue')} className={tab==='catalogue'?'active':''}><Package size={17}/> Boutique</button><button onClick={()=>setTab('formations')} className={tab==='formations'?'active':''}><GraduationCap size={17}/> Formations</button><button onClick={()=>setTab('journal')} className={tab==='journal'?'active':''}><FileText size={17}/> Blog / Vlog</button><button onClick={()=>setTab('orders')} className={tab==='orders'?'active':''}><ShoppingCart size={17}/> Commandes</button><button onClick={()=>setTab('reviews')} className={tab==='reviews'?'active':''}><Star size={17}/> Avis</button><button onClick={()=>setTab('categories')} className={tab==='categories'?'active':''}><FolderPlus size={17}/> Catégories</button>{fullAdmin&&<button onClick={()=>setTab('settings')} className={tab==='settings'?'active':''}><Settings size={17}/> Informations du site</button>}<button onClick={()=>setTab('profile')} className={tab==='profile'?'active':''}><ShieldCheck size={17}/> Mon profil</button><div className="admin-rail-bottom"><a href="/" className="admin-return"><ArrowLeft size={15}/> Voir le site</a><button onClick={()=>void logout()}><LogOut size={16}/> Déconnexion</button></div></aside>
    <section className="admin-workspace"><header className="admin-top"><div><span className="admin-kicker">{settings.business_name} · ESPACE PRIVÉ</span><h1>{tab==='catalogue'?'Catalogue':tab==='formations'?'Formations':tab==='journal'?'Blog et vlogs':tab==='orders'?'Commandes':tab==='reviews'?'Modération des avis':tab==='categories'?'Catégories':tab==='settings'?'Informations du site':'Mon profil'}</h1></div><div className="admin-top-actions"><span className="admin-user-label"><ShieldCheck size={15}/> {sessionEmail} · {fullAdmin?'Admin principal':'Admin limité'}</span><button type="button" className="admin-signout" onClick={()=>void logout()}><LogOut size={15}/> Déconnexion</button></div></header>
      {notice&&<p className="admin-notice" role="status">{notice}</p>}
      {tab==='catalogue'&&<div className="admin-columns"><section className="admin-panel"><h2><Package size={18}/> {editingProductId?'Modifier le produit':'Ajouter un produit'}</h2><form onSubmit={saveProduct} className="admin-form-grid"><label>Nom<input value={product.title} onChange={e=>setProduct({...product,title:e.target.value})} required/></label><label>Type<select value={product.product_type} onChange={e=>setProduct({...product,product_type:e.target.value})}><option value="formation">Formation</option><option value="ebook">E-book</option><option value="pastry">Pâtisserie</option></select></label><label>Catégorie obligatoire<select value={product.category_id} onChange={e=>setProduct({...product,category_id:e.target.value})} required><option value="">Choisir</option>{categories.filter(c=>c.kind==='product').map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Prix (FCFA)<input type="number" min="0" step="1" value={product.price_xof} onChange={e=>setProduct({...product,price_xof:e.target.value})} required/><small style={{display:'block',fontSize:11,color:'#666'}}>0 = e-book gratuit téléchargeable.</small></label><label className="admin-upload admin-full">Photo de couverture (comme sur Chariow)<input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" onChange={e=>void uploadCover(e.target.files?.[0],'product')}/><small>{product.cover_url?'Image sélectionnée. Vous pouvez aussi coller une URL ci-dessous.':'Importez la photo du produit/e-book/formation (JPG, PNG, WebP).'}</small>{product.cover_url&&<img src={product.cover_url} alt="Aperçu couverture" style={{width:'100%',maxWidth:220,borderRadius:8,marginTop:8,border:'1px solid #e5e7eb'}}/>}</label><label className="admin-full">Ou URL de couverture<input value={product.cover_url} onChange={e=>setProduct({...product,cover_url:e.target.value})} placeholder="https://..."/></label>{product.product_type==='formation'&&<>
  <label className="admin-upload">Vidéo complète (upload direct)<input type="file" accept="video/*" disabled={busy} onChange={e=>{const file=e.target.files?.[0];e.target.value='';void uploadCourseVideo(file,'full');}}/><small>{product.video_asset_path?'Vidéo complète téléversée (privée, après paiement).':'Téléversez la vidéo complète directement sur le site.'}</small></label>
  <label className="admin-upload">Aperçu gratuit (extrait)<input type="file" accept="video/*" disabled={busy} onChange={e=>{const file=e.target.files?.[0];e.target.value='';void uploadCourseVideo(file,'preview');}}/><small>{product.preview_video_path?'Aperçu téléversé (visible avant achat).':'Optionnel : extrait visible avant paiement.'}</small></label>
  {videoUpload&&<UploadProgress className="admin-full" fileName={videoUpload.fileName} percent={videoUpload.percent} label={videoUpload.kind==='preview'?'Téléversement de l’aperçu vidéo de la formation':'Téléversement de la vidéo complète de la formation'}/>}
  <label>Service vidéo externe<select value={product.video_provider} onChange={e=>setProduct({...product,video_provider:e.target.value})}><option value="upload">Upload direct</option><option value="bunny">Bunny Stream</option><option value="cloudflare">Cloudflare Stream</option><option value="vimeo">Vimeo</option></select></label>
  <label>ID vidéo fournisseur<input value={product.video_asset_id} onChange={e=>setProduct({...product,video_asset_id:e.target.value})} placeholder="Optionnel si upload direct"/></label>
</>}{product.product_type==='ebook'&&<label className="admin-upload">Fichier PDF privé<input type="file" accept="application/pdf,.pdf" onChange={e=>void uploadEbook(e.target.files?.[0])}/><small>{product.ebook_asset_path?'PDF versé dans le stockage privé.':'Le PDF ne sera pas accessible directement.'}</small></label>}<label>État<select value={product.status} onChange={e=>setProduct({...product,status:e.target.value})}><option value="draft">Brouillon</option><option value="published">Publié</option></select></label><label className="admin-full">Description<textarea value={product.description} onChange={e=>setProduct({...product,description:e.target.value})} rows={3}/></label><div className="admin-form-actions admin-full"><button className="admin-primary" disabled={busy}>{editingProductId?'Enregistrer les modifications':'Enregistrer le produit'}</button>{editingProductId&&<button type="button" className="admin-secondary" disabled={busy} onClick={cancelEditProduct}>Annuler</button>}</div></form></section><section className="admin-panel"><h2><BookOpen size={18}/> Produits</h2>{products.map(item=><article className="admin-list-row" key={item.id}><span><b>{item.title}</b><small>{item.product_type} · {item.price_xof.toLocaleString('fr-FR')} FCFA · {item.status==='published'?'Publié':'Brouillon'}</small></span><div className="admin-row-actions"><button type="button" onClick={()=>startEditProduct(item)} aria-label={`Modifier ${item.title}`}><Pencil size={14}/> Modifier</button><button type="button" onClick={()=>void toggleStatus('products',item.id,item.status)}>{item.status==='published'?'Masquer':'Publier'}</button><button type="button" className="admin-danger" onClick={()=>void deleteProduct(item)} aria-label={`Supprimer ${item.title}`}><Trash2 size={14}/></button></div></article>)}</section></div>}
      {tab==='formations'&&<AdminCourseManager client={client} formations={products.filter(item=>item.product_type==='formation').map(item=>({id:item.id,title:item.title}))} onNotice={setNotice}/>}
      {tab==='journal'&&<div className="admin-columns"><section className="admin-panel"><h2><FileText size={18}/> Nouvel article ou vlog</h2><form onSubmit={saveContent} className="admin-form-grid"><label>Titre<input value={content.title} onChange={e=>setContent({...content,title:e.target.value})} required/></label><label>Type<select value={content.kind} onChange={e=>setContent({...content,kind:e.target.value})}><option value="article">Article</option><option value="vlog">Vlog</option></select></label><label>Catégorie obligatoire<select value={content.category_id} onChange={e=>setContent({...content,category_id:e.target.value})} required><option value="">Choisir</option>{categories.filter(c=>c.kind==='content').map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>État<select value={content.status} onChange={e=>setContent({...content,status:e.target.value})}><option value="draft">Brouillon</option><option value="published">Publié</option></select></label><label className="admin-upload admin-full">Photo de couverture<input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" disabled={busy} onChange={e=>{const file=e.target.files?.[0];e.target.value='';void uploadCover(file,'content');}}/><small>{content.cover_url?'Image sélectionnée. Vous pouvez aussi coller une URL ci-dessous.':'Importez une photo (JPG, PNG, WebP).'}</small>{content.cover_url&&<img src={content.cover_url} alt="Aperçu couverture" style={{width:'100%',maxWidth:220,borderRadius:8,marginTop:8,border:'1px solid #e5e7eb'}}/>}</label><label className="admin-full">Ou URL de couverture<input value={content.cover_url} onChange={e=>setContent({...content,cover_url:e.target.value})} placeholder="https://..."/></label>{content.kind==='vlog'&&<><label className="admin-upload admin-full">Vidéo du vlog (upload direct)<input type="file" accept="video/*" disabled={busy} onChange={e=>{const file=e.target.files?.[0];e.target.value='';void uploadContentVideo(file);}}/><small>{content.video_url?'Vidéo téléversée ou lien renseigné.':'Téléversez la vidéo directement sur le site.'}</small></label>{contentVideoUpload&&<UploadProgress className="admin-full" fileName={contentVideoUpload.fileName} percent={contentVideoUpload.percent} label="Téléversement de la vidéo du vlog"/>}<label className="admin-full">Ou URL de la vidéo<input value={content.video_url} onChange={e=>setContent({...content,video_url:e.target.value})} placeholder="https://..."/></label></>}<label className="admin-full">{content.kind==='vlog'?'Description du vlog':'Texte de l’article'}<textarea value={content.body} onChange={e=>setContent({...content,body:e.target.value})} required rows={8}/></label><button className="admin-primary admin-full">Enregistrer</button></form></section><section className="admin-panel"><h2>Publications</h2>{contents.map(item=><article className="admin-list-row" key={item.id}><span><b>{item.title}</b><small>{item.kind} · {item.status==='published'?'Publié':'Brouillon'}</small></span><button onClick={()=>void toggleStatus('contents',item.id,item.status)}>{item.status==='published'?'Masquer':'Publier'}</button></article>)}</section></div>}
      {tab==='orders'&&<section className="admin-panel"><h2><ShoppingCart size={18}/> Commandes reçues</h2><p className="admin-user-label">Validez ou annulez uniquement les commandes dont le paiement n'a pas abouti. Une commande payée est finale.</p>{orders.length?<div className="admin-orders">{orders.map(order=><article className="admin-order" key={order.id}><header><b>{new Date(order.created_at).toLocaleString('fr-FR')}</b><span className={`admin-order-status ${order.status}`}>{orderStatusLabel(order.status)}</span></header><p>{order.customer_email} · {order.customer_phone}</p><ul>{order.order_items?.map((item,index)=><li key={index}>{item.quantity} × {item.title_snapshot} — {(item.quantity*item.unit_price_xof).toLocaleString('fr-FR')} FCFA</li>)}</ul><footer><span>Total : <b>{order.amount_xof.toLocaleString('fr-FR')} FCFA</b></span>{canAdminActOnOrder(order.status)&&<div className="admin-order-actions"><button type="button" onClick={()=>void setOrderStatus(order.id,'paid')}>Valider le paiement</button><button type="button" onClick={()=>void setOrderStatus(order.id,'cancelled')}>Annuler la commande</button></div>}</footer></article>)}</div>:<p className="admin-empty">Aucune commande pour le moment.</p>}</section>}
      {tab==='reviews'&&<section className="admin-panel"><h2><Star size={18}/> Avis clients</h2><p className="admin-user-label">Les avis sont créés en attente. Publiez uniquement les retours vérifiés.</p>{reviews.length?<div className="admin-orders">{reviews.map(review=><article className="admin-order" key={review.id}><header><b>{'★'.repeat(review.rating)}{'☆'.repeat(5-review.rating)} {review.rating}/5</b><span className={`admin-order-status ${review.status}`}>{review.status==='published'?'Publié':review.status==='pending'?'En attente':'Masqué'}</span></header><p>{review.customer_name} · {new Date(review.created_at).toLocaleString('fr-FR')}</p><p>{review.message}</p><footer><div className="admin-order-actions">{review.status!=='published'&&<button onClick={()=>void setReviewStatus(review.id,'published')}>Publier</button>}{review.status==='published'&&<button onClick={()=>void setReviewStatus(review.id,'hidden')}>Masquer</button>}{review.status==='hidden'&&<button onClick={()=>void setReviewStatus(review.id,'pending')}>Remettre en attente</button>}<button onClick={()=>void deleteReview(review.id)} aria-label={`Supprimer l’avis de ${review.customer_name}`}><Trash2 size={14}/></button></div></footer></article>)}</div>:<p className="admin-empty">Aucun avis reçu.</p>}</section>}
      {tab==='categories'&&<section className="admin-panel"><h2><FolderPlus size={18}/> Ajouter une catégorie</h2><form className="admin-inline-form" onSubmit={saveCategory}><input value={categoryName} onChange={e=>setCategoryName(e.target.value)} placeholder="Nom de la catégorie" required/><button className="admin-primary">Créer</button></form><div className="admin-columns compact">{(['product','content'] as const).map(kind=><section key={kind}><h3>{kind==='product'?'Produits':'Articles et vlogs'}</h3>{categories.filter(c=>c.kind===kind).map(c=><p className="admin-category" key={c.id}>{c.name}</p>)}</section>)}</div></section>}
      {tab==='settings'&&fullAdmin&&<div className="admin-columns"><section className="admin-panel"><h2><Settings size={18}/> Informations du site</h2><form className="admin-form-grid" onSubmit={saveSettings}><label>Nom du site<input value={settings.business_name} onChange={e=>setSettings({...settings,business_name:e.target.value})} required/><small>Affiché dans l’en-tête, le pied de page et l’espace client.</small></label><label>Logo (URL)<input value={settings.logo_url} onChange={e=>setSettings({...settings,logo_url:e.target.value})} placeholder="/savora-logo.jpg"/><small>URL complète ou chemin local affiché dans l’en-tête.</small></label><label>WhatsApp<input value={settings.whatsapp} onChange={e=>setSettings({...settings,whatsapp:e.target.value})} placeholder="0141568990 ou +229 01 41 56 89 90" required/><small>Numéro utilisé par le bouton WhatsApp du site.</small></label><label>E-mail de contact<input type="email" value={settings.contact_email} onChange={e=>setSettings({...settings,contact_email:e.target.value})} placeholder="contact@exemple.com"/><small>Facultatif : affiché dans le pied de page.</small></label><label>Téléphone affiché<input type="tel" value={settings.phone} onChange={e=>setSettings({...settings,phone:e.target.value})} placeholder="01 41 56 89 90"/><small>Facultatif : reprend le numéro WhatsApp s’il est vide.</small></label><label>Adresse / localisation<input value={settings.address} onChange={e=>setSettings({...settings,address:e.target.value})} placeholder="Cotonou, Bénin"/><small>Affichée dans le pied de page et le bandeau atelier.</small></label><label>Horaires<input value={settings.hours} onChange={e=>setSettings({...settings,hours:e.target.value})} placeholder="Lun–Sam · 8h–20h"/><small>Facultatif : affichés dans le pied de page.</small></label><label>Lien TikTok<input value={settings.tiktok_url} onChange={e=>setSettings({...settings,tiktok_url:e.target.value})} placeholder="https://www.tiktok.com/@compte"/><small>Adresse complète ou identifiant @.</small></label><label>Lien Facebook<input value={settings.facebook_url} onChange={e=>setSettings({...settings,facebook_url:e.target.value})} placeholder="https://www.facebook.com/page"/><small>Facultatif : icône inactive si vide.</small></label><label>Lien Instagram<input value={settings.instagram_url} onChange={e=>setSettings({...settings,instagram_url:e.target.value})} placeholder="https://www.instagram.com/compte"/><small>Facultatif : icône inactive si vide.</small></label><fieldset className="admin-full"><legend>Moyens de paiement proposés</legend>{PAYMENT_METHOD_CODES.map(code=><label key={code} className="admin-check"><input type="checkbox" checked={settings.payment_methods.includes(code)} onChange={e=>setSettings({...settings,payment_methods:e.target.checked?[...settings.payment_methods,code]:settings.payment_methods.filter(x=>x!==code)})}/>{PAYMENT_METHODS[code].name}</label>)}</fieldset><button className="admin-primary admin-full" disabled={busy}>Enregistrer les informations</button></form></section><section className="admin-panel"><h2><UserPlus size={18}/> Ajouter un administrateur</h2><p className="admin-user-label">L’invité pourra gérer la boutique, le journal, les catégories et les commandes, mais <b>pas les informations du site</b>.</p><form className="admin-inline-form" onSubmit={inviteAdmin}><input type="email" value={inviteEmail} onChange={e=>setInviteEmail(e.target.value)} placeholder="administrateur@exemple.com" required/><button className="admin-primary">Inviter</button></form></section></div>}
      {tab==='profile'&&<section className="admin-panel"><h2><ShieldCheck size={18}/> Mon profil administrateur</h2><p className="admin-user-label">Connecté comme {sessionEmail} · {fullAdmin?'Administrateur principal':'Administrateur sans accès aux informations du site'}</p><form className="admin-form-grid" onSubmit={changePassword}><label className="admin-full">Mot de passe actuel<input type="password" autoComplete="current-password" value={oldPassword} onChange={e=>setOldPassword(e.target.value)} required/></label><label className="admin-full">Nouveau mot de passe<input type="password" autoComplete="new-password" minLength={MINIMUM_PASSWORD_LENGTH} value={newPassword} onChange={e=>setNewPassword(e.target.value)} required/></label><button className="admin-primary admin-full">Modifier le mot de passe</button></form></section>}
    </section></main>;
}
