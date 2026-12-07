export type CourseProduct = {
  id: string;
  title: string;
  slug: string;
  description: string;
  cover_url: string | null;
  price_xof: number;
  status: string;
  has_access: boolean;
  has_full_video: boolean;
};

export type CourseLesson = {
  id: string;
  title: string;
  description: string | null;
  position: number;
  duration_seconds: number | null;
  is_preview: boolean;
  has_video: boolean;
  completed: boolean;
  position_seconds: number;
  last_viewed_at: string | null;
};

export type CourseSection = {
  id: string;
  title: string;
  position: number;
  lessons: CourseLesson[];
};

export type CourseCurriculum = {
  product: CourseProduct;
  sections: CourseSection[];
  progress: { total: number; completed: number };
};

/** Aplatit les modules en respectant leur position et celle des leçons. */
export function flattenLessons(curriculum: CourseCurriculum | null): CourseLesson[] {
  if (!curriculum) return [];
  return [...curriculum.sections]
    .sort((left, right) => left.position - right.position)
    .flatMap(section => [...section.lessons].sort((left, right) => left.position - right.position));
}

/** Retourne un pourcentage borné, même si les compteurs sont incohérents. */
export function lessonProgressPercent(completed: number, total: number): number {
  if (!Number.isFinite(completed) || !Number.isFinite(total) || total <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((completed / total) * 100)));
}

const timestamp = (value: string | null): number => {
  if (!value) return 0;
  const parsed = new Date(value).getTime();
  return Number.isFinite(parsed) ? parsed : 0;
};

/**
 * Choisit la leçon à ouvrir : la dernière consultation non terminée, sinon la
 * première leçon incomplète, sinon la première leçon (révision).
 */
export function resolveResumeLesson(curriculum: CourseCurriculum | null): CourseLesson | null {
  const lessons = flattenLessons(curriculum);
  if (!lessons.length) return null;

  const inProgress = lessons
    .filter(lesson => !lesson.completed && lesson.last_viewed_at)
    .sort((left, right) => timestamp(right.last_viewed_at) - timestamp(left.last_viewed_at));

  if (inProgress.length) return inProgress[0];
  return lessons.find(lesson => !lesson.completed) ?? lessons[0];
}

export function findLesson(curriculum: CourseCurriculum | null, lessonId: string | null): CourseLesson | null {
  if (!lessonId) return null;
  return flattenLessons(curriculum).find(lesson => lesson.id === lessonId) ?? null;
}

/** Leçon voisine dans l'ordre global du programme, ou null aux extrémités. */
export function neighbourLesson(
  curriculum: CourseCurriculum | null,
  lessonId: string | null,
  direction: -1 | 1,
): CourseLesson | null {
  const lessons = flattenLessons(curriculum);
  const index = lessons.findIndex(lesson => lesson.id === lessonId);
  if (index < 0) return null;
  return lessons[index + direction] ?? null;
}

/** Minutes lisibles ; chaîne vide si la durée est inconnue. */
export function formatLessonDuration(seconds: number | null | undefined): string {
  if (!seconds || seconds <= 0) return '';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} h ${String(rest).padStart(2, '0')}` : `${hours} h`;
}
