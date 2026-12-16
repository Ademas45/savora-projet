import { useCallback, useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, ClipboardCheck, Eye, FileVideo, Plus, Trash2 } from 'lucide-react';
import type { FormEvent } from 'react';
import type { supabase } from '../src/lib/supabase';
import { uploadWithProgress } from '../src/lib/uploadProgress';
import { UploadProgress } from './UploadProgress';

type Client = NonNullable<typeof supabase>;

type FormationOption = { id: string; title: string };

type SectionRow = {
  id: string;
  title: string;
  position: number;
};

type LessonRow = {
  id: string;
  section_id: string;
  title: string;
  description: string | null;
  duration_seconds: number | null;
  position: number;
  is_preview: boolean;
  video_asset_path: string | null;
  video_asset_id: string;
  video_provider: string;
};

type LessonDraft = {
  title: string;
  description: string;
  durationMinutes: string;
  sectionId: string;
  isPreview: boolean;
};

const cleanFileName = (name: string) =>
  name.normalize('NFKD').replace(/[^a-zA-Z0-9._-]/g, '-');

const sortedSections = (sections: SectionRow[]) =>
  [...sections].sort((left, right) => left.position - right.position);

const sortedLessons = (lessons: LessonRow[], sectionId: string) =>
  lessons
    .filter(lesson => lesson.section_id === sectionId)
    .sort((left, right) => left.position - right.position);

/** Ordre global attendu par `reorder_course_content` : modules puis leçons. */
const flattenOrder = (sections: SectionRow[], lessons: LessonRow[]) =>
  sortedSections(sections).flatMap(section => sortedLessons(lessons, section.id));

