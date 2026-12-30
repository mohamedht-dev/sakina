import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { buildSurahAudioUrl, getSurahById } from '../services/api';
import {
  getOfflinePlaybackUrl,
  listOfflineTracks,
  removeOfflineTrack,
  saveTrackOffline,
  type OfflineAudioMeta,
} from '../services/offlineAudio';
import type { ActiveTrack, Moshaf, RadioStation, Reciter, RepeatMode } from '../types';

interface AudioContextValue {
  track: ActiveTrack | null;
  isPlaying: boolean;
  isBuffering: boolean;
  isPlayingOffline: boolean;
  error: string | null;
  currentTime: number;
  duration: number;
  playbackRate: number;
  repeatMode: RepeatMode;
  sleepMinutesLeft: number | null;
  isExpanded: boolean;
  favoriteReciterIds: number[];
  favoriteRadioIds: number[];
  offlineTracks: OfflineAudioMeta[];
  downloadingUrls: string[];
  playSurah: (reciter: Reciter, moshaf: Moshaf, surahId: number) => void;
  playOfflineTrack: (meta: OfflineAudioMeta) => void;
  playRadio: (radio: RadioStation) => void;
  togglePlay: () => void;
  seekTo: (time: number) => void;
  skipBy: (deltaSeconds: number) => void;
  playNextSurah: () => void;
  playPrevSurah: () => void;
  setPlaybackRate: (rate: number) => void;
  cycleRepeatMode: () => void;
  setSleepTimer: (minutes: number | null) => void;
  setIsExpanded: (val: boolean) => void;
  closePlayer: () => void;
  toggleFavoriteReciter: (id: number) => void;
  toggleFavoriteRadio: (id: number) => void;
  downloadSurahOffline: (reciter: Reciter, moshaf: Moshaf, surahId: number) => Promise<void>;
  deleteOfflineSurah: (url: string) => Promise<void>;
}

const AudioContext = createContext<AudioContextValue | null>(null);

const LAST_TRACK_KEY = 'sakina_last_track_v1';
const FAV_RECITERS_KEY = 'sakina_fav_reciters_v1';
const FAV_RADIOS_KEY = 'sakina_fav_radios_v1';

