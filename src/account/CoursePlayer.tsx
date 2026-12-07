import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft, ArrowRight, Check, CircleAlert, ExternalLink, GraduationCap,
  LoaderCircle, LockKeyhole, Play, RotateCcw, X,
} from 'lucide-react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import {
  fetchCourseCurriculum, fetchFullCourseVideo, fetchLessonVideo,
  saveLessonPosition, setLessonCompleted,
} from '../lib/courseApi';
import type { LessonVideoPayload } from '../lib/courseApi';
import {
  findLesson, flattenLessons, formatLessonDuration, lessonProgressPercent,
  neighbourLesson, resolveResumeLesson,
} from '../lib/course';
import type { CourseCurriculum, CourseLesson } from '../lib/course';
import { AccountError, AccountLoading } from './AccountShell';
import type { AccountData } from './useAccountData';

type LoadState = 'loading' | 'ready' | 'error';
type VideoState = 'idle' | 'loading' | 'ready' | 'missing' | 'error';

export function CoursePlayer() {
  const { productId } = useParams<{ productId: string }>();
  const account = useOutletContext<AccountData>();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const playerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const resumeRef = useRef(false);
  const retryVideoRef = useRef(false);
  const lastSavedRef = useRef(0);

  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [loadError, setLoadError] = useState('');
  const [loadVersion, setLoadVersion] = useState(0);
  const [curriculum, setCurriculum] = useState<CourseCurriculum | null>(null);
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const [video, setVideo] = useState<LessonVideoPayload | null>(null);
  const [videoState, setVideoState] = useState<VideoState>('idle');
  const [videoError, setVideoError] = useState('');
  const [videoVersion, setVideoVersion] = useState(0);
  const [completedBusy, setCompletedBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [noticeKind, setNoticeKind] = useState<'success' | 'error'>('success');
  const [fullVideo, setFullVideo] = useState<LessonVideoPayload | null>(null);
  const [fullVideoBusy, setFullVideoBusy] = useState(false);
  const [fullVideoError, setFullVideoError] = useState('');

  useEffect(() => {
    if (!productId) {
      setLoadState('error');
      setLoadError('Formation introuvable.');
      return;
    }
    let alive = true;
    setLoadState('loading');
    setLoadError('');
    setCurriculum(null);
    setActiveLessonId(null);
    setVideo(null);
    setVideoState('idle');
    setFullVideo(null);
    setNotice('');

    void fetchCourseCurriculum(productId)
      .then(data => {
        if (!alive) return;
        if (!data) {
          setLoadState('error');
          setLoadError('Cette formation est introuvable ou n’est plus disponible.');
          return;
        }
        setCurriculum(data);
        setActiveLessonId(resolveResumeLesson(data)?.id ?? null);
        setLoadState('ready');
      })
      .catch(error => {
        if (!alive) return;
        setLoadState('error');
        setLoadError(error instanceof Error ? error.message : 'Le programme n’a pas pu être chargé.');
      });

    return () => { alive = false; };
  }, [productId, loadVersion]);

  const lessons = useMemo(() => flattenLessons(curriculum), [curriculum]);
  const activeLesson = findLesson(curriculum, activeLessonId);
  const previousLesson = neighbourLesson(curriculum, activeLessonId, -1);
  const nextLesson = neighbourLesson(curriculum, activeLessonId, 1);
  const activeSection = curriculum?.sections.find(section =>
    section.lessons.some(lesson => lesson.id === activeLessonId));
  const lessonNumbers = useMemo(
    () => new Map(lessons.map((lesson, index) => [lesson.id, index + 1])),
    [lessons],
  );
  const completedCount = curriculum?.progress.completed ?? lessons.filter(lesson => lesson.completed).length;
  const totalCount = curriculum?.progress.total ?? lessons.length;
  const percent = lessonProgressPercent(completedCount, totalCount);

  useEffect(() => {
    resumeRef.current = false;
    retryVideoRef.current = false;
    lastSavedRef.current = 0;
  }, [activeLessonId]);

  useEffect(() => {
    if (!activeLessonId) return;
    let alive = true;
    setVideo(null);
    setVideoState('loading');
    setVideoError('');

    void fetchLessonVideo(activeLessonId)
      .then(payload => {
        if (!alive) return;
        setVideo(payload);
        setVideoState('ready');
      })
      .catch(error => {
        if (!alive) return;
        const message = error instanceof Error ? error.message : 'Vidéo indisponible.';
        setVideoError(message);
        setVideoState(message.startsWith('Vidéo à venir') ? 'missing' : 'error');
      });

    return () => { alive = false; };
  }, [activeLessonId, videoVersion]);

  useEffect(() => {
    if (loadState === 'ready' && activeLessonId) titleRef.current?.focus();
  }, [activeLessonId, loadState]);

  useEffect(() => {
    if (!activeLessonId) return;
    const persist = () => {
      const player = videoRef.current;
      if (player && player.currentTime > 0) {
        void saveLessonPosition(activeLessonId, player.currentTime).catch(() => undefined);
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') persist();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', persist);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', persist);
      persist();
    };
  }, [activeLessonId]);

  const announce = (message: string, kind: 'success' | 'error' = 'success') => {
    setNotice(message);
    setNoticeKind(kind);
  };

  const markCompleted = async (completed: boolean) => {
    if (!activeLesson || completedBusy) return;
    setCompletedBusy(true);
    try {
      const progress = await setLessonCompleted(activeLesson.id, completed);
      setCurriculum(current => current ? {
        ...current,
        progress,
        sections: current.sections.map(section => ({
          ...section,
          lessons: section.lessons.map(lesson =>
            lesson.id === activeLesson.id ? { ...lesson, completed } : lesson),
        })),
      } : current);
      account.refreshProgress();
      announce(completed ? 'Leçon marquée comme terminée.' : 'Leçon marquée à revoir.');
    } catch (error) {
      announce(error instanceof Error ? error.message : 'La progression n’a pas pu être enregistrée.', 'error');
    } finally {
      setCompletedBusy(false);
    }
  };

  const handleLoadedMetadata = () => {
    const player = videoRef.current;
    if (!player || !activeLesson || resumeRef.current) return;
    resumeRef.current = true;
    const target = Number(activeLesson.position_seconds) || 0;
    if (target > 3 && Number.isFinite(player.duration) && target < player.duration - 3) {
      player.currentTime = target;
    }
  };

  const handleTimeUpdate = () => {
    const player = videoRef.current;
    if (!player || !activeLesson) return;
    const current = player.currentTime;
    if (current - lastSavedRef.current < 10) return;
    lastSavedRef.current = current;
    void saveLessonPosition(activeLesson.id, current).catch(() => undefined);
  };

  const handlePause = () => {
    const player = videoRef.current;
    if (!player || !activeLesson || player.currentTime <= 0) return;
    lastSavedRef.current = player.currentTime;
    void saveLessonPosition(activeLesson.id, player.currentTime).catch(() => undefined);
  };

  const handleEnded = () => {
    const player = videoRef.current;
    if (!activeLesson) return;
    if (player && player.duration > 0) {
      void saveLessonPosition(activeLesson.id, player.duration).catch(() => undefined);
    }
    if (!activeLesson.completed) void markCompleted(true);
  };

  const retryVideo = () => {
    retryVideoRef.current = false;
    setVideoVersion(version => version + 1);
  };

  const handleVideoError = () => {
    if (!retryVideoRef.current) {
      retryVideoRef.current = true;
      setVideoVersion(version => version + 1);
      return;
    }
    setVideoState('error');
    setVideoError('La vidéo n’a pas pu être lue. Vérifiez votre connexion puis réessayez.');
  };

  const selectLesson = (lesson: CourseLesson) => {
    if (lesson.id === activeLessonId) return;
    const player = videoRef.current;
    if (player && activeLessonId && player.currentTime > 0) {
      void saveLessonPosition(activeLessonId, player.currentTime).catch(() => undefined);
      player.pause();
    }
    setActiveLessonId(lesson.id);
    setNotice('');
    setFullVideo(null);
    setFullVideoError('');
    if (window.matchMedia('(max-width: 900px)').matches) {
      window.setTimeout(() => playerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0);
    }
  };

  const loadFullVideo = async () => {
    if (!curriculum) return;
    setFullVideoBusy(true);
    setFullVideoError('');
    try {
      setFullVideo(await fetchFullCourseVideo(curriculum.product.id));
    } catch (error) {
      setFullVideoError(error instanceof Error ? error.message : 'Vidéo complète indisponible.');
    } finally {
      setFullVideoBusy(false);
    }
  };

  if (account.demoMode) {
    return <>
      <header className="account-section-head">
        <span className="eyebrow">LECTEUR DE COURS</span>
        <h1 tabIndex={-1}>Mes formations</h1>
      </header>
      <p className="account-empty">
        <LockKeyhole size={17}/>
        Le lecteur de cours est disponible avec un compte connecté. Le mode démonstration ne contient pas de programme réel.
      </p>
    </>;
  }

  if (loadState === 'loading') {
    return <>
      <header className="account-section-head">
        <span className="eyebrow">LECTEUR DE COURS</span>
        <h1 tabIndex={-1}>Chargement du cours…</h1>
      </header>
      <AccountLoading label="Chargement du programme et de votre progression…"/>
    </>;
  }

  if (loadState === 'error') {
    return <>
      <header className="account-section-head">
        <span className="eyebrow">LECTEUR DE COURS</span>
        <h1 tabIndex={-1}>Cours indisponible</h1>
      </header>
      <AccountError message={loadError} onRetry={() => setLoadVersion(version => version + 1)}/>
    </>;
  }

  if (!curriculum) {
    return <>
      <header className="account-section-head">
        <span className="eyebrow">LECTEUR DE COURS</span>
        <h1 tabIndex={-1}>Cours indisponible</h1>
      </header>
      <p className="account-empty"><CircleAlert size={17}/> Le programme n’a pas pu être chargé.</p>
    </>;
  }

  if (!curriculum.product.has_access) {
    return <>
      <header className="account-section-head">
        <span className="eyebrow">LECTEUR DE COURS</span>
        <h1 tabIndex={-1}>{curriculum.product.title}</h1>
        <p>Cette formation est liée à un achat qui n’est pas confirmé.</p>
      </header>
      <div className="account-empty account-course-gate">
        <LockKeyhole size={20}/>
        <div>
          <b>Accès non confirmé</b>
          <p>Une commande en attente ou annulée ne débloque pas le cours. Vérifiez vos achats ou contactez l’atelier.</p>
          <div className="account-alert-actions">
            <Link to={`/formation/${curriculum.product.slug}`} className="button button-outline">Voir la formation</Link>
            <Link to="/compte/achats" className="button button-outline">Mes achats</Link>
          </div>
        </div>
      </div>
    </>;
  }

  if (!lessons.length) {
    return <>
      <header className="account-section-head">
        <span className="eyebrow">LECTEUR DE COURS</span>
        <h1 tabIndex={-1}>{curriculum.product.title}</h1>
      </header>
      <p className="account-empty">
        <GraduationCap size={17}/>
        Le programme de cette formation est en préparation. Les leçons apparaîtront ici dès leur publication.
      </p>
    </>;
  }

  if (!activeLesson) {
    return <>
      <header className="account-section-head">
        <span className="eyebrow">LECTEUR DE COURS</span>
        <h1 tabIndex={-1}>{curriculum.product.title}</h1>
      </header>
      <p className="account-empty"><CircleAlert size={17}/> Aucune leçon n’est disponible pour le moment.</p>
    </>;
  }

  return <div className="course-player">
    <header className="account-section-head course-player-intro">
      <span className="eyebrow">LECTEUR DE COURS</span>
      <h1 tabIndex={-1}>{curriculum.product.title}</h1>
      <p>{curriculum.product.description || 'Suivez le programme à votre rythme et reprenez où vous en étiez.'}</p>
    </header>

    <div className="course-player-layout">
      <div className="course-player-main" ref={playerRef}>
        <div className="course-player-stage">
          {videoState === 'loading' && <div className="course-player-state">
            <LoaderCircle className="course-spin" size={24}/>
            <b>Chargement de la vidéo…</b>
            <p>La leçon se prépare.</p>
          </div>}

          {videoState === 'missing' && <div className="course-player-state">
            <CircleAlert size={24}/>
            <b>Vidéo à venir</b>
            <p>La vidéo de cette leçon n’est pas encore disponible.</p>
            {curriculum.product.has_full_video && <button
              type="button"
              className="button button-outline"
              onClick={() => void loadFullVideo()}
              disabled={fullVideoBusy}
            >{fullVideoBusy ? 'Chargement…' : 'Voir la vidéo complète de la formation'}</button>}
          </div>}

          {videoState === 'error' && <div className="course-player-state">
            <CircleAlert size={24}/>
            <b>Vidéo indisponible</b>
            <p>{videoError}</p>
            <div className="course-player-state-actions">
              <button type="button" className="button button-outline" onClick={retryVideo}>Réessayer</button>
              {curriculum.product.has_full_video && <button
                type="button"
                className="button button-outline"
                onClick={() => void loadFullVideo()}
                disabled={fullVideoBusy}
              >{fullVideoBusy ? 'Chargement…' : 'Vidéo complète'}</button>}
            </div>
          </div>}

          {videoState === 'ready' && video?.videoUrl && <video
            ref={videoRef}
            className="course-player-video"
            controls
            playsInline
            preload="metadata"
            poster={curriculum.product.cover_url ?? undefined}
            src={video.videoUrl}
            controlsList="nodownload"
            onLoadedMetadata={handleLoadedMetadata}
            onTimeUpdate={handleTimeUpdate}
            onPause={handlePause}
            onEnded={handleEnded}
            onError={handleVideoError}
          >
            Votre navigateur ne prend pas en charge la lecture vidéo.
          </video>}

          {videoState === 'ready' && video?.playerUrl && <iframe
            className="course-player-frame"
            src={video.playerUrl}
            title={`Vidéo de la leçon ${activeLesson.title}`}
            allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
          />}
        </div>

        <div className="course-player-head">
          <span className="eyebrow">{activeSection?.title ?? 'PROGRAMME'} · LEÇON {lessonNumbers.get(activeLesson.id) ?? 1}</span>
          <h2 tabIndex={-1} ref={titleRef}>{activeLesson.title}</h2>
          {activeLesson.description && <p>{activeLesson.description}</p>}
          <div className="course-player-meta">
            {activeLesson.duration_seconds ? <span>{formatLessonDuration(activeLesson.duration_seconds)}</span> : null}
            {activeLesson.is_preview ? <span>Aperçu gratuit</span> : null}
            {activeLesson.completed ? <span className="course-player-done"><Check size={14}/> Terminée</span> : null}
            {curriculum.product.has_full_video && <button
              type="button"
              className="course-player-resource"
              onClick={() => void loadFullVideo()}
              disabled={fullVideoBusy}
            >{fullVideoBusy ? 'Chargement…' : 'Vidéo complète'}</button>}
          </div>
        </div>

        <div className="course-player-progress">
          <div>
            <b>{completedCount}/{totalCount} leçons terminées</b>
            <span>{percent} %</span>
          </div>
          <span
            className="progress-track"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            aria-label="Progression de la formation"
          ><span style={{ width: `${percent}%` }}/></span>
        </div>

        <div className="course-player-actions">
          <button
            type="button"
            className="button button-outline"
            onClick={() => previousLesson && selectLesson(previousLesson)}
            disabled={!previousLesson}
          ><ArrowLeft size={15}/> Précédente</button>
          <button
            type="button"
            className={`button ${activeLesson.completed ? 'button-outline' : 'button-primary'}`}
            onClick={() => void markCompleted(!activeLesson.completed)}
            disabled={completedBusy}
          >{activeLesson.completed
            ? <><RotateCcw size={15}/> Marquer à revoir</>
            : <><Check size={15}/> Marquer comme terminée</>}</button>
          <button
            type="button"
            className="button button-outline"
            onClick={() => nextLesson && selectLesson(nextLesson)}
            disabled={!nextLesson}
          >Suivante <ArrowRight size={15}/></button>
        </div>

        {notice && <p className={`course-player-notice ${noticeKind}`} role="status">{notice}</p>}
        {fullVideoError && <p className="course-player-notice error" role="alert">{fullVideoError}</p>}

        {fullVideo && <section className="course-player-extra" aria-labelledby="course-full-video-title">
          <header>
            <div>
              <span className="eyebrow">RESSOURCE</span>
              <h2 id="course-full-video-title">Vidéo complète de la formation</h2>
            </div>
            <button type="button" className="course-player-close" onClick={() => setFullVideo(null)} aria-label="Fermer la vidéo complète">
              <X size={16}/>
            </button>
          </header>
          {fullVideo.playerUrl
            ? <a href={fullVideo.playerUrl} target="_blank" rel="noreferrer" className="button button-outline">
              Ouvrir la vidéo complète <ExternalLink size={15}/>
            </a>
            : <video className="course-player-video" controls playsInline preload="metadata" src={fullVideo.videoUrl} controlsList="nodownload"/>}
        </section>}
      </div>

      <aside className="course-player-sidebar" aria-label="Programme de la formation">
        <div className="course-player-sidebar-head">
          <h2>Programme</h2>
          <span>{lessons.length} {lessons.length === 1 ? 'leçon' : 'leçons'}</span>
        </div>
        {curriculum.sections.map(section => <section className="course-module" key={section.id}>
          <h3>{section.title}</h3>
          <div className="course-module-lessons">
            {section.lessons.map(lesson => {
              const active = lesson.id === activeLesson.id;
              return <button
                type="button"
                key={lesson.id}
                className={`course-lesson ${active ? 'active' : ''} ${lesson.completed ? 'completed' : ''}`}
                onClick={() => selectLesson(lesson)}
                aria-current={active ? 'true' : undefined}
              >
                <span className="course-lesson-index">
                  {lesson.completed ? <Check size={14}/> : String(lessonNumbers.get(lesson.id) ?? 1).padStart(2, '0')}
                </span>
                <span className="course-lesson-copy">
                  <b>{lesson.title}</b>
                  <small>{[
                    formatLessonDuration(lesson.duration_seconds),
                    lesson.is_preview ? 'Aperçu gratuit' : '',
                    active ? 'En cours' : '',
                  ].filter(Boolean).join(' · ')}</small>
                </span>
                {active && <Play size={14}/>}
              </button>;
            })}
          </div>
        </section>)}
      </aside>
    </div>
  </div>;
}