export function AdminCourseManager({
  client,
  formations,
  onNotice,
}: {
  client: Client;
  formations: FormationOption[];
  onNotice: (message: string) => void;
}) {
  const [selectedId, setSelectedId] = useState('');
  const [sections, setSections] = useState<SectionRow[]>([]);
  const [lessons, setLessons] = useState<LessonRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [sectionTitle, setSectionTitle] = useState('');
  const [sectionTitles, setSectionTitles] = useState<Record<string, string>>({});
  const [editingLessonId, setEditingLessonId] = useState<string | null>(null);
  const [lessonDraft, setLessonDraft] = useState<LessonDraft>({
    title: '',
    description: '',
    durationMinutes: '',
    sectionId: '',
    isPreview: false,
  });
  const [busy, setBusy] = useState(false);
  const [upload, setUpload] = useState<{ lessonId: string; fileName: string; percent: number } | null>(null);

  useEffect(() => {
    if (!selectedId && formations.length) setSelectedId(formations[0].id);
  }, [formations, selectedId]);

  const load = useCallback(async () => {
    if (!selectedId) {
      setSections([]);
      setLessons([]);
      return;
    }
    setLoading(true);
    const [sectionResult, lessonResult] = await Promise.all([
      client
        .from('course_sections')
        .select('id,title,position')
        .eq('product_id', selectedId)
        .order('position'),
      client
        .from('lessons')
        .select('id,section_id,title,description,duration_seconds,position,is_preview,video_asset_path,video_asset_id,video_provider')
        .eq('product_id', selectedId)
        .order('position'),
    ]);
    setLoading(false);
    if (sectionResult.error) {
      onNotice(sectionResult.error.message);
      return;
    }
    if (lessonResult.error) {
      onNotice(lessonResult.error.message);
      return;
    }
    const nextSections = (sectionResult.data ?? []) as SectionRow[];
    const nextLessons = (lessonResult.data ?? []) as LessonRow[];
    setSections(nextSections);
    setLessons(nextLessons);
    setSectionTitles(Object.fromEntries(nextSections.map(section => [section.id, section.title])));
    setEditingLessonId(null);
  }, [client, onNotice, selectedId]);

  useEffect(() => {
    void load();
  }, [load]);

  const nextSectionPosition = () =>
    sections.reduce((maximum, section) => Math.max(maximum, section.position), 0) + 1;
  const addSection = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedId || !sectionTitle.trim() || busy) return;
    setBusy(true);
    const { error } = await client.from('course_sections').insert({
      product_id: selectedId,
      title: sectionTitle.trim(),
      position: nextSectionPosition(),
    });
    setBusy(false);
    onNotice(error?.message ?? 'Module créé.');
    if (!error) {
      setSectionTitle('');
      await load();
    }
  };

  const renameSection = async (section: SectionRow) => {
    const title = (sectionTitles[section.id] ?? '').trim();
    if (!title || title === section.title) return;
    const { error } = await client
      .from('course_sections')
      .update({ title })
      .eq('id', section.id);
    onNotice(error?.message ?? 'Module renommé.');
    if (!error) await load();
  };

  const deleteSection = async (section: SectionRow) => {
    const count = sortedLessons(lessons, section.id).length;
    const confirmation = window.confirm(
      count
        ? `Supprimer le module « ${section.title} » et ses ${count} leçon(s) ? Cette action est définitive.`
        : `Supprimer le module « ${section.title} » ?`,
    );
    if (!confirmation) return;
    const videoPaths = sortedLessons(lessons, section.id)
      .map(lesson => lesson.video_asset_path)
      .filter((path): path is string => Boolean(path));
    const { error } = await client.from('course_sections').delete().eq('id', section.id);
    if (!error && videoPaths.length) {
      await client.storage.from('course-videos-private').remove(videoPaths);
    }
    onNotice(error?.message ?? 'Module supprimé.');
    if (!error) await load();
  };

  const persistOrder = async (
    orderedSectionList: SectionRow[],
    orderedLessonList: LessonRow[],
  ) => {
    const { error } = await client.rpc('reorder_course_content', {
      p_product_id: selectedId,
      p_section_ids: orderedSectionList.map(section => section.id),
      p_lesson_ids: orderedLessonList.map(lesson => lesson.id),
    });
    if (error) {
      onNotice(error.message);
      return;
    }
    await load();
  };

  const moveSection = async (section: SectionRow, direction: -1 | 1) => {
    const ordered = sortedSections(sections);
    const index = ordered.findIndex(item => item.id === section.id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= ordered.length) return;
    const nextSections = [...ordered];
    [nextSections[index], nextSections[target]] = [nextSections[target], nextSections[index]];
    const nextSectionsWithPosition = nextSections.map((item, position) => ({
      ...item,
      position: position + 1,
    }));
    const nextLessons = flattenOrder(nextSectionsWithPosition, lessons).map((lesson, position) => ({
      ...lesson,
      position: position + 1,
    }));
    await persistOrder(nextSectionsWithPosition, nextLessons);
  };

  const moveLesson = async (lesson: LessonRow, direction: -1 | 1) => {
    const sectionLessons = sortedLessons(lessons, lesson.section_id);
    const index = sectionLessons.findIndex(item => item.id === lesson.id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= sectionLessons.length) return;
    const nextSectionLessons = [...sectionLessons];
    [nextSectionLessons[index], nextSectionLessons[target]] = [nextSectionLessons[target], nextSectionLessons[index]];
    // Les positions locales doivent suivre l'échange, sinon `flattenOrder`
    // retrie les leçons selon leurs anciennes positions et annule le déplacement.
    const reorderedSectionLessons = nextSectionLessons.map((item, position) => ({
      ...item,
      position: position + 1,
    }));
    const nextLessons = flattenOrder(sections, [
      ...lessons.filter(item => item.section_id !== lesson.section_id),
      ...reorderedSectionLessons,
    ]).map((item, position) => ({ ...item, position: position + 1 }));
    await persistOrder(sections, nextLessons);
  };

  const uploadLessonVideo = async (lesson: LessonRow, file?: File) => {
    if (!file) return;
    setBusy(true);
    const path = `lessons/${lesson.id}/${crypto.randomUUID()}/${cleanFileName(file.name)}`;
    setUpload({ lessonId: lesson.id, fileName: file.name, percent: 0 });
    onNotice(`Téléversement de « ${file.name} » en cours…`);
    try {
      await uploadWithProgress({
        client,
        bucket: 'course-videos-private',
        path,
        file,
        onProgress: percent => setUpload(current =>
          current && current.lessonId === lesson.id ? { ...current, percent } : current),
      });
    } catch (uploadError) {
      setUpload(null);
      setBusy(false);
      onNotice(uploadError instanceof Error ? uploadError.message : 'Téléversement impossible.');
      return;
    }
    const { error } = await client
      .from('lessons')
      .update({ video_provider: 'upload', video_asset_id: '', video_asset_path: path })
      .eq('id', lesson.id);
    if (error) {
      await client.storage.from('course-videos-private').remove([path]);
    } else if (lesson.video_asset_path) {
      await client.storage.from('course-videos-private').remove([lesson.video_asset_path]);
    }
    setUpload(null);
    setBusy(false);
    onNotice(error?.message ?? 'Vidéo de la leçon téléversée.');
    if (!error) await load();
  };

  const saveLesson = async (event: FormEvent, lesson: LessonRow) => {
    event.preventDefault();
    if (!lessonDraft.title.trim() || busy) return;
    setBusy(true);
    const minutes = Number(lessonDraft.durationMinutes);
    const { error } = await client
      .from('lessons')
      .update({
        title: lessonDraft.title.trim(),
        description: lessonDraft.description.trim() || null,
        duration_seconds: Number.isFinite(minutes) && minutes > 0 ? Math.round(minutes * 60) : null,
        section_id: lessonDraft.sectionId || lesson.section_id,
        is_preview: lessonDraft.isPreview,
      })
      .eq('id', lesson.id);
    setBusy(false);
    onNotice(error?.message ?? 'Leçon mise à jour.');
    if (!error) {
      setEditingLessonId(null);
      await load();
    }
  };

  const startEditing = (lesson: LessonRow) => {
    setEditingLessonId(lesson.id);
    setLessonDraft({
      title: lesson.title,
      description: lesson.description ?? '',
      durationMinutes: lesson.duration_seconds ? String(Math.round(lesson.duration_seconds / 60)) : '',
      sectionId: lesson.section_id,
      isPreview: lesson.is_preview,
    });
  };

  const togglePreview = async (lesson: LessonRow) => {
    const { error } = await client
      .from('lessons')
      .update({ is_preview: !lesson.is_preview })
      .eq('id', lesson.id);
    onNotice(error?.message ?? (lesson.is_preview ? 'Aperçu retiré.' : 'Leçon ouverte en aperçu gratuit.'));
    if (!error) await load();
  };

  const deleteLesson = async (lesson: LessonRow) => {
    if (!window.confirm(`Supprimer la leçon « ${lesson.title} » ? Cette action est définitive.`)) return;
    const { error } = await client.from('lessons').delete().eq('id', lesson.id);
    if (!error && lesson.video_asset_path) {
      await client.storage.from('course-videos-private').remove([lesson.video_asset_path]);
    }
    onNotice(error?.message ?? 'Leçon supprimée.');
    if (!error) await load();
  };

  const selectedFormation = formations.find(formation => formation.id === selectedId);

  return <section className="admin-panel admin-course-manager">
    <h2><ClipboardCheck size={18}/> Contenus des formations</h2>
    <p className="admin-user-label">
      Créez les modules, ajoutez les leçons, téléversez une vidéo par leçon et ouvrez
      éventuellement un aperçu gratuit. La progression des apprenants est conservée.
    </p>

    <label className="admin-course-picker">Formation
      <select value={selectedId} disabled={busy} onChange={event => setSelectedId(event.target.value)}>
        {formations.length === 0 && <option value="">Aucune formation au catalogue</option>}
        {formations.map(formation => <option key={formation.id} value={formation.id}>{formation.title}</option>)}
      </select>
    </label>

    {!selectedFormation
      ? <p className="admin-empty">Créez d’abord une formation dans le catalogue, puis revenez ici pour composer son programme.</p>
      : loading
        ? <p className="admin-user-label">Chargement du programme…</p>
        : <>
          <form className="admin-inline-form admin-course-add" onSubmit={addSection}>
            <input
              value={sectionTitle}
              onChange={event => setSectionTitle(event.target.value)}
              placeholder="Titre du module (ex. Les bases du feuilletage)"
              aria-label="Titre du nouveau module"
              required
            />
            <button className="admin-primary" disabled={busy}><Plus size={15}/> Ajouter le module</button>
          </form>

          {sections.length === 0 && <p className="admin-empty">
            Aucun module. Un module « Programme » sera créé automatiquement à l’application de la migration
            pour les leçons existantes ; sinon, ajoutez-en un ci-dessus.
          </p>}

          <div className="admin-course-modules">
            {sortedSections(sections).map((section, sectionIndex) => {
              const sectionLessons = sortedLessons(lessons, section.id);
              return <article className="admin-course-module" key={section.id}>
                <header>
                  <span className="admin-course-index">{String(sectionIndex + 1).padStart(2, '0')}</span>
                  <input
                    value={sectionTitles[section.id] ?? section.title}
                    onChange={event => setSectionTitles(current => ({ ...current, [section.id]: event.target.value }))}
                    aria-label={`Titre du module ${sectionIndex + 1}`}
                  />
                  <button type="button" onClick={() => void renameSection(section)}>Renommer</button>
                  <button
                    type="button"
                    onClick={() => void moveSection(section, -1)}
                    disabled={sectionIndex === 0}
                    aria-label={`Monter le module ${section.title}`}
                  ><ArrowUp size={14}/></button>
                  <button
                    type="button"
                    onClick={() => void moveSection(section, 1)}
                    disabled={sectionIndex === sortedSections(sections).length - 1}
                    aria-label={`Descendre le module ${section.title}`}
                  ><ArrowDown size={14}/></button>
                  <button
                    type="button"
                    className="admin-danger"
                    onClick={() => void deleteSection(section)}
                    aria-label={`Supprimer le module ${section.title}`}
                  ><Trash2 size={14}/></button>
                </header>

                <div className="admin-course-lessons">
                  {sectionLessons.length === 0 && <p className="admin-user-label">Aucune leçon dans ce module.</p>}
                  {sectionLessons.map((lesson, lessonIndex) => <div className="admin-course-lesson" key={lesson.id}>
                    <div className="admin-course-lesson-main">
                      <span className="admin-course-index">{String(lessonIndex + 1).padStart(2, '0')}</span>
                      <div>
                        <b>{lesson.title}</b>
                        <small>
                          {lesson.duration_seconds ? `${Math.round(lesson.duration_seconds / 60)} min · ` : ''}
                          {lesson.video_asset_path
                            ? 'vidéo téléversée'
                            : lesson.video_asset_id
                              ? `vidéo ${lesson.video_provider}`
                              : 'vidéo manquante'}
                          {lesson.is_preview ? ' · aperçu gratuit' : ''}
                        </small>
                      </div>
                      {lesson.is_preview && <span className="admin-course-badge">Aperçu</span>}
                    </div>
                    <div className="admin-course-lesson-actions">
                      <label className="admin-course-upload">
                        <FileVideo size={14}/> {lesson.video_asset_path ? 'Remplacer la vidéo' : 'Téléverser la vidéo'}
                        <input
                          type="file"
                          accept="video/*"
                          disabled={busy}
                          onChange={event => {
                            void uploadLessonVideo(lesson, event.target.files?.[0]);
                            event.target.value = '';
                          }}
                        />
                      </label>
                      <button type="button" onClick={() => startEditing(lesson)}>Modifier</button>
                      <button type="button" onClick={() => void togglePreview(lesson)}>
                        <Eye size={14}/> {lesson.is_preview ? 'Retirer l’aperçu' : 'Ouvrir en aperçu'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void moveLesson(lesson, -1)}
                        disabled={lessonIndex === 0}
                        aria-label={`Monter la leçon ${lesson.title}`}
                      ><ArrowUp size={14}/></button>
                      <button
                        type="button"
                        onClick={() => void moveLesson(lesson, 1)}
                        disabled={lessonIndex === sectionLessons.length - 1}
                        aria-label={`Descendre la leçon ${lesson.title}`}
                      ><ArrowDown size={14}/></button>
                      <button
                        type="button"
                        className="admin-danger"
                        onClick={() => void deleteLesson(lesson)}
                        aria-label={`Supprimer la leçon ${lesson.title}`}
                      ><Trash2 size={14}/></button>
                    </div>

                    {upload?.lessonId === lesson.id && <UploadProgress
                      fileName={upload.fileName}
                      percent={upload.percent}
                      label={`Téléversement de la vidéo de la leçon ${lesson.title}`}
                    />}

                    {editingLessonId === lesson.id && <form className="admin-course-edit" onSubmit={event => void saveLesson(event, lesson)}>
                      <label> Titre
                        <input
                          value={lessonDraft.title}
                          onChange={event => setLessonDraft(current => ({ ...current, title: event.target.value }))}
                          required
                        />
                      </label>
                      <label>Durée (minutes)
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={lessonDraft.durationMinutes}
                          onChange={event => setLessonDraft(current => ({ ...current, durationMinutes: event.target.value }))}
                        />
                      </label>
                      <label>Module
                        <select
                          value={lessonDraft.sectionId}
                          onChange={event => setLessonDraft(current => ({ ...current, sectionId: event.target.value }))}
                        >
                          {sortedSections(sections).map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
                        </select>
                      </label>
                      <label className="admin-course-edit-full">Description
                        <textarea
                          rows={3}
                          value={lessonDraft.description}
                          onChange={event => setLessonDraft(current => ({ ...current, description: event.target.value }))}
                        />
                      </label>
                      <label className="admin-check admin-course-edit-full admin-course-preview-option">
                        <input
                          type="checkbox"
                          checked={lessonDraft.isPreview}
                          onChange={event => setLessonDraft(current => ({ ...current, isPreview: event.target.checked }))}
                        />
                        <span>
                          <b>Aperçu gratuit</b>
                          <small>Rendre cette leçon visible avant l’achat.</small>
                        </span>
                      </label>
                      <div className="admin-course-edit-actions">
                        <button type="submit" className="admin-primary" disabled={busy}>Enregistrer</button>
                        <button type="button" onClick={() => setEditingLessonId(null)}>Annuler</button>
                      </div>
                    </form>}
                  </div>)}
                </div>

                <AddLessonForm
                  client={client}
                  productId={selectedId}
                  sectionId={section.id}
                  nextPosition={() => lessons.reduce((maximum, lesson) => Math.max(maximum, lesson.position), 0) + 1}
                  onNotice={onNotice}
                  onCreated={() => { void load(); }}
                />
              </article>;
            })}
          </div>
        </>}
  </section>;
}

