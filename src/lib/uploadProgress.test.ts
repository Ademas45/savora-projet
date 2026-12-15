import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  UploadError,
  storageUploadUrl,
  uploadErrorMessage,
  uploadProgressPercent,
  uploadRequest,
  uploadWithProgress,
} from './uploadProgress';

class FakeUploadTarget {
  onprogress: ((event: ProgressEvent) => void) | null = null;
}

class FakeXMLHttpRequest {
  static last: FakeXMLHttpRequest | null = null;
  method = '';
  url = '';
  headers: Record<string, string> = {};
  upload = new FakeUploadTarget();
  status = 0;
  responseText = '';
  body: unknown = null;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onabort: (() => void) | null = null;
  ontimeout: (() => void) | null = null;

  constructor() {
    FakeXMLHttpRequest.last = this;
  }

  open(method: string, url: string) {
    this.method = method;
    this.url = url;
  }

  setRequestHeader(name: string, value: string) {
    this.headers[name] = value;
  }

  send(body: unknown) {
    this.body = body;
  }

  emitProgress(loaded: number, total: number, lengthComputable = true) {
    this.upload.onprogress?.({
      lengthComputable,
      loaded,
      total,
    } as ProgressEvent);
  }

  respond(status: number, responseText = '') {
    this.status = status;
    this.responseText = responseText;
    this.onload?.();
  }
}

const videoFile = () =>
  new File(['contenu-video'], 'lecon 1.mp4', { type: 'video/mp4' });

const sessionClient = (accessToken: string | null) =>
  ({
    auth: {
      getSession: vi.fn().mockResolvedValue({
        data: { session: accessToken ? { access_token: accessToken } : null },
        error: null,
      }),
    },
  }) as unknown as SupabaseClient;

