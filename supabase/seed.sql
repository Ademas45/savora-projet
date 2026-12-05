-- Données de départ facultatives : catalogue public, journal et paramètres.
-- À appliquer après la migration : supabase db seed (CLI) ou SQL Editor.
insert into public.categories(name,kind,slug) values
  ('Pâtisserie','product','patisserie'),
  ('Formations','product','formations'),
  ('E-books','product','ebooks'),
  ('Techniques','content','techniques'),
  ('Conseils','content','conseils'),
  ('Coulisses','content','coulisses')
on conflict(name,kind) do nothing;

insert into public.products(title,slug,product_type,price_xof,category_id,description,cover_url,status) values
  ('Maîtriser le croissant','maitriser-le-croissant','formation',25000,(select id from public.categories where slug='formations'),'Du tourage à la cuisson, les gestes pour un feuilletage régulier.','/photos/croissants.jpg','published'),
  ('Tartes de saison','tartes-de-saison','formation',18000,(select id from public.categories where slug='formations'),'Composez des tartes généreuses avec des fruits de saison.','/photos/tarte-fruits.jpg','published'),
  ('Pack feuilletage : cours + e-book','pack-feuilletage','formation',29900,(select id from public.categories where slug='formations'),'Formation vidéo et carnet des viennoiseries réunis.','/photos/viennoiseries.jpg','published'),
  ('Le carnet des viennoiseries','ebook-viennoiseries','ebook',8500,(select id from public.categories where slug='ebooks'),'12 recettes illustrées, pesées et guide de dépannage.','/photos/viennoiseries.jpg','published'),
  ('Tartes maison, de A à Z','ebook-tartes-maison','ebook',6500,(select id from public.categories where slug='ebooks'),'Pâtes, crèmes et associations de saison.','/photos/tarte-fruits.jpg','published'),
  ('Guide gratuit : les bases de la pâtisserie','guide-bases-patisserie','ebook',0,(select id from public.categories where slug='ebooks'),'Un PDF offert pour commencer : matériel, bases, températures et erreurs à éviter.','/photos/atelier-patissier.jpg','published'),
  ('Croissants pur beurre · lot de 6','croissants-pur-beurre','pastry',4500,(select id from public.categories where slug='patisserie'),'Feuilletés à la main dans l’atelier de Cotonou.','/photos/croissants.jpg','published'),
  ('Tarte aux fruits frais','tarte-fruits-frais','pastry',12000,(select id from public.categories where slug='patisserie'),'Pâte sablée, crème douce et fruits frais.','/photos/tarte-fruits.jpg','published'),
  ('Gâteau de fête sur mesure','gateau-signature-sur-mesure','pastry',25000,(select id from public.categories where slug='patisserie'),'Un gâteau imaginé pour votre date, votre thème et vos parts.','/photos/tarte-fruits.jpg','published')
on conflict(slug) do nothing;

insert into public.contents(title,slug,kind,category_id,body,cover_url,status) values
  ('Le secret d’un feuilletage bien croustillant','secret-feuilletage','article',(select id from public.categories where slug='techniques'),'Le secret d’un feuilletage réussi tient à la régularité des gestes, au repos de la pâte et à une température maîtrisée. Travaillez une détrempe froide et laissez-la reposer entre chaque tour.','/photos/viennoiseries.jpg','published'),
  ('Des fruits de saison, de belles tartes toute l’année','fruits-de-saison','article',(select id from public.categories where slug='conseils'),'Choisissez des fruits mûrs mais fermes, une pâte bien cuite et une crème légère pour faire évoluer vos tartes au fil des saisons.','/photos/tarte-fruits.jpg','published'),
  ('Une matinée dans notre atelier à Cotonou','matinee-atelier-cotonou','vlog',(select id from public.categories where slug='coulisses'),'Un aperçu des gestes du matin dans notre atelier de Cotonou.','/photos/atelier-patissier.jpg','published')
on conflict(slug) do nothing;

insert into public.lessons(product_id,title,position,video_provider,video_asset_id,is_preview) values
  ((select id from public.products where slug='maitriser-le-croissant'),'Préparer la détrempe',1,'cloudflare','demo-croissant-1',true),
  ((select id from public.products where slug='maitriser-le-croissant'),'Beurrer et réaliser les tours',2,'cloudflare','demo-croissant-2',false),
  ((select id from public.products where slug='maitriser-le-croissant'),'Repos et températures',3,'cloudflare','demo-croissant-3',false),
  ((select id from public.products where slug='maitriser-le-croissant'),'Façonnage et cuisson',4,'cloudflare','demo-croissant-4',false),
  ((select id from public.products where slug='tartes-de-saison'),'Choisir ses fruits',1,'cloudflare','demo-tarte-1',true),
  ((select id from public.products where slug='tartes-de-saison'),'Réussir la pâte sablée',2,'cloudflare','demo-tarte-2',false),
  ((select id from public.products where slug='tartes-de-saison'),'Préparer la crème',3,'cloudflare','demo-tarte-3',false),
  ((select id from public.products where slug='tartes-de-saison'),'Dresser et cuire',4,'cloudflare','demo-tarte-4',false),
  ((select id from public.products where slug='pack-feuilletage'),'Les bases du feuilletage',1,'cloudflare','demo-pack-1',true),
  ((select id from public.products where slug='pack-feuilletage'),'Les tours expliqués',2,'cloudflare','demo-pack-2',false),
  ((select id from public.products where slug='pack-feuilletage'),'Viennoiseries de saison',3,'cloudflare','demo-pack-3',false),
  ((select id from public.products where slug='pack-feuilletage'),'Le carnet de recettes',4,'cloudflare','demo-pack-4',false)
on conflict(product_id,position) do nothing;

insert into public.app_settings(key,value) values
  ('business', '{"business_name":"SAVORA","logo_url":"/savora-logo.jpg","whatsapp":"0141568990","contact_email":"","payment_methods":["mtn","moov","card"],"delivery_zones":[]}'::jsonb)
on conflict(key) do nothing;
