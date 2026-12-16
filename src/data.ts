export type ProductType = 'Formation' | 'E-book' | 'Pâtisserie';

export type Product = {
  id: string; slug: string; title: string; category: ProductType; price: number; priceLabel?: string;
  image: string; description: string; badge?: string; assetUrl?: string; previewPath?: string; hasFullVideo?: boolean;
};
export type Story = { id: string; slug: string; kind: 'Article' | 'Vlog'; title: string; category: string; content: string; cover: string; coverType: 'image' | 'video'; video?: string; duration: string; status: 'Brouillon' | 'Publié'; createdAt: string };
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

export type CourseFaqItem = { question: string; answer: string };

export type CourseDetail = {
  lead: string;
  paragraphs: string[];
  audience: string[];
  outcomes: string[];
  lessons: string[];
  includes: string[];
  faq: CourseFaqItem[];
};

const commonCourseFaq = (supportAnswer: string): CourseFaqItem[] => [
  {
    question: 'Comment accéder à la formation après l’achat ?',
    answer: 'Après confirmation du paiement, la vidéo complète se débloque sur cette page. Connectez-vous avec le compte utilisé pour la commande : vos accès restent disponibles dans votre espace client. Pour une formation gratuite, la connexion suffit.',
  },
  {
    question: 'Combien de temps ai-je accès aux vidéos ?',
    answer: 'L’accès est illimité. Vous pouvez revoir chaque leçon autant de fois que nécessaire, à votre rythme.',
  },
  {
    question: 'Puis-je suivre la formation depuis mon téléphone ?',
    answer: 'Oui. Les vidéos sont lisibles depuis un ordinateur, une tablette ou un téléphone connecté à Internet.',
  },
  {
    question: 'La formation convient-elle aux débutants ?',
    answer: 'Oui, les leçons reprennent les bases et montrent chaque geste pas à pas. Les personnes déjà initiées peuvent aller directement aux étapes qui les intéressent.',
  },
  {
    question: 'Puis-je poser des questions à l’atelier ?',
    answer: 'Oui. Le lien « Parler à l’atelier » sur cette page ouvre une conversation WhatsApp avec l’équipe pour vos questions pratiques.',
  },
  {
    question: 'Quels moyens de paiement sont acceptés ?',
    answer: 'Le paiement se fait par Mobile Money (MTN MoMo, Moov Money) ou par carte bancaire. Le moyen choisi est confirmé dans le panier avant la commande.',
  },
  {
    question: 'Puis-je télécharger la vidéo ?',
    answer: 'Une fois la vidéo complète débloquée, un bouton de téléchargement apparaît sur cette page.',
  },
  { question: 'Y a-t-il un support écrit ?', answer: supportAnswer },
];

export const defaultCourseFaq: CourseFaqItem[] = commonCourseFaq(
  'La formation est vidéo. Contactez l’atelier pour connaître les supports disponibles.',
);

export const courseDetails: Record<string, CourseDetail> = {
  'maitriser-le-croissant': {
    lead: 'Une méthode complète pour réussir des croissants pur beurre réguliers, du tourage à la sortie du four.',
    paragraphs: [
      'Cette formation reprend les étapes essentielles du croissant : une détrempe équilibrée, un beurre incorporé sans le casser, des tours réalisés au bon moment et une cuisson adaptée à votre four.',
      'Chaque leçon montre le geste et les repères à vérifier avant de continuer. Vous avancez à votre rythme et pouvez revenir sur une étape autant de fois que nécessaire.',
    ],
    audience: [
      'Pâtissiers amateurs qui veulent réussir un feuilletage pur beurre.',
      'Personnes ayant déjà tenté les croissants et souhaitant corriger leurs gestes.',
      'Cuisiniers à domicile qui veulent progresser à leur rythme.',
    ],
    outcomes: [
      'Préparer une détrempe équilibrée.',
      'Réussir le tourage et garder le beurre froid.',
      'Façonner des croissants réguliers.',
      'Adapter la cuisson à votre four.',
    ],
    lessons: [
      'Préparer la détrempe',
      'Beurrer et réaliser les tours',
      'Repos et températures',
      'Façonnage et cuisson',
    ],
    includes: [
      'Accès illimité aux vidéos',
      'Téléchargement de la vidéo après achat',
      'Questions pratiques via WhatsApp',
    ],
    faq: commonCourseFaq(
      'La formation est entièrement vidéo. Le carnet des viennoiseries est disponible séparément en e-book si vous souhaitez un support écrit.',
    ),
  },
  'tartes-de-saison': {
    lead: 'Une formation pas à pas pour composer des tartes nettes et généreuses, de la pâte sablée à la finition.',
    paragraphs: [
      'Cette formation suit le trajet complet d’une tarte : choisir les fruits, préparer une pâte sablée qui tient, cuire une crème sans grain et dresser une finition nette.',
      'Les leçons expliquent les températures, les textures et les points de vigilance pour adapter la recette aux fruits disponibles et à votre matériel.',
    ],
    audience: [
      'Débutants en pâtisserie qui veulent une méthode claire.',
      'Amateurs qui souhaitent structurer pâtes, crèmes et dressage.',
      'Personnes qui cuisinent au rythme des saisons.',
    ],
    outcomes: [
      'Choisir des fruits adaptés à la saison.',
      'Réussir une pâte sablée nette.',
      'Préparer une crème légère et sans grain.',
      'Dresser et cuire une tarte équilibrée.',
    ],
    lessons: [
      'Choisir ses fruits',
      'Réussir la pâte sablée',
      'Préparer la crème',
      'Dresser et cuire',
    ],
    includes: [
      'Accès illimité aux vidéos',
      'Téléchargement de la vidéo après achat',
      'Questions pratiques via WhatsApp',
    ],
    faq: commonCourseFaq(
      'La formation est vidéo. L’e-book « Tartes maison, de A à Z » complète les recettes pour un support écrit.',
    ),
  },
  'pack-feuilletage': {
    lead: 'La formation vidéo pour apprendre le feuilletage, avec une leçon consacrée au carnet de recettes.',
    paragraphs: [
      'Le parcours couvre les bases du feuilletage, la réalisation des tours, les viennoiseries de saison et se termine par une leçon dédiée au carnet de recettes.',
      'Vous suivez les leçons à votre rythme et revenez sur chaque geste autant de fois que nécessaire.',
    ],
    audience: [
      'Amateurs de viennoiseries qui veulent une méthode complète.',
      'Personnes qui souhaitent structurer leur pratique du feuilletage.',
      'Cuisiniers à domicile qui veulent progresser à leur rythme.',
    ],
    outcomes: [
      'Maîtriser les bases du feuilletage.',
      'Comprendre chaque tour et les temps de repos.',
      'Décliner les viennoiseries au fil des saisons.',
      'Terminer par la leçon consacrée au carnet de recettes.',
    ],
    lessons: [
      'Les bases du feuilletage',
      'Les tours expliqués',
      'Viennoiseries de saison',
      'Le carnet de recettes',
    ],
    includes: [
      'Accès illimité aux vidéos',
      'Téléchargement de la vidéo après achat',
      'Questions pratiques via WhatsApp',
    ],
    faq: commonCourseFaq(
      'La formation est vidéo. Contactez l’atelier pour connaître les supports disponibles.',
    ),
  },
};

export const money = (value: number) => `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(value)} FCFA`;
