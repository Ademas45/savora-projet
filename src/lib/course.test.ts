import { describe, expect, it } from 'vitest';
import {
  findLesson,
  flattenLessons,
  formatLessonDuration,
  lessonProgressPercent,
  neighbourLesson,
  resolveResumeLesson,
} from './course';
import type { CourseCurriculum, CourseLesson, CourseSection } from './course';

const lesson = (overrides: Partial<CourseLesson> = {}): CourseLesson => ({
  id: 'lesson-1',
  title: 'Leçon 1',
  description: null,
  position: 1,
  duration_seconds: 600,
  is_preview: false,
  has_video: true,
  completed: false,
  position_seconds: 0,
  last_viewed_at: null,
  ...overrides,
});

const section = (overrides: Partial<CourseSection> = {}): CourseSection => ({
  id: 'section-1',
  title: 'Module 1',
  position: 1,
  lessons: [lesson()],
  ...overrides,
});

const curriculum = (sections: CourseSection[]): CourseCurriculum => ({
  product: {
    id: 'product-1',
    title: 'Formation',
    slug: 'formation',
    description: '',
    cover_url: null,
    price_xof: 15000,
    status: 'published',
    has_access: true,
    has_full_video: false,
  },
  sections,
  progress: { total: sections.reduce((total, item) => total + item.lessons.length, 0), completed: 0 },
});

describe('flattenLessons', () => {
  it('flattenLessons_programme_vide_retourne_tableau_vide', () => {
    expect(flattenLessons(null)).toEqual([]);
    expect(flattenLessons(curriculum([]))).toEqual([]);
  });

  it('flattenLessons_modules_et_lecons_desordonnes_respecte_les_positions', () => {
    const result = flattenLessons(curriculum([
      section({
        id: 'section-2',
        position: 2,
        lessons: [
          lesson({ id: 'lesson-4', position: 4 }),
          lesson({ id: 'lesson-3', position: 3 }),
        ],
      }),
      section({
        id: 'section-1',
        position: 1,
        lessons: [
          lesson({ id: 'lesson-2', position: 2 }),
          lesson({ id: 'lesson-1', position: 1 }),
        ],
      }),
    ]));

    expect(result.map(item => item.id)).toEqual(['lesson-1', 'lesson-2', 'lesson-3', 'lesson-4']);
  });
});

describe('lessonProgressPercent', () => {
  it('lessonProgressPercent_total_nul_retourne_zero', () => {
    expect(lessonProgressPercent(0, 0)).toBe(0);
    expect(lessonProgressPercent(2, -1)).toBe(0);
  });

  it('lessonProgressPercent_valeurs_normales_arrondit', () => {
    expect(lessonProgressPercent(1, 3)).toBe(33);
    expect(lessonProgressPercent(2, 3)).toBe(67);
    expect(lessonProgressPercent(3, 3)).toBe(100);
  });

  it('lessonProgressPercent_valeurs_incoherentes_borne', () => {
    expect(lessonProgressPercent(5, 3)).toBe(100);
    expect(lessonProgressPercent(-1, 3)).toBe(0);
    expect(lessonProgressPercent(Number.NaN, 3)).toBe(0);
  });
});

describe('resolveResumeLesson', () => {
  it('resolveResumeLesson_programme_vide_retourne_null', () => {
    expect(resolveResumeLesson(null)).toBeNull();
    expect(resolveResumeLesson(curriculum([]))).toBeNull();
  });

  it('resolveResumeLesson_derniere_consultation_non_terminee_prioritaire', () => {
    const result = resolveResumeLesson(curriculum([
      section({
        lessons: [
          lesson({ id: 'ancienne', last_viewed_at: '2026-12-01T10:00:00Z', completed: false }),
          lesson({ id: 'recente', position: 2, last_viewed_at: '2026-12-05T10:00:00Z', completed: false }),
          lesson({ id: 'terminee', position: 3, last_viewed_at: '2026-12-06T10:00:00Z', completed: true }),
        ],
      }),
    ]));

    expect(result?.id).toBe('recente');
  });

  it('resolveResumeLesson_sans_consultation_prend_la_premiere_incomplete', () => {
    const result = resolveResumeLesson(curriculum([
      section({
        lessons: [
          lesson({ id: 'terminee', completed: true }),
          lesson({ id: 'incomplete', position: 2, completed: false }),
        ],
      }),
    ]));

    expect(result?.id).toBe('incomplete');
  });

  it('resolveResumeLesson_tout_termine_retourne_la_premiere_lecon', () => {
    const result = resolveResumeLesson(curriculum([
      section({
        lessons: [
          lesson({ id: 'premiere', completed: true }),
          lesson({ id: 'deuxieme', position: 2, completed: true }),
        ],
      }),
    ]));

    expect(result?.id).toBe('premiere');
  });
});

describe('findLesson et neighbourLesson', () => {
  const programme = curriculum([
    section({
      lessons: [
        lesson({ id: 'a', position: 1 }),
        lesson({ id: 'b', position: 2 }),
        lesson({ id: 'c', position: 3 }),
      ],
    }),
  ]);

  it('findLesson_identifiant_absent_retourne_null', () => {
    expect(findLesson(programme, null)).toBeNull();
    expect(findLesson(programme, 'inconnue')).toBeNull();
  });

  it('findLesson_identifiant_present_retourne_la_lecon', () => {
    expect(findLesson(programme, 'b')?.id).toBe('b');
  });

  it('neighbourLesson_retourne_les_voisines_et_null_aux_extremites', () => {
    expect(neighbourLesson(programme, 'a', -1)).toBeNull();
    expect(neighbourLesson(programme, 'b', -1)?.id).toBe('a');
    expect(neighbourLesson(programme, 'b', 1)?.id).toBe('c');
    expect(neighbourLesson(programme, 'c', 1)).toBeNull();
  });
});

describe('formatLessonDuration', () => {
  it('formatLessonDuration_duree_inconnue_retourne_vide', () => {
    expect(formatLessonDuration(null)).toBe('');
    expect(formatLessonDuration(0)).toBe('');
  });

  it('formatLessonDuration_minutes_et_heures', () => {
    expect(formatLessonDuration(600)).toBe('10 min');
    expect(formatLessonDuration(3600)).toBe('1 h');
    expect(formatLessonDuration(5400)).toBe('1 h 30');
  });
});
