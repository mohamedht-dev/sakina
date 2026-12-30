export interface OfflineAudioMeta {
  url: string;
  surahId: number;
  surahName: string;
  reciterId: number;
  reciterName: string;
  moshafId: number;
  moshafName: string;
  server: string;
  sizeBytes: number;
  savedAt: string;
}

const OFFLINE_CACHE_NAME = 'sakina-offline-audio-v1';
const OFFLINE_META_KEY = 'sakina_offline_tracks_v1';

export function listOfflineTracks(): OfflineAudioMeta[] {
  try {
    return JSON.parse(localStorage.getItem(OFFLINE_META_KEY) || '[]') as OfflineAudioMeta[];
  } catch {
    return [];
  }
}

function saveOfflineMetaList(list: OfflineAudioMeta[]): void {
  try {
    localStorage.setItem(OFFLINE_META_KEY, JSON.stringify(list));
  } catch {
    // ignore quota errors
  }
}

export function isTrackSavedOffline(url: string): boolean {
  return listOfflineTracks().some((item) => item.url === url);
}

export async function saveTrackOffline(
  meta: Omit<OfflineAudioMeta, 'sizeBytes' | 'savedAt'>
): Promise<OfflineAudioMeta> {
  if (!('caches' in window)) {
    throw new Error('المتصفح لا يدعم التخزين المحلي للصوتيات');
  }

  const response = await fetch(meta.url, { mode: 'cors' });
  if (!response.ok) {
    throw new Error('تعذّر تحميل ملف التلاوة');
  }

  const blob = await response.blob();
  const cache = await caches.open(OFFLINE_CACHE_NAME);
  await cache.put(
    meta.url,
    new Response(blob, {
      status: 200,
      headers: { 'Content-Type': blob.type || 'audio/mpeg' },
    })
  );

  const entry: OfflineAudioMeta = {
    ...meta,
    sizeBytes: blob.size,
    savedAt: new Date().toISOString(),
  };

  const existing = listOfflineTracks().filter((item) => item.url !== meta.url);
  saveOfflineMetaList([entry, ...existing]);
  return entry;
}

export async function removeOfflineTrack(url: string): Promise<void> {
  if ('caches' in window) {
    try {
      const cache = await caches.open(OFFLINE_CACHE_NAME);
      await cache.delete(url);
    } catch {
      // ignore
    }
  }
  const next = listOfflineTracks().filter((item) => item.url !== url);
  saveOfflineMetaList(next);
}

export async function getOfflinePlaybackUrl(url: string): Promise<string | null> {
  if (!('caches' in window)) return null;
  try {
    const cache = await caches.open(OFFLINE_CACHE_NAME);
    const match = await cache.match(url);
    if (!match) return null;
    const blob = await match.blob();
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

export function formatBytesAr(bytes: number): string {
  if (!bytes || bytes <= 0) return '—';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} م.ب`;
  const kb = bytes / 1024;
  return `${Math.round(kb)} ك.ب`;
}
