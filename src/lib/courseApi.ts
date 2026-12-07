import { supabase } from './supabase';
import type { CourseCurriculum } from './course';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type LessonVideoPayload = {
  videoUrl?: string;
  playerUrl?: string;
  expiresIn?: number;
};

const lessonVideoError = (status: number, message?: string): Error => new Error(
  message || (status === 404
    ? 'Vidéo à venir.'
    : status === 401
      ? 'Connexion requise pour lire cette leçon.'
      : status === 403
        ? 'Achat confirmé requis pour lire cette leçon.'
        : 'Vidéo indisponible.'),
);

async function postLessonVideo(path: string, query: string): Promise<LessonVideoPayload> {
  if (!supabase) throw new Error('La lecture vidéo est indisponible en mode démonstration.');
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  const response = await fetch(`${path}?${query}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  const payload: (LessonVideoPayload & { error?: string }) | null = await response.json().catch(() => null);
  if (!response.ok) throw lessonVideoError(response.status, payload?.error);
  if (!payload?.videoUrl && !payload?.playerUrl) throw new Error('Vidéo indisponible.');
  return payload;
}

export async function fetchCourseCurriculum(productId: string): Promise<CourseCurriculum | null> {
  if (!supabase || !UUID_PATTERN.test(productId)) return null;
  const { data, error } = await supabase.rpc('get_course_curriculum', { p_product_id: productId });
  if (error) throw new Error(error.message);
  return (data as CourseCurriculum | null) ?? null;
}

export async function setLessonCompleted(
  lessonId: string,
  completed: boolean,
): Promise<{ total: number; completed: number }> {
  if (!supabase) throw new Error('Connexion requise pour enregistrer la progression.');
  const { data, error } = await supabase.rpc('set_lesson_completed', {
    p_lesson_id: lessonId,
    p_completed: completed,
  });
  if (error) throw new Error(error.message);
  const row = (data ?? {}) as { total?: number; completed?: number };
  return { total: Number(row.total) || 0, completed: Number(row.completed) || 0 };
}

export async function saveLessonPosition(lessonId: string, seconds: number): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.rpc('save_lesson_position', {
    p_lesson_id: lessonId,
    p_position_seconds: Math.max(0, Math.round(seconds)),
  });
  if (error) throw new Error(error.message);
}

export async function fetchLessonVideo(lessonId: string): Promise<LessonVideoPayload> {
  return postLessonVideo('/.netlify/functions/secure-lesson-video', `lesson_id=${encodeURIComponent(lessonId)}`);
}

export async function fetchFullCourseVideo(productId: string): Promise<LessonVideoPayload> {
  return postLessonVideo('/.netlify/functions/secure-video', `product_id=${encodeURIComponent(productId)}`);
}
