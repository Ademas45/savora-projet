import type { Story } from '../data';

export type PublicContentRow = {
  id: string;
  title: string;
  slug: string;
  kind: string;
  body: string | null;
  cover_url: string | null;
  video_url?: string | null;
  status: string;
  created_at: string;
  categories?: { name?: string | null } | { name?: string | null }[] | null;
};

/** Une URL directe (http, https, protocole relatif ou chemin du site) n'a pas besoin d'être signée. */
export function isExternalMediaUrl(value: string): boolean {
  return /^(https?:\/\/|\/\/|\/)/i.test(value.trim());
}

/** Transforme une ligne `contents` publiée en histoire affichable par le journal public. */
export function mapContentToStory(row: PublicContentRow, video?: string): Story {
  const category = Array.isArray(row.categories) ? row.categories[0]?.name : row.categories?.name;
  const isVlog = row.kind === 'vlog';
  return {
    id: row.id,
    slug: row.slug,
    kind: isVlog ? 'Vlog' : 'Article',
    title: row.title,
    category: category || (isVlog ? 'Vlog' : 'Article'),
    content: row.body ?? '',
    cover: row.cover_url || '',
    coverType: video ? 'video' : 'image',
    video: video || undefined,
    duration: isVlog ? 'Vidéo' : 'Lecture',
    status: row.status === 'published' ? 'Publié' : 'Brouillon',
    createdAt: row.created_at,
  };
}
