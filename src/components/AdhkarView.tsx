import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BedDouble,
  BookMarked,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Layers,
  List,
  Minus,
  Moon,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Sun,
  SunMedium,
  Volume2,
} from 'lucide-react';
import { getAllAdhkarCollections } from '../data/adhkarLoader';
import { useWakeLock } from '../hooks/useWakeLock';
import { normalizeArabic } from '../services/api';
import type { AdhkarCollection, AdhkarEntry } from '../types';

interface AdhkarViewProps {
  initialCollectionId: string | null;
  onClearInitialCollection: () => void;
  progressMap: Record<string, number>;
  onUpdateProgress: (entryId: string, nextCount: number) => void;
  onResetCollection: (collection: AdhkarCollection) => void;
}

export const AdhkarView: React.FC<AdhkarViewProps> = ({
  initialCollectionId,
  onClearInitialCollection,
  progressMap,
  onUpdateProgress,
  onResetCollection,
}) => {
  const { featured, hisn } = useMemo(() => getAllAdhkarCollections(), []);
  const allCollections = useMemo(() => [...featured, ...hisn], [featured, hisn]);

  const [activeCollectionId, setActiveCollectionId] = useState<string | null>(initialCollectionId);
  const [viewMode, setViewMode] = useState<'focus' | 'list'>('focus');
  const [focusIndex, setFocusIndex] = useState(0);
  const [justFinished, setJustFinished] = useState(false);
  const [keepAwake, setKeepAwake] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [fontSize, setFontSize] = useState(21);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);
  const dhikrAudioRef = useRef<HTMLAudioElement | null>(null);
  const advanceTimerRef = useRef<number | null>(null);

  // Keep screen awake while reading an active Adhkar collection
  const { isSupported: wakeSupported } = useWakeLock(Boolean(activeCollectionId && keepAwake));

  useEffect(() => {
    if (initialCollectionId) {
      setActiveCollectionId(initialCollectionId);
      onClearInitialCollection();
    }
  }, [initialCollectionId, onClearInitialCollection]);

  useEffect(() => {
    return () => {
      dhikrAudioRef.current?.pause();
      if (advanceTimerRef.current) window.clearTimeout(advanceTimerRef.current);
    };
  }, []);

  const activeCollection = useMemo(
    () => allCollections.find((c) => c.id === activeCollectionId) || null,
    [allCollections, activeCollectionId]
  );

  // Start Focus Mode at the first uncompleted dhikr when opening a collection
  useEffect(() => {
    if (!activeCollection) return;
    const firstUnfinished = activeCollection.items.findIndex(
      (item) => (progressMap[item.id] || 0) < item.count
    );
    setFocusIndex(firstUnfinished >= 0 ? firstUnfinished : 0);
    setJustFinished(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCollectionId]);

  const getCollectionStats = (col: AdhkarCollection) => {
    let doneCount = 0;
    for (const item of col.items) {
      const done = progressMap[item.id] || 0;
      if (done >= item.count) doneCount += 1;
    }
    return {
      done: doneCount,
      total: col.items.length,
      pct: col.items.length > 0 ? Math.round((doneCount / col.items.length) * 100) : 0,
    };
  };

  const handleTapDhikr = (item: AdhkarEntry, autoAdvance = false) => {
    const current = progressMap[item.id] || 0;
    if (current >= item.count) return;
    const nextCount = current + 1;
    const completedNow = nextCount >= item.count;

    if ('vibrate' in navigator) {
      try {
        navigator.vibrate(completedNow ? [18, 28, 18] : 10);
      } catch {
        // ignore
      }
    }
    onUpdateProgress(item.id, nextCount);

    if (autoAdvance && completedNow && activeCollection) {
      setJustFinished(true);
      if (advanceTimerRef.current) window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = window.setTimeout(() => {
        setJustFinished(false);
        setFocusIndex((curIdx) => {
          // Find next uncompleted item after curIdx, else wrap around
          const items = activeCollection.items;
          for (let i = curIdx + 1; i < items.length; i++) {
            const c = items[i].id === item.id ? nextCount : progressMap[items[i].id] || 0;
            if (c < items[i].count) return i;
          }
          for (let i = 0; i < curIdx; i++) {
            const c = progressMap[items[i].id] || 0;
            if (c < items[i].count) return i;
          }
          return Math.min(items.length - 1, curIdx + 1);
        });
      }, 380);
    }
  };

  const playItemAudio = (e: React.MouseEvent, item: AdhkarEntry) => {
    e.stopPropagation();
    if (!item.audioUrl) return;
    if (playingAudioId === item.id) {
      dhikrAudioRef.current?.pause();
      setPlayingAudioId(null);
      return;
    }
    dhikrAudioRef.current?.pause();
    const audio = new Audio(item.audioUrl);
    dhikrAudioRef.current = audio;
    setPlayingAudioId(item.id);
    audio.onended = () => setPlayingAudioId(null);
    audio.onerror = () => setPlayingAudioId(null);
    audio.play().catch(() => setPlayingAudioId(null));
  };

  const copyDhikr = (e: React.MouseEvent, item: AdhkarEntry) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(item.text).then(() => {
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 1600);
    });
  };

  const renderIcon = (key?: AdhkarCollection['iconKey']) => {
    switch (key) {
      case 'sun':
        return <Sun size={22} />;
      case 'moon':
        return <Moon size={22} />;
      case 'prayer':
        return <Sparkles size={22} />;
      case 'bed':
        return <BedDouble size={22} />;
      default:
        return <BookMarked size={20} />;
    }
  };

  const filteredHisn = useMemo(() => {
    const q = normalizeArabic(searchQuery);
    return hisn.filter((c) => !q || normalizeArabic(c.title).includes(q));
  }, [hisn, searchQuery]);

  // Inside a Selected Adhkar Collection
  if (activeCollection) {
    const stats = getCollectionStats(activeCollection);
    const currentItem = activeCollection.items[Math.min(focusIndex, activeCollection.items.length - 1)];

    return (
      <div className="view-enter">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            marginBottom: 14,
          }}
        >
          <button
            type="button"
            className="btn-soft"
            onClick={() => {
              dhikrAudioRef.current?.pause();
              setPlayingAudioId(null);
              setActiveCollectionId(null);
            }}
          >
            <ArrowRight size={17} />
            <span>الأذكار</span>
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {wakeSupported && (
              <button
                type="button"
                className={`icon-btn ${keepAwake ? 'active' : ''}`}
                style={{ width: 36, height: 36 }}
                onClick={() => setKeepAwake((v) => !v)}
                title={keepAwake ? 'منع انطفاء الشاشة مفعّل' : 'تفعيل منع انطفاء الشاشة'}
              >
                <SunMedium size={16} />
              </button>
            )}
            <button
              type="button"
              className="icon-btn"
              style={{ width: 36, height: 36 }}
              onClick={() => setFontSize((f) => Math.max(16, f - 2))}
              aria-label="تصغير الخط"
            >
              <Minus size={15} />
            </button>
            <button
              type="button"
              className="icon-btn"
              style={{ width: 36, height: 36 }}
              onClick={() => setFontSize((f) => Math.min(30, f + 2))}
              aria-label="تكبير الخط"
            >
              <Plus size={15} />
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                onResetCollection(activeCollection);
                setFocusIndex(0);
              }}
              title="تصفير العدادات"
            >
              <RotateCcw size={15} />
              <span>إعادة</span>
            </button>
          </div>
        </div>

        {/* Mode Switcher: Focus Mode vs List Mode */}
        <div className="segmented-tabs" style={{ marginBottom: 14 }}>
          <button
            type="button"
            className={`segmented-tab ${viewMode === 'focus' ? 'active' : ''}`}
            style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
            onClick={() => setViewMode('focus')}
          >
            <Layers size={15} />
            <span>وضع التركيز (تلقائي)</span>
          </button>
          <button
            type="button"
            className={`segmented-tab ${viewMode === 'list' ? 'active' : ''}`}
            style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
            onClick={() => setViewMode('list')}
          >
            <List size={15} />
            <span>عرض القائمة</span>
          </button>
        </div>

        {/* Progress Header */}
        <div className="card" style={{ marginBottom: 14, padding: '16px 18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <div>
              <h1 style={{ margin: '0 0 2px', fontSize: '1.2rem', fontWeight: 700 }}>
                {activeCollection.title}
              </h1>
              {activeCollection.subtitle && (
                <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>{activeCollection.subtitle}</div>
              )}
            </div>
            <span className="live-tag">
              {stats.done} / {stats.total}
            </span>
          </div>
          <div className="progress-bar">
            <div className="progress-bar-fill" style={{ width: `${stats.pct}%` }} />
          </div>
        </div>

        {stats.done === stats.total && stats.total > 0 && (
          <div
            className="card"
            style={{
              marginBottom: 14,
              background: 'var(--emerald-soft)',
              borderColor: 'var(--emerald)',
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '15px 18px',
            }}
          >
            <CheckCircle2 size={26} color="var(--emerald)" />
            <div>
              <div style={{ fontWeight: 700, color: 'var(--emerald)' }}>تقبّل الله طاعتك وذكرك</div>
              <div style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                أتممت جميع أذكار «{activeCollection.title}» لهذا اليوم.
              </div>
            </div>
          </div>
        )}

        {/* FOCUS MODE (Single Card + Auto Advance) */}
        {viewMode === 'focus' && currentItem && (() => {
          const done = progressMap[currentItem.id] || 0;
          const remaining = Math.max(0, currentItem.count - done);
          const isCompleted = remaining === 0;
          const radius = 46;
          const circ = 2 * Math.PI * radius;
          const ratio = Math.min(1, done / currentItem.count);
          const offset = circ * (1 - ratio);

          return (
            <div>
              <div
                className={`focus-dhikr-card ${justFinished || isCompleted ? 'just-finished' : ''}`}
                onClick={() => handleTapDhikr(currentItem, true)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleTapDhikr(currentItem, true);
                  }
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--ink-muted)' }}>
                    الذكر {focusIndex + 1} من {activeCollection.items.length}
                  </span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {currentItem.audioUrl && (
                      <button
                        type="button"
                        className={`icon-btn ${playingAudioId === currentItem.id ? 'active' : ''}`}
                        style={{ width: 34, height: 34 }}
                        onClick={(e) => playItemAudio(e, currentItem)}
                        title="استماع للذكر"
                      >
                        <Volume2 size={15} />
                      </button>
                    )}
                    <button
                      type="button"
                      className="icon-btn"
                      style={{ width: 34, height: 34 }}
                      onClick={(e) => copyDhikr(e, currentItem)}
                      title="نسخ الذكر"
                    >
                      {copiedId === currentItem.id ? <Check size={15} color="var(--emerald)" /> : <Copy size={15} />}
                    </button>
                  </div>
                </div>

                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                  <p className="dhikr-text" style={{ fontSize: `${fontSize + 1}px`, textAlign: 'center', marginBottom: 14 }}>
                    {currentItem.text}
                  </p>
                  {currentItem.bless && (
                    <div className="dhikr-bless" style={{ textAlign: 'center', marginBottom: 8 }}>
                      {currentItem.bless}
                    </div>
                  )}
                </div>

                <div style={{ textAlign: 'center', paddingTop: 10 }}>
                  <div className="focus-counter-ring-btn">
                    <svg
                      width="108"
                      height="108"
                      viewBox="0 0 108 108"
                      style={{ position: 'absolute', inset: 0, transform: 'rotate(-90deg)' }}
                    >
                      <circle cx="54" cy="54" r={radius} fill="none" stroke="var(--bg-subtle)" strokeWidth="6" />
                      <circle
                        cx="54"
                        cy="54"
                        r={radius}
                        fill="none"
                        stroke={isCompleted ? 'var(--gold)' : 'var(--emerald)'}
                        strokeWidth="6"
                        strokeLinecap="round"
                        strokeDasharray={circ}
                        strokeDashoffset={offset}
                        style={{ transition: 'stroke-dashoffset 0.18s ease' }}
                      />
                    </svg>
                    {isCompleted ? (
                      <Check size={30} color="var(--gold)" />
                    ) : (
                      <>
                        <span style={{ fontSize: '1.75rem', fontWeight: 700, color: 'var(--emerald)', lineHeight: 1 }}>
                          {remaining}
                        </span>
                        <span style={{ fontSize: '0.72rem', color: 'var(--ink-muted)', marginTop: 2 }}>
                          من {currentItem.count}
                        </span>
                      </>
                    )}
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', marginTop: 6 }}>
                    {isCompleted ? 'تم إكمال الذكر ✓' : 'انقر في أي مكان على البطاقة للعدّ — انتقال تلقائي للتالي'}
                  </div>
                </div>
              </div>

              {/* Prev / Next Navigation under Focus Card */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 14 }}>
                <button
                  type="button"
                  className="btn-soft"
                  disabled={focusIndex <= 0}
                  style={{ opacity: focusIndex <= 0 ? 0.45 : 1 }}
                  onClick={() => setFocusIndex((i) => Math.max(0, i - 1))}
                >
                  <ChevronRight size={17} />
                  <span>السابق</span>
                </button>

                {done > 0 && (
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => onUpdateProgress(currentItem.id, 0)}
                  >
                    <RotateCcw size={14} /> تصفير هذا الذكر
                  </button>
                )}

                <button
                  type="button"
                  className="btn-soft"
                  disabled={focusIndex >= activeCollection.items.length - 1}
                  style={{ opacity: focusIndex >= activeCollection.items.length - 1 ? 0.45 : 1 }}
                  onClick={() => setFocusIndex((i) => Math.min(activeCollection.items.length - 1, i + 1))}
                >
                  <span>التالي</span>
                  <ChevronLeft size={17} />
                </button>
              </div>
            </div>
          );
        })()}

        {/* LIST MODE */}
        {viewMode === 'list' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {activeCollection.items.map((item) => {
              const done = progressMap[item.id] || 0;
              const remaining = Math.max(0, item.count - done);
              const isCompleted = remaining === 0;

              return (
                <div
                  key={item.id}
                  className={`dhikr-card ${isCompleted ? 'completed' : ''}`}
                  onClick={() => handleTapDhikr(item, false)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleTapDhikr(item, false);
                    }
                  }}
                >
                  <p className="dhikr-text" style={{ fontSize: `${fontSize}px` }}>
                    {item.text}
                  </p>

                  {item.bless && <div className="dhikr-bless">{item.bless}</div>}

                  <div className="dhikr-footer">
                    <div className="dhikr-counter-pill">
                      {isCompleted ? (
                        <>
                          <Check size={16} />
                          <span>مكتمل ({item.count})</span>
                        </>
                      ) : (
                        <span>
                          المتبقي {remaining} من {item.count}
                        </span>
                      )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      {item.audioUrl && (
                        <button
                          type="button"
                          className={`icon-btn ${playingAudioId === item.id ? 'active' : ''}`}
                          style={{ width: 36, height: 36 }}
                          onClick={(e) => playItemAudio(e, item)}
                          title="استماع للذكر"
                        >
                          <Volume2 size={16} />
                        </button>
                      )}
                      <button
                        type="button"
                        className="icon-btn"
                        style={{ width: 36, height: 36 }}
                        onClick={(e) => copyDhikr(e, item)}
                        title="نسخ الذكر"
                      >
                        {copiedId === item.id ? <Check size={15} color="var(--emerald)" /> : <Copy size={15} />}
                      </button>
                      {done > 0 && (
                        <button
                          type="button"
                          className="icon-btn"
                          style={{ width: 36, height: 36 }}
                          onClick={(e) => {
                            e.stopPropagation();
                            onUpdateProgress(item.id, 0);
                          }}
                          title="إعادة هذا الذكر"
                        >
                          <RotateCcw size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="view-enter">
      <div style={{ marginBottom: 16 }}>
        <h1 style={{ margin: '0 0 4px', fontSize: '1.45rem', fontWeight: 700 }}>الأذكار وحصن المسلم</h1>
        <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
          تعمل بالكامل بدون إنترنت مع وضع التركيز التلقائي و {hisn.length} باباً من حصن المسلم
        </p>
      </div>

      {/* 4 Featured Daily Pillars */}
      <div className="grid-2" style={{ marginBottom: 22 }}>
        {featured.map((col) => {
          const stats = getCollectionStats(col);
          return (
            <button
              key={col.id}
              type="button"
              className="card card-interactive"
              style={{ textAlign: 'right', padding: 18, display: 'flex', flexDirection: 'column', gap: 10 }}
              onClick={() => setActiveCollectionId(col.id)}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 12,
                    background: col.iconKey === 'sun' ? 'var(--gold-soft)' : 'var(--emerald-soft)',
                    color: col.iconKey === 'sun' ? 'var(--gold)' : 'var(--emerald)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {renderIcon(col.iconKey)}
                </div>
                <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--emerald)' }}>
                  {stats.done}/{stats.total}
                </span>
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '1rem', marginBottom: 2 }}>{col.title}</div>
                <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>{col.subtitle}</div>
              </div>
              <div className="progress-bar" style={{ height: 5 }}>
                <div className="progress-bar-fill" style={{ width: `${stats.pct}%` }} />
              </div>
            </button>
          );
        })}
      </div>

      {/* Full Hisn Al-Muslim Directory */}
      <div className="section-header">
        <h2 className="section-title">أبواب حصن المسلم ({filteredHisn.length})</h2>
      </div>

      <div className="search-box" style={{ marginBottom: 14 }}>
        <Search size={18} />
        <input
          type="text"
          className="search-input"
          placeholder="ابحث في حصن المسلم (مثلاً: السفر، المسجد، الكرب، الاستخارة، المطر)..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      <div className="grid-2 stack-mobile">
        {filteredHisn.map((col) => {
          const stats = getCollectionStats(col);
          return (
            <div
              key={col.id}
              className="surah-row card-interactive"
              onClick={() => setActiveCollectionId(col.id)}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 11, minWidth: 0 }}>
                <div className="surah-number-diamond" style={{ width: 34, height: 34 }}>
                  <BookMarked size={16} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontWeight: 600,
                      fontSize: '0.92rem',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {col.title}
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                    {col.items.length} {col.items.length > 2 ? 'أذكار' : 'ذكر'}
                    {stats.done > 0 ? ` • أتممت ${stats.done}` : ''}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
