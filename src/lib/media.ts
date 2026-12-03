import { useEffect, useState } from 'react';

/** Ouvre la base IndexedDB qui conserve les médias ajoutés depuis l'administration locale. */
const openMediaDb = () => new Promise<IDBDatabase>((resolve, reject) => {
  const request = indexedDB.open('savora-media', 1);
  request.onupgradeneeded = () => request.result.createObjectStore('media');
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

export async function storeMedia(file: Blob): Promise<string> {
  const db = await openMediaDb();
  const key = `cover-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('media', 'readwrite');
    tx.objectStore('media').put(file, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  return `idb:${key}`;
}

async function resolveMedia(source: string): Promise<string> {
  if (!source.startsWith('idb:')) return source;
  const db = await openMediaDb();
  const blob = await new Promise<Blob | undefined>((resolve, reject) => {
    const request = db.transaction('media', 'readonly').objectStore('media').get(source.slice(4));
    request.onsuccess = () => resolve(request.result as Blob | undefined);
    request.onerror = () => reject(request.error);
  });
  db.close();
  return blob ? URL.createObjectURL(blob) : '';
}

/** Résout une source `idb:` en URL locale et libère l'URL objet au démontage. */
export function useMediaSource(source: string): string {
  const [resolved, setResolved] = useState(source);
  useEffect(() => {
    let active = true;
    let created = '';
    resolveMedia(source)
      .then(url => {
        if (!active) {
          if (url.startsWith('blob:')) URL.revokeObjectURL(url);
          return;
        }
        created = url.startsWith('blob:') ? url : '';
        setResolved(url);
      })
      .catch(() => setResolved(''));
    return () => {
      active = false;
      if (created) URL.revokeObjectURL(created);
    };
  }, [source]);
  return resolved;
}
