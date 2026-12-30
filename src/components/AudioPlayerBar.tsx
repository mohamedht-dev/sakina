import React from 'react';
import {
  ChevronUp,
  Download,
  Loader2,
  Moon,
  Pause,
  Play,
  Radio,
  Repeat,
  Repeat1,
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react';
import { useAudio } from '../context/AudioContext';

function formatClock(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '00:00';
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const AudioPlayerBar: React.FC = () => {
  const {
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
  } = useAudio();

  if (!track) return null;

  const progressPct =
    track.type === 'surah' && duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <>
      {/* Docked Mini Player */}
      <div className="mini-player" role="region" aria-label="مشغل القرآن">
        {track.type === 'surah' && (
          <div className="mini-progress-track">
            <div className="mini-progress-fill" style={{ width: `${progressPct}%` }} />
          </div>
        )}
        <div className="mini-player-inner">
          <button
            type="button"
            onClick={() => setIsExpanded(true)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 11,
              flex: 1,
              minWidth: 0,
              textAlign: 'right',
            }}
          >
            <img
              src="./icon-512.jpg"
              alt="سكينة"
              style={{ width: 42, height: 42, borderRadius: 10, flexShrink: 0, objectFit: 'cover' }}
            />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div
                style={{
                  fontWeight: 700,
                  fontSize: '0.92rem',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                {track.type === 'radio' && <Radio size={14} color="var(--gold)" />}
                <span>{track.title}</span>
              </div>
              <div
                style={{
                  fontSize: '0.78rem',
                  color: error ? '#C94A38' : 'var(--ink-muted)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {error || track.subtitle}
              </div>
            </div>
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            <button
              type="button"
              className="btn-primary"
              style={{ width: 40, height: 40, padding: 0, borderRadius: '50%' }}
              onClick={togglePlay}
              aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
            >
              {isBuffering ? (
                <Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} />
              ) : isPlaying ? (
                <Pause size={18} />
              ) : (
                <Play size={18} style={{ marginRight: -2 }} />
              )}
            </button>
            <button
              type="button"
              className="icon-btn"
              style={{ width: 34, height: 34 }}
              onClick={() => setIsExpanded(true)}
              aria-label="توسيع المشغل"
            >
              <ChevronUp size={16} />
            </button>
            <button
              type="button"
              className="icon-btn"
              style={{ width: 34, height: 34 }}
              onClick={closePlayer}
              aria-label="إغلاق المشغل"
            >
              <X size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* Expanded Full Sheet Player */}
      {isExpanded && (
        <div className="sheet-backdrop" onClick={() => setIsExpanded(false)}>
          <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
              <span className="live-tag">
                {track.type === 'radio'
                  ? 'بث مباشر'
                  : isPlayingOffline
                  ? 'محفوظ بدون إنترنت ✓'
                  : 'تلاوة صوتية • MP3Quran'}
              </span>
              <button
                type="button"
                className="icon-btn"
                style={{ width: 36, height: 36 }}
                onClick={() => setIsExpanded(false)}
                aria-label="إغلاق"
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ textAlign: 'center', marginBottom: 22 }}>
              <img
                src="./icon-512.jpg"
                alt="سكينة"
                style={{
                  width: 112,
                  height: 112,
                  borderRadius: 24,
                  margin: '0 auto 14px',
                  display: 'block',
                  boxShadow: 'var(--shadow-hero)',
                }}
              />
              <h2 style={{ margin: '0 0 4px', fontSize: '1.35rem', fontWeight: 700 }}>{track.title}</h2>
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>{track.subtitle}</p>
              {error && (
                <p style={{ margin: '8px 0 0', fontSize: '0.82rem', color: '#C94A38' }}>{error}</p>
              )}
            </div>

            {track.type === 'surah' && (
              <div style={{ marginBottom: 20 }}>
                <input
                  type="range"
                  className="sakina-range"
                  min={0}
                  max={duration || 100}
                  value={currentTime}
                  onChange={(e) => seekTo(Number(e.target.value))}
                />
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '0.78rem',
                    color: 'var(--ink-muted)',
                    fontVariantNumeric: 'tabular-nums',
                    direction: 'ltr',
                    marginTop: 4,
                  }}
                >
                  <span>{formatClock(currentTime)}</span>
                  <span>{formatClock(duration)}</span>
                </div>
              </div>
            )}

            {/* Main Transport Controls */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 14,
                marginBottom: 22,
              }}
            >
              {track.type === 'surah' && (
                <>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={playNextSurah}
                    title="السورة التالية"
                    aria-label="السورة التالية"
                  >
                    <SkipForward size={18} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => skipBy(-15)}
                    title="ترجيع 15 ثانية"
                    aria-label="ترجيع 15 ثانية"
                  >
                    <RotateCcw size={17} />
                  </button>
                </>
              )}

              <button
                type="button"
                className="btn-primary"
                style={{ width: 62, height: 62, borderRadius: '50%', padding: 0 }}
                onClick={togglePlay}
                aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
              >
                {isBuffering ? (
                  <Loader2 size={26} style={{ animation: 'spin 1s linear infinite' }} />
                ) : isPlaying ? (
                  <Pause size={26} />
                ) : (
                  <Play size={26} style={{ marginRight: -3 }} />
                )}
              </button>

              {track.type === 'surah' && (
                <>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => skipBy(15)}
                    title="تقديم 15 ثانية"
                    aria-label="تقديم 15 ثانية"
                  >
                    <RotateCw size={17} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={playPrevSurah}
                    title="السورة السابقة"
                    aria-label="السورة السابقة"
                  >
                    <SkipBack size={18} />
                  </button>
                </>
              )}
            </div>

            {/* Utility Controls: Repeat, Speed, Sleep Timer, Download */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                paddingTop: 16,
                borderTop: '1px solid var(--border-subtle)',
              }}
            >
              {track.type === 'surah' && (
                <>
                  <button type="button" className="btn-ghost" onClick={cycleRepeatMode}>
                    {repeatMode === 'surah' ? <Repeat1 size={16} color="var(--emerald)" /> : <Repeat size={16} />}
                    <span>
                      {repeatMode === 'surah'
                        ? 'تكرار السورة'
                        : repeatMode === 'next'
                        ? 'تشغيل متتابع'
                        : 'بدون تكرار'}
                    </span>
                  </button>

                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => {
                      const speeds = [0.75, 1, 1.25, 1.5];
                      const next = speeds[(speeds.indexOf(playbackRate) + 1) % speeds.length];
                      setPlaybackRate(next);
                    }}
                  >
                    <span>السرعة {playbackRate}x</span>
                  </button>
                </>
              )}

              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  const options = [null, 10, 15, 30, 60];
                  const curIdx = sleepMinutesLeft
                    ? options.findIndex((o) => o !== null && o >= sleepMinutesLeft)
                    : 0;
                  const next = options[(curIdx + 1) % options.length];
                  setSleepTimer(next);
                }}
              >
                <Moon size={16} color={sleepMinutesLeft ? 'var(--emerald)' : undefined} />
                <span>{sleepMinutesLeft ? `نوم: ${sleepMinutesLeft} د` : 'مؤقت النوم'}</span>
              </button>

              {track.type === 'surah' && (
                <a
                  href={track.url}
                  download={`${track.title}.mp3`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-soft"
                >
                  <Download size={15} />
                  <span>تحميل MP3</span>
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </>
  );
};