function AddLessonForm({
  client,
  productId,
  sectionId,
  nextPosition,
  onNotice,
  onCreated,
}: {
  client: Client;
  productId: string;
  sectionId: string;
  nextPosition: () => number;
  onNotice: (message: string) => void;
  onCreated: () => void;
}) {
  const [draft, setDraft] = useState({ title: '', description: '', durationMinutes: '', isPreview: false });
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!draft.title.trim() || busy) return;
    setBusy(true);
    const minutes = Number(draft.durationMinutes);
    const { error } = await client
      .from('lessons')
      .insert({
        product_id: productId,
        section_id: sectionId,
        title: draft.title.trim(),
        description: draft.description.trim() || null,
        duration_seconds: Number.isFinite(minutes) && minutes > 0 ? Math.round(minutes * 60) : null,
        position: nextPosition(),
        is_preview: draft.isPreview,
        video_provider: 'upload',
        video_asset_id: '',
        video_asset_path: null,
      });
    setBusy(false);
    if (error) {
      onNotice(error.message);
      return;
    }
    setDraft({ title: '', description: '', durationMinutes: '', isPreview: false });
    onNotice('Leçon créée. Ajoutez sa vidéo dans la liste.');
    onCreated();
  };

  return <form className="admin-course-add-lesson" onSubmit={submit}>
    <b>Ajouter une leçon</b>
    <label> Titre
      <input
        value={draft.title}
        onChange={event => setDraft(current => ({ ...current, title: event.target.value }))}
        required
      />
    </label>
    <label>Durée (minutes)
      <input
        type="number"
        min="0"
        step="1"
        value={draft.durationMinutes}
        onChange={event => setDraft(current => ({ ...current, durationMinutes: event.target.value }))}
      />
    </label>
    <label className="admin-course-add-full">Description
      <textarea
        rows={2}
        value={draft.description}
        onChange={event => setDraft(current => ({ ...current, description: event.target.value }))}
      />
    </label>
    <label className="admin-check admin-course-preview-option">
      <input
        type="checkbox"
        checked={draft.isPreview}
        onChange={event => setDraft(current => ({ ...current, isPreview: event.target.checked }))}
      />
      <span>
        <b>Aperçu gratuit</b>
        <small>Rendre cette leçon visible avant l’achat.</small>
      </span>
    </label>
    <button className="admin-primary" disabled={busy}><Plus size={15}/> Créer la leçon</button>
  </form>;
}
