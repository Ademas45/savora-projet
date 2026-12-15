import type { SupabaseClient } from '@supabase/supabase-js';

export type UploadProgressCallback = (percent: number) => void;

export type UploadRequestOptions = {
  url: string;
  headers: Record<string, string>;
  file: File;
  onProgress?: UploadProgressCallback;
  /** Point d'injection pour les tests ; XMLHttpRequest par défaut. */
  xhrFactory?: () => XMLHttpRequest;
};

export type StorageUploadOptions = {
  client: SupabaseClient;
  bucket: string;
  path: string;
  file: File;
  onProgress?: UploadProgressCallback;
};

export class UploadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UploadError';
  }
}

export const uploadProgressPercent = (loaded: number, total: number): number => {
  if (!Number.isFinite(loaded) || !Number.isFinite(total) || total <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((loaded / total) * 100)));
};

export const storageUploadUrl = (baseUrl: string, bucket: string, path: string): string => {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const cleanPath = path
    .replace(/^\/+|\/$/g, '')
    .replace(/\/+/g, '/')
    .split('/')
    .map(encodeURIComponent)
    .join('/');
  return `${cleanBase}/storage/v1/object/${encodeURIComponent(bucket)}/${cleanPath}`;
};

export const uploadErrorMessage = (status: number, responseText: string): string => {
  let detail = '';
  try {
    const parsed = JSON.parse(responseText) as { message?: unknown; error?: unknown };
    if (typeof parsed.message === 'string') detail = parsed.message;
    else if (typeof parsed.error === 'string') detail = parsed.error;
  } catch {
    // Réponse non JSON : on retombe sur le statut HTTP.
  }
  if (status === 401) return 'Session expirée. Reconnectez-vous puis réessayez.';
  if (status === 413) return 'Fichier trop volumineux pour le stockage.';
  if (detail) return `Téléversement refusé : ${detail}`;
  if (status) return `Téléversement refusé (erreur ${status}).`;
  return 'Téléversement impossible. Vérifiez votre connexion puis réessayez.';
};

/**
 * Envoie le fichier en XHR pour exposer la progression réelle.
 * Même requête que `storage.from(bucket).upload(path, file, { upsert: false })` :
 * POST multipart avec `cacheControl`, authentifiée par le jeton de session.
 */
export function uploadRequest({
  url,
  headers,
  file,
  onProgress,
  xhrFactory,
}: UploadRequestOptions): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = (xhrFactory ?? (() => new XMLHttpRequest()))();
    xhr.open('POST', url);
    for (const [name, value] of Object.entries(headers)) {
      xhr.setRequestHeader(name, value);
    }
    xhr.upload.onprogress = event => {
      if (event.lengthComputable && event.total > 0) {
        onProgress?.(uploadProgressPercent(event.loaded, event.total));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        resolve();
        return;
      }
      reject(new UploadError(uploadErrorMessage(xhr.status, xhr.responseText)));
    };
    xhr.onerror = () => {
      reject(new UploadError('Téléversement interrompu. Vérifiez votre connexion puis réessayez.'));
    };
    xhr.onabort = () => {
      reject(new UploadError('Téléversement annulé.'));
    };
    xhr.ontimeout = () => {
      reject(new UploadError('Délai de téléversement dépassé. Réessayez.'));
    };

    const body = new FormData();
    body.append('cacheControl', '3600');
    body.append('', file);
    xhr.send(body);
  });
}

export async function uploadWithProgress({
  client,
  bucket,
  path,
  file,
  onProgress,
}: StorageUploadOptions): Promise<void> {
  const baseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  if (!baseUrl || !anonKey) {
    throw new UploadError('Configuration Supabase absente.');
  }
  const { data, error } = await client.auth.getSession();
  const token = data.session?.access_token;
  if (error || !token) {
    throw new UploadError('Session expirée. Reconnectez-vous puis réessayez.');
  }
  await uploadRequest({
    url: storageUploadUrl(baseUrl, bucket, path),
    headers: {
      Authorization: `Bearer ${token}`,
      apikey: anonKey,
      'x-upsert': 'false',
    },
    file,
    onProgress,
  });
}
