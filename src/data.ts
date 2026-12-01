export type ProductType = 'Formation' | 'E-book' | 'Pâtisserie';

export type Product = {
  id: string; slug: string; title: string; category: ProductType; price: number; priceLabel?: string;
  image: string; description: string; badge?: string; assetUrl?: string; rating: number; sold?: number;
};
export type Story = { id: string; slug: string; kind: 'Article' | 'Vlog'; title: string; category: string; content: string; cover: string; coverType: 'image' | 'video'; duration: string; status: 'Brouillon' | 'Publié'; createdAt: string };
export type Order = { id: string; date: string; total: number; items: string[]; payment: string; status: string };
export type CartLine = { productId: string; quantity: number };
export const previewVideo = '/videos/apercu-croissant.mp4';
export const photos = {
  croissants: '/photos/croissants.jpg', tart: '/photos/tarte-fruits.jpg',
  viennoiseries: '/photos/viennoiseries.jpg', atelier: '/photos/atelier-patissier.jpg',
  portrait: '/photos/patissier-portrait.jpg', display: '/photos/tarte-fruits.jpg',
  reviewMiriam: '/photos/patissier-portrait.jpg', reviewPierre: '/photos/patissier-portrait.jpg',
};
export const demoReviews = [
  { name: 'Portrait modèle A', image: photos.reviewMiriam, rating: 5, text: 'Avis fictif de démonstration : les étapes sont faciles à suivre et les résultats donnent envie de recommencer.' },
  { name: 'Portrait modèle B', image: photos.reviewPierre, rating: 5, text: 'Avis fictif de démonstration : une belle idée pour préparer une douceur et apprendre de nouveaux gestes.' },
];
export const products: Product[] = [
  { id: 'formation-croissant', slug: 'maitriser-le-croissant', title: 'Maîtriser le croissant', category: 'Formation', price: 25000, image: photos.croissants, assetUrl: previewVideo, description: 'Du tourage à la cuisson, les gestes pour un feuilletage régulier.', badge: 'Best-seller', rating: 4.9, sold: 32 },
  { id: 'formation-tarte', slug: 'tartes-de-saison', title: 'Tartes de saison', category: 'Formation', price: 18000, image: photos.tart, description: 'Composez des tartes généreuses avec des fruits de saison.', badge: 'Nouveau', rating: 4.8, sold: 18 },
  { id: 'pack-feuilletage', slug: 'pack-feuilletage', title: 'Pack feuilletage : cours + e-book', category: 'Formation', price: 29900, image: photos.viennoiseries, assetUrl: previewVideo, description: 'Formation vidéo et carnet des viennoiseries réunis.', badge: 'Pack formation + e-book', rating: 4.9, sold: 24 },
  { id: 'ebook-viennoiseries', slug: 'ebook-viennoiseries', title: 'Le carnet des viennoiseries', category: 'E-book', price: 8500, image: photos.viennoiseries, description: '12 recettes illustrées, pesées et guide de dépannage.', rating: 4.8, sold: 19 },
  { id: 'ebook-tartes', slug: 'ebook-tartes-maison', title: 'Tartes maison, de A à Z', category: 'E-book', price: 6500, image: photos.tart, description: 'Pâtes, crèmes et associations de saison.', rating: 4.7, sold: 14 },
  { id: 'pastry-croissants', slug: 'croissants-pur-beurre', title: 'Croissants pur beurre · lot de 6', category: 'Pâtisserie', price: 4500, image: photos.croissants, description: 'Feuilletés à la main dans l’atelier de Cotonou.', badge: 'Fait maison', rating: 4.9, sold: 25 },
  { id: 'pastry-tart', slug: 'tarte-fruits-frais', title: 'Tarte aux fruits frais', category: 'Pâtisserie', price: 12000, image: photos.tart, description: 'Pâte sablée, crème douce et fruits frais.', rating: 4.8, sold: 17 },
  { id: 'cake-custom', slug: 'gateau-signature-sur-mesure', title: 'Gâteau de fête sur mesure', category: 'Pâtisserie', price: 25000, priceLabel: 'À partir de 25 000 FCFA', image: photos.display, description: 'Un gâteau imaginé pour votre date, votre thème et vos parts.', badge: 'Sur mesure', rating: 4.9, sold: 11 },
];
export const money = (value: number) => `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(value)} FCFA`;