beforeEach(() => {
  FakeXMLHttpRequest.last = null;
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('uploadProgressPercent', () => {
  it('arrondit le pourcentage de progression', () => {
    expect(uploadProgressPercent(0, 100)).toBe(0);
    expect(uploadProgressPercent(1, 3)).toBe(33);
    expect(uploadProgressPercent(50, 100)).toBe(50);
    expect(uploadProgressPercent(100, 100)).toBe(100);
  });

  it('borne la progression entre 0 et 100', () => {
    expect(uploadProgressPercent(120, 100)).toBe(100);
    expect(uploadProgressPercent(-10, 100)).toBe(0);
  });

  it('retourne 0 quand le total est invalide', () => {
    expect(uploadProgressPercent(50, 0)).toBe(0);
    expect(uploadProgressPercent(Number.NaN, 100)).toBe(0);
    expect(uploadProgressPercent(50, Number.POSITIVE_INFINITY)).toBe(0);
  });
});

describe('storageUploadUrl', () => {
  it('construit l’URL Storage et encode chaque segment du chemin', () => {
    expect(storageUploadUrl(
      'https://exemple.supabase.co/',
      'course-videos-private',
      '/lessons/l1/vidéo finale.mp4',
    )).toBe(
      'https://exemple.supabase.co/storage/v1/object/course-videos-private/lessons/l1/vid%C3%A9o%20finale.mp4',
    );
  });

  it('normalise les séparateurs multiples', () => {
    expect(storageUploadUrl(
      'https://exemple.supabase.co',
      'course-videos-private',
      '//lessons//l1//video.mp4',
    )).toBe(
      'https://exemple.supabase.co/storage/v1/object/course-videos-private/lessons/l1/video.mp4',
    );
  });
});

describe('uploadErrorMessage', () => {
  it('signale une session expirée sur 401', () => {
    expect(uploadErrorMessage(401, '')).toBe('Session expirée. Reconnectez-vous puis réessayez.');
  });

  it('signale un fichier trop volumineux sur 413', () => {
    expect(uploadErrorMessage(413, '')).toBe('Fichier trop volumineux pour le stockage.');
  });

  it('reprend le message JSON renvoyé par Storage', () => {
    expect(uploadErrorMessage(403, JSON.stringify({
      statusCode: '403',
      error: 'Unauthorized',
      message: 'new row violates row-level security policy',
    }))).toBe('Téléversement refusé : new row violates row-level security policy');
    expect(uploadErrorMessage(400, JSON.stringify({ error: 'Invalid request' })))
      .toBe('Téléversement refusé : Invalid request');
  });

  it('fallback sur le statut puis sur un message générique', () => {
    expect(uploadErrorMessage(500, 'serveur indisponible'))
      .toBe('Téléversement refusé (erreur 500).');
    expect(uploadErrorMessage(0, ''))
      .toBe('Téléversement impossible. Vérifiez votre connexion puis réessayez.');
  });
});

describe('uploadRequest', () => {
  it('envoie un POST multipart authentifié et expose la progression réelle', async () => {
    const xhr = new FakeXMLHttpRequest();
    const percents: number[] = [];
    const promise = uploadRequest({
      url: 'https://exemple.supabase.co/storage/v1/object/course-videos-private/lecon.mp4',
      headers: { Authorization: 'Bearer jeton', 'x-upsert': 'false' },
      file: videoFile(),
      onProgress: percent => percents.push(percent),
      xhrFactory: () => xhr as unknown as XMLHttpRequest,
    });

    expect(xhr.method).toBe('POST');
    expect(xhr.url).toBe('https://exemple.supabase.co/storage/v1/object/course-videos-private/lecon.mp4');
    expect(xhr.headers).toEqual({ Authorization: 'Bearer jeton', 'x-upsert': 'false' });
    expect(xhr.body).toBeInstanceOf(FormData);
    const body = xhr.body as FormData;
    expect(body.get('cacheControl')).toBe('3600');
    const sentFile = body.get('');
    expect(sentFile).toBeInstanceOf(File);
    expect((sentFile as File).name).toBe('lecon 1.mp4');

    xhr.emitProgress(25, 100);
    xhr.emitProgress(50, 100);
    xhr.emitProgress(10, 100, false);
    xhr.respond(200, '{}');
    await expect(promise).resolves.toBeUndefined();
    expect(percents).toEqual([25, 50, 100]);
  });

  it('rejette avec un message lisible quand Storage refuse le fichier', async () => {
    const xhr = new FakeXMLHttpRequest();
    const promise = uploadRequest({
      url: 'https://exemple.supabase.co/storage/v1/object/course-videos-private/lecon.mp4',
      headers: {},
      file: videoFile(),
      xhrFactory: () => xhr as unknown as XMLHttpRequest,
    });
    xhr.respond(403, JSON.stringify({ message: 'policy violation' }));
    const error = await promise.catch(reason => reason);
    expect(error).toBeInstanceOf(UploadError);
    expect((error as Error).message).toBe('Téléversement refusé : policy violation');
  });

  it('rejette proprement sur coupure réseau, annulation et délai dépassé', async () => {
    const network = new FakeXMLHttpRequest();
    const networkPromise = uploadRequest({
      url: 'https://exemple.supabase.co/storage/v1/object/course-videos-private/lecon.mp4',
      headers: {},
      file: videoFile(),
      xhrFactory: () => network as unknown as XMLHttpRequest,
    });
    network.onerror?.();
    await expect(networkPromise).rejects.toThrow('Téléversement interrompu.');

    const aborted = new FakeXMLHttpRequest();
    const abortedPromise = uploadRequest({
      url: 'https://exemple.supabase.co/storage/v1/object/course-videos-private/lecon.mp4',
      headers: {},
      file: videoFile(),
      xhrFactory: () => aborted as unknown as XMLHttpRequest,
    });
    aborted.onabort?.();
    await expect(abortedPromise).rejects.toThrow('Téléversement annulé.');

    const timedOut = new FakeXMLHttpRequest();
    const timedOutPromise = uploadRequest({
      url: 'https://exemple.supabase.co/storage/v1/object/course-videos-private/lecon.mp4',
      headers: {},
      file: videoFile(),
      xhrFactory: () => timedOut as unknown as XMLHttpRequest,
    });
    timedOut.ontimeout?.();
    await expect(timedOutPromise).rejects.toThrow('Délai de téléversement dépassé.');
  });
});

describe('uploadWithProgress', () => {
  it('utilise la session courante et l’apikey publique de l’application', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://exemple.supabase.co/');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'cle-anon-publique');
    vi.stubGlobal('XMLHttpRequest', FakeXMLHttpRequest);
    const percents: number[] = [];

    const promise = uploadWithProgress({
      client: sessionClient('jeton-acces'),
      bucket: 'course-videos-private',
      path: 'lessons/l1/video.mp4',
      file: videoFile(),
      onProgress: percent => percents.push(percent),
    });

    await vi.waitFor(() => expect(FakeXMLHttpRequest.last).not.toBeNull());
    const xhr = FakeXMLHttpRequest.last!;
    expect(xhr.method).toBe('POST');
    expect(xhr.url).toBe(
      'https://exemple.supabase.co/storage/v1/object/course-videos-private/lessons/l1/video.mp4',
    );
    expect(xhr.headers).toEqual({
      Authorization: 'Bearer jeton-acces',
      apikey: 'cle-anon-publique',
      'x-upsert': 'false',
    });
    xhr.emitProgress(40, 100);
    xhr.respond(200);
    await expect(promise).resolves.toBeUndefined();
    expect(percents).toEqual([40, 100]);
  });

  it('refuse l’envoi sans session active', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://exemple.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'cle-anon-publique');
    await expect(uploadWithProgress({
      client: sessionClient(null),
      bucket: 'course-videos-private',
      path: 'lessons/l1/video.mp4',
      file: videoFile(),
    })).rejects.toThrow('Session expirée. Reconnectez-vous puis réessayez.');
  });

  it('refuse l’envoi si la configuration Supabase est absente', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', '');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');
    await expect(uploadWithProgress({
      client: sessionClient('jeton-acces'),
      bucket: 'course-videos-private',
      path: 'lessons/l1/video.mp4',
      file: videoFile(),
    })).rejects.toThrow('Configuration Supabase absente.');
  });
});
