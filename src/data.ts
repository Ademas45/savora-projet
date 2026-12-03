export type ProductType = 'Formation' | 'E-book' | 'Pâtisserie';

export type Product = {
  id: string; slug: string; title: string; category: ProductType; price: number; priceLabel?: string;
  image: string; description: string; badge?: string; assetUrl?: string; previewPath?: string; hasFullVideo?: boolean;
};
export type Story = { id: string; slug: string; kind: 'Article' | 'Vlog'; title: string; category: string; content: string; cover: string; coverType: 'image' | 'video'; duration: string; status: 'Brouillon' | 'Publié'; createdAt: string };
export type Order = { id: string; date: string; total: number; items: string[]; payment: string; status: string };
export type CartLine = { productId: string; quantity: number };
export const previewVideo = '/videos/apercu-croissant.mp4';
export const photos = {
  croissants: '/photos/croissants.jpg', tart: '/photos/tarte-fruits.jpg',
  viennoiseries: '/photos/viennoiseries.jpg', atelier: '/photos/atelier-patissier.jpg',
  portrait: '/photos/patissier-portrait.jpg', display: '/photos/tarte-fruits.jpg',
};
export type Review = { id: string; name: string; rating: number; text: string; createdAt?: string };
export const products: Product[] = [
  { id: 'formation-croissant', slug: 'maitriser-le-croissant', title: 'Maîtriser le croissant', category: 'Formation', price: 25000, image: photos.croissants, assetUrl: previewVideo, description: 'Du tourage à la cuisson, les gestes pour un feuilletage régulier.', badge: 'Best-seller' },
  { id: 'formation-tarte', slug: 'tartes-de-saison', title: 'Tartes de saison', category: 'Formation', price: 18000, image: photos.tart, description: 'Composez des tartes généreuses avec des fruits de saison.', badge: 'Nouveau' },
  { id: 'pack-feuilletage', slug: 'pack-feuilletage', title: 'Pack feuilletage : cours + e-book', category: 'Formation', price: 29900, image: photos.viennoiseries, assetUrl: previewVideo, description: 'Formation vidéo et carnet des viennoiseries réunis.', badge: 'Pack formation + e-book' },
  { id: 'ebook-viennoiseries', slug: 'ebook-viennoiseries', title: 'Le carnet des viennoiseries', category: 'E-book', price: 8500, image: photos.viennoiseries, description: '12 recettes illustrées, pesées et guide de dépannage.' },
  { id: 'ebook-tartes', slug: 'ebook-tartes-maison', title: 'Tartes maison, de A à Z', category: 'E-book', price: 6500, image: photos.tart, description: 'Pâtes, crèmes et associations de saison.' },
  { id: 'ebook-guide-bases', slug: 'guide-bases-patisserie', title: 'Guide gratuit : les bases de la pâtisserie', category: 'E-book', price: 0, image: photos.atelier, description: 'Un PDF offert pour commencer : matériel, bases, températures et erreurs à éviter.', badge: 'Gratuit' },
  { id: 'pastry-croissants', slug: 'croissants-pur-beurre', title: 'Croissants pur beurre · lot de 6', category: 'Pâtisserie', price: 4500, image: photos.croissants, description: 'Feuilletés à la main dans l’atelier de Cotonou.', badge: 'Fait maison' },
  { id: 'pastry-tart', slug: 'tarte-fruits-frais', title: 'Tarte aux fruits frais', category: 'Pâtisserie', price: 12000, image: photos.tart, description: 'Pâte sablée, crème douce et fruits frais.' },
  { id: 'cake-custom', slug: 'gateau-signature-sur-mesure', title: 'Gâteau de fête sur mesure', category: 'Pâtisserie', price: 25000, priceLabel: 'À partir de 25 000 FCFA', image: photos.display, description: 'Un gâteau imaginé pour votre date, votre thème et vos parts.', badge: 'Sur mesure' },
];
export const money = (value: number) => `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(value)} FCFA`;
