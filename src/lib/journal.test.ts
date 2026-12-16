import { describe, expect, it } from 'vitest';
import { isExternalMediaUrl, mapContentToStory, type PublicContentRow } from './journal';

const baseRow: PublicContentRow = {
  id: 'c1',
  title: 'Une matinée à l’atelier',
  slug: 'matinee-atelier',
  kind: 'vlog',
  body: 'Description du vlog.',
  cover_url: 'https://cdn.example.com/cover.jpg',
  video_url: 'preview/vlogs/video.mp4',
  status: 'published',
  created_at: '2026-12-16T10:00:00.000Z',
  categories: { name: 'Coulisses' },
};

describe('journal public', () => {
  it('mappe un vlog avec vidéo et catégorie', () => {
    const story = mapContentToStory(baseRow, 'https://signed.example.com/video.mp4');
    expect(story).toMatchObject({
      id: 'c1',
      slug: 'matinee-atelier',
      kind: 'Vlog',
      title: 'Une matinée à l’atelier',
      category: 'Coulisses',
      content: 'Description du vlog.',
      cover: 'https://cdn.example.com/cover.jpg',
      coverType: 'video',
      video: 'https://signed.example.com/video.mp4',
      duration: 'Vidéo',
      status: 'Publié',
    });
  });

  it('mappe un article sans vidéo en couverture image', () => {
    const story = mapContentToStory(
      { ...baseRow, id: 'c2', kind: 'article', video_url: null, categories: { name: 'Techniques' } },
      undefined,
    );
    expect(story.kind).toBe('Article');
    expect(story.category).toBe('Techniques');
    expect(story.coverType).toBe('image');
    expect(story.video).toBeUndefined();
    expect(story.duration).toBe('Lecture');
  });

  it('gère une catégorie en tableau, absente ou un corps nul', () => {
    const arrayCategory = mapContentToStory({ ...baseRow, categories: [{ name: 'Conseils' }] }, undefined);
    expect(arrayCategory.category).toBe('Conseils');

    const noCategory = mapContentToStory({ ...baseRow, categories: null, body: null }, undefined);
    expect(noCategory.category).toBe('Vlog');
    expect(noCategory.content).toBe('');

    const articleFallback = mapContentToStory({ ...baseRow, kind: 'article', categories: null }, undefined);
    expect(articleFallback.category).toBe('Article');
  });

  it('marque un contenu non publié comme brouillon', () => {
    expect(mapContentToStory({ ...baseRow, status: 'draft' }, undefined).status).toBe('Brouillon');
  });

  it('distingue une URL directe d’un chemin de stockage', () => {
    expect(isExternalMediaUrl('https://example.com/v.mp4')).toBe(true);
    expect(isExternalMediaUrl('//example.com/v.mp4')).toBe(true);
    expect(isExternalMediaUrl('/videos/apercu.mp4')).toBe(true);
    expect(isExternalMediaUrl('preview/vlogs/video.mp4')).toBe(false);
    expect(isExternalMediaUrl('  preview/vlogs/video.mp4  ')).toBe(false);
    expect(isExternalMediaUrl('')).toBe(false);
  });
});