export const AudioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const activeObjectUrlRef = useRef<string | null>(null);

  const [track, setTrack] = useState<ActiveTrack | null>(() => {
    try {
      const saved = localStorage.getItem(LAST_TRACK_KEY);
      return saved ? (JSON.parse(saved) as ActiveTrack) : null;
    } catch {
      return null;
    }
  });
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [isPlayingOffline, setIsPlayingOffline] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRateState] = useState(1);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('next');
  const [sleepSecondsLeft, setSleepSecondsLeft] = useState<number | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);

  const [offlineTracks, setOfflineTracks] = useState<OfflineAudioMeta[]>(() => listOfflineTracks());
  const [downloadingUrls, setDownloadingUrls] = useState<string[]>([]);

  const [favoriteReciterIds, setFavoriteReciterIds] = useState<number[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(FAV_RECITERS_KEY) || '[]');
    } catch {
      return [];
    }
  });

  const [favoriteRadioIds, setFavoriteRadioIds] = useState<number[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(FAV_RADIOS_KEY) || '[]');
    } catch {
      return [];
    }
  });

  const trackRef = useRef(track);
  trackRef.current = track;
  const repeatModeRef = useRef(repeatMode);
  repeatModeRef.current = repeatMode;

  const revokeObjectUrl = () => {
    if (activeObjectUrlRef.current) {
      URL.revokeObjectURL(activeObjectUrlRef.current);
      activeObjectUrlRef.current = null;
    }
  };

  const startTrack = useCallback(
    async (nextTrack: ActiveTrack, autoplay = true) => {
      const audio = audioRef.current;
      if (!audio) return;
      setError(null);
      setTrack(nextTrack);
      try {
        localStorage.setItem(LAST_TRACK_KEY, JSON.stringify(nextTrack));
      } catch {
        // ignore
      }
      setCurrentTime(0);
      setDuration(0);

      revokeObjectUrl();
      let resolvedSrc = nextTrack.url;
      let offlineHit = false;

      if (nextTrack.type === 'surah') {
        const cachedBlobUrl = await getOfflinePlaybackUrl(nextTrack.url);
        if (cachedBlobUrl) {
          activeObjectUrlRef.current = cachedBlobUrl;
          resolvedSrc = cachedBlobUrl;
          offlineHit = true;
        }
      }

      setIsPlayingOffline(offlineHit);
      audio.src = resolvedSrc;
      audio.playbackRate = nextTrack.type === 'radio' ? 1 : playbackRate;

      if ('mediaSession' in navigator) {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: nextTrack.title,
          artist: nextTrack.subtitle,
          album: 'تطبيق سكينة',
          artwork: [{ src: './icon-512.jpg', sizes: '512x512', type: 'image/jpeg' }],
        });
      }

      if (autoplay) {
        setIsBuffering(!offlineHit);
        audio
          .play()
          .then(() => {
            setIsPlaying(true);
            setIsBuffering(false);
          })
          .catch(() => {
            setIsPlaying(false);
            setIsBuffering(false);
            setError('اضغط تشغيل لبدء الصوت');
          });
      }
    },
    [playbackRate]
  );

  const playSurah = useCallback(
    (reciter: Reciter, moshaf: Moshaf, surahId: number) => {
      const surah = getSurahById(surahId);
      const available = moshaf.surah_list
        .split(',')
        .map((n) => parseInt(n.trim(), 10))
        .filter((n) => !Number.isNaN(n));

      void startTrack({
        type: 'surah',
        title: surah ? `سورة ${surah.name}` : `سورة ${surahId}`,
        subtitle: `${reciter.name} • ${moshaf.name}`,
        url: buildSurahAudioUrl(moshaf.server, surahId),
        surahId,
        reciterId: reciter.id,
        reciterName: reciter.name,
        moshafId: moshaf.id,
        moshafName: moshaf.name,
        server: moshaf.server,
        availableSurahs: available,
      });
    },
    [startTrack]
  );

  const playOfflineTrack = useCallback(
    (meta: OfflineAudioMeta) => {
      void startTrack({
        type: 'surah',
        title: `سورة ${meta.surahName}`,
        subtitle: `${meta.reciterName} • محفوظ بدون إنترنت`,
        url: meta.url,
        surahId: meta.surahId,
        reciterId: meta.reciterId,
        reciterName: meta.reciterName,
        moshafId: meta.moshafId,
        moshafName: meta.moshafName,
        server: meta.server,
        availableSurahs: [meta.surahId],
      });
    },
    [startTrack]
  );

  const playRadio = useCallback(
    (radio: RadioStation) => {
      void startTrack({
        type: 'radio',
        title: radio.name,
        subtitle: 'بث إذاعي مباشر • MP3Quran',
        url: radio.url,
        radioId: radio.id,
      });
    },
    [startTrack]
  );

  const jumpRelativeSurah = useCallback(
    (step: number) => {
      const cur = trackRef.current;
      if (!cur || cur.type !== 'surah' || !cur.surahId || !cur.server || !cur.availableSurahs?.length) {
        return;
      }
      const idx = cur.availableSurahs.indexOf(cur.surahId);
      const nextIdx = idx + step;
      if (nextIdx < 0 || nextIdx >= cur.availableSurahs.length) return;
      const nextSurahId = cur.availableSurahs[nextIdx];
      const surah = getSurahById(nextSurahId);
      void startTrack({
        ...cur,
        surahId: nextSurahId,
        title: surah ? `سورة ${surah.name}` : `سورة ${nextSurahId}`,
        url: buildSurahAudioUrl(cur.server, nextSurahId),
      });
    },
    [startTrack]
  );

  const playNextSurah = useCallback(() => jumpRelativeSurah(1), [jumpRelativeSurah]);
  const playPrevSurah = useCallback(() => jumpRelativeSurah(-1), [jumpRelativeSurah]);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !trackRef.current) return;
    if (!audio.src) {
      void startTrack(trackRef.current, true);
      return;
    }
    if (audio.paused) {
      setError(null);
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setError('تعذّر تشغيل الصوت حالياً'));
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  }, [startTrack]);

  const seekTo = useCallback((time: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(time)) return;
    audio.currentTime = Math.max(0, Math.min(time, audio.duration || time));
    setCurrentTime(audio.currentTime);
  }, []);

  const skipBy = useCallback((deltaSeconds: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const target = Math.max(0, Math.min((audio.currentTime || 0) + deltaSeconds, audio.duration || 0));
    audio.currentTime = target;
    setCurrentTime(target);
  }, []);

  const setPlaybackRate = useCallback((rate: number) => {
    setPlaybackRateState(rate);
    if (audioRef.current && trackRef.current?.type !== 'radio') {
      audioRef.current.playbackRate = rate;
    }
  }, []);

  const cycleRepeatMode = useCallback(() => {
    setRepeatMode((prev) => (prev === 'next' ? 'surah' : prev === 'surah' ? 'none' : 'next'));
  }, []);

  const setSleepTimer = useCallback((minutes: number | null) => {
    setSleepSecondsLeft(minutes ? minutes * 60 : null);
  }, []);

  const closePlayer = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }
    revokeObjectUrl();
    setIsPlaying(false);
    setIsBuffering(false);
    setIsPlayingOffline(false);
    setIsExpanded(false);
    setTrack(null);
  }, []);

  const toggleFavoriteReciter = useCallback((id: number) => {
    setFavoriteReciterIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem(FAV_RECITERS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const toggleFavoriteRadio = useCallback((id: number) => {
    setFavoriteRadioIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem(FAV_RADIOS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const downloadSurahOffline = useCallback(async (reciter: Reciter, moshaf: Moshaf, surahId: number) => {
    const surah = getSurahById(surahId);
    const url = buildSurahAudioUrl(moshaf.server, surahId);
    setDownloadingUrls((prev) => (prev.includes(url) ? prev : [...prev, url]));
    try {
      await saveTrackOffline({
        url,
        surahId,
        surahName: surah?.name || String(surahId),
        reciterId: reciter.id,
        reciterName: reciter.name,
        moshafId: moshaf.id,
        moshafName: moshaf.name,
        server: moshaf.server,
      });
      setOfflineTracks(listOfflineTracks());
    } finally {
      setDownloadingUrls((prev) => prev.filter((u) => u !== url));
    }
  }, []);

  const deleteOfflineSurah = useCallback(async (url: string) => {
    await removeOfflineTrack(url);
    setOfflineTracks(listOfflineTracks());
  }, []);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'metadata';
    audioRef.current = audio;

    const onTimeUpdate = () => setCurrentTime(audio.currentTime || 0);
    const onLoadedMeta = () => {
      setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
      setIsBuffering(false);
    };
    const onWaiting = () => setIsBuffering(true);
    const onPlaying = () => {
      setIsBuffering(false);
      setIsPlaying(true);
      setError(null);
    };
    const onPause = () => setIsPlaying(false);
    const onError = () => {
      setIsBuffering(false);
      setIsPlaying(false);
      setError('تعذّر تحميل الصوت، جرّب مجدداً أو اختر قارئاً آخر');
    };
    const onEnded = () => {
      if (repeatModeRef.current === 'surah') {
        audio.currentTime = 0;
        audio.play().catch(() => {});
      } else if (repeatModeRef.current === 'next') {
        jumpRelativeSurah(1);
      } else {
        setIsPlaying(false);
      }
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onLoadedMeta);
    audio.addEventListener('waiting', onWaiting);
    audio.addEventListener('playing', onPlaying);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('error', onError);
    audio.addEventListener('ended', onEnded);

    return () => {
      audio.pause();
      revokeObjectUrl();
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMeta);
      audio.removeEventListener('waiting', onWaiting);
      audio.removeEventListener('playing', onPlaying);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('error', onError);
      audio.removeEventListener('ended', onEnded);
    };
  }, [jumpRelativeSurah]);

  useEffect(() => {
    if (sleepSecondsLeft === null) return;
    const timer = window.setInterval(() => {
      setSleepSecondsLeft((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          audioRef.current?.pause();
          setIsPlaying(false);
          return null;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [sleepSecondsLeft !== null]);

  const sleepMinutesLeft = sleepSecondsLeft !== null ? Math.ceil(sleepSecondsLeft / 60) : null;

  return (
    <AudioContext.Provider
      value={{
        track,
        isPlaying,
        isBuffering,
        isPlayingOffline,
        error,
        currentTime,
        duration,
        playbackRate,
        repeatMode,
        sleepMinutesLeft,
        isExpanded,
        favoriteReciterIds,
        favoriteRadioIds,
        offlineTracks,
        downloadingUrls,
        playSurah,
        playOfflineTrack,
        playRadio,
        togglePlay,
        seekTo,
        skipBy,
        playNextSurah,
        playPrevSurah,
        setPlaybackRate,
        cycleRepeatMode,
        setSleepTimer,
        setIsExpanded,
        closePlayer,
        toggleFavoriteReciter,
        toggleFavoriteRadio,
        downloadSurahOffline,
        deleteOfflineSurah,
      }}
    >
      {children}
    </AudioContext.Provider>
  );
};

export function useAudio(): AudioContextValue {
  const ctx = useContext(AudioContext);
  if (!ctx) throw new Error('useAudio must be used within AudioProvider');
  return ctx;
}
