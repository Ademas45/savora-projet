import fs from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const env = Object.fromEntries(fs.readFileSync('.env.local', 'utf8').split(/\r?\n/).filter(l => l && !l.startsWith('#') && l.includes('=')).map(l => { const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1)]; }));
const s = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

const cats = [
  { name: 'Pâtisserie', kind: 'product', slug: 'patisserie' },
  { name: 'Formations', kind: 'product', slug: 'formations' },
  { name: 'E-books', kind: 'product', slug: 'ebooks' },
  { name: 'Techniques', kind: 'content', slug: 'techniques' },
  { name: 'Conseils', kind: 'content', slug: 'conseils' },
  { name: 'Coulisses', kind: 'content', slug: 'coulisses' },
];
for (const c of cats) {
  const { data: ex } = await s.from('categories').select('id').eq('kind', c.kind).eq('slug', c.slug).maybeSingle();
  if (!ex) await s.from('categories').insert(c);
}
await s.from('categories').delete().eq('name', 'tby_un,k');

const { data: allCats } = await s.from('categories').select('id,slug,kind');
const cat = (slug, kind='product') => allCats.find(c => c.slug === slug && c.kind === kind)?.id;

async function upsertFile(bucket, path, local, contentType) {
  const buf = fs.readFileSync(local);
  const { error } = await s.storage.from(bucket).upload(path, buf, { upsert: true, contentType });
  if (error) console.log('upload', bucket, path, error.message);
  return path;
}

const preview = await upsertFile('course-videos-private', 'preview/apercu-croissant.mp4', 'public/videos/apercu-croissant.mp4', 'video/mp4');
const full = await upsertFile('course-videos-private', 'full/croissant-complet.mp4', 'public/videos/apercu-croissant-source.mp4', 'video/mp4');
const ebook1 = await upsertFile('ebooks-private', 'ebooks/carnet-viennoiseries.pdf', 'supabase/seed-assets/ebooks/carnet-viennoiseries.pdf', 'application/pdf');
const ebook2 = await upsertFile('ebooks-private', 'ebooks/tartes-maison.pdf', 'supabase/seed-assets/ebooks/tartes-maison.pdf', 'application/pdf');
const ebookFree = await upsertFile('ebooks-private', 'ebooks/guide-bases-patisserie.pdf', 'supabase/seed-assets/ebooks/carnet-viennoiseries.pdf', 'application/pdf');

const products = [
  { slug:'maitriser-le-croissant', title:'Maîtriser le croissant', product_type:'formation', price_xof:15000, category_id:cat('formations'), description:'Apprenez le feuilletage, le façonnage et la cuisson pour obtenir des croissants dorés et croustillants, comme à l’atelier.', cover_url:'/photos/croissants.jpg', status:'published', video_provider:'upload', video_asset_id:'', video_asset_path:full, preview_video_path:preview },
  { slug:'tartes-de-saison', title:'Tartes de saison', product_type:'formation', price_xof:12000, category_id:cat('formations'), description:'Pâtes, crèmes et montage : maîtrisez des tartes modernes et gourmandes avec des finitions nettes.', cover_url:'/photos/tarte-fruits.jpg', status:'published', video_provider:'upload', video_asset_id:'', video_asset_path:full, preview_video_path:preview },
  { slug:'pack-feuilletage', title:'Pack feuilletage : cours + e-book', product_type:'formation', price_xof:19000, category_id:cat('formations'), description:'Le combo idéal : la formation vidéo complète + le carnet PDF pour réussir vos viennoiseries.', cover_url:'/photos/viennoiseries.jpg', status:'published', video_provider:'upload', video_asset_id:'', video_asset_path:full, preview_video_path:preview },
  { slug:'ebook-viennoiseries', title:'Le carnet des viennoiseries', product_type:'ebook', price_xof:4500, category_id:cat('ebooks'), description:'Recettes, grammages, tours et astuces pour réussir croissants, pains au chocolat et brioches.', cover_url:'/photos/viennoiseries.jpg', status:'published', ebook_asset_path:ebook1, video_provider:null, video_asset_id:null, video_asset_path:null, preview_video_path:null },
  { slug:'ebook-tartes-maison', title:'Tartes maison, de A à Z', product_type:'ebook', price_xof:3500, category_id:cat('ebooks'), description:'Pâtes, crèmes et fruits : un guide PDF clair pour des tartes belles et délicieuses.', cover_url:'/photos/tarte-fruits.jpg', status:'published', ebook_asset_path:ebook2, video_provider:null, video_asset_id:null, video_asset_path:null, preview_video_path:null },
  { slug:'guide-bases-patisserie', title:'Guide gratuit : les bases de la pâtisserie', product_type:'ebook', price_xof:0, category_id:cat('ebooks'), description:'Un PDF offert pour commencer : matériel, bases, températures et erreurs à éviter.', cover_url:'/photos/atelier-patissier.jpg', status:'published', ebook_asset_path:ebookFree, video_provider:null, video_asset_id:null, video_asset_path:null, preview_video_path:null },
  { slug:'croissants-pur-beurre', title:'Croissants pur beurre · lot de 6', product_type:'pastry', price_xof:3500, category_id:cat('patisserie'), description:'Feuilletage croustillant, cœur fondant, pur beurre. À retirer à l’atelier ou commander.', cover_url:'/photos/croissants.jpg', status:'published', video_provider:null, video_asset_id:null, video_asset_path:null, preview_video_path:null },
  { slug:'tarte-fruits-frais', title:'Tarte aux fruits frais', product_type:'pastry', price_xof:9000, category_id:cat('patisserie'), description:'Crème légère, fruits de saison et pâte croustillante. Idéale pour 6 à 8 personnes.', cover_url:'/photos/tarte-fruits.jpg', status:'published', video_provider:null, video_asset_id:null, video_asset_path:null, preview_video_path:null },
  { slug:'gateau-signature-sur-mesure', title:'Gâteau de fête sur mesure', product_type:'pastry', price_xof:20000, category_id:cat('patisserie'), description:'Un gâteau personnalisé selon votre thème, vos saveurs et le nombre de parts.', cover_url:'/photos/patissier-portrait.jpg', status:'published', video_provider:null, video_asset_id:null, video_asset_path:null, preview_video_path:null },
];

for (const p of products) {
  const { data: ex } = await s.from('products').select('id').eq('slug', p.slug).maybeSingle();
  if (ex) {
    const { error } = await s.from('products').update(p).eq('id', ex.id);
    if (error) console.log('upd', p.slug, error.message);
  } else {
    const { error } = await s.from('products').insert(p);
    if (error) console.log('ins', p.slug, error.message);
  }
}

const reviews = [
  { customer_name:'Aïcha K.', rating:5, message:'Les explications sont claires et les recettes faciles à réussir. J’ai adoré la formation croissant !', status:'published' },
  { customer_name:'Mireille D.', rating:5, message:'Les e-books sont bien structurés, avec des astuces pratiques. Téléchargement rapide et contenu de qualité.', status:'published' },
  { customer_name:'Jordan T.', rating:4, message:'Très bon rapport qualité-prix. Les vidéos sont claires et le gâteau commandé était délicieux.', status:'published' },
];
const { data: authUsers } = await s.auth.admin.listUsers({ page: 1, perPage: 50 });
const uid = authUsers?.users?.find(u => u.email === 'savorabyeni93@gmail.com')?.id || authUsers?.users?.[0]?.id;
if (uid) {
  const { data: existing } = await s.from('reviews').select('id').limit(1);
  if (!existing?.length) {
    for (const r of reviews) await s.from('reviews').insert({ ...r, customer_id: uid });
  }
}

console.log('seed ok');
