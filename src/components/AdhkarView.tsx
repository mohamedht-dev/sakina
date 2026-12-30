import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BedDouble,
  BookMarked,
  Check,
  CheckCircle2,
  Copy,
  Minus,
  Moon,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Sun,
  Volume2,
} from 'lucide-react';
import { getAllAdhkarCollections } from '../data/adhkarLoader';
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
  const [searchQuery, setSearchQuery] = useState('');
  const [fontSize, setFontSize] = useState(21);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);
  const dhikrAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (initialCollectionId) {
      setActiveCollectionId(initialCollectionId);
      onClearInitialCollection();
    }
  }, [initialCollectionId, onClearInitialCollection]);

  useEffect(() => {
    return () => {
      dhikrAudioRef.current?.pause();
    };
  }, []);

  const activeCollection = useMemo(
    () => allCollections.find((c) => c.id === activeCollectionId) || null,
    [allCollections, activeCollectionId]
  );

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

  const handleTapDhikr = (item: AdhkarEntry) => {
    const current = progressMap[item.id] || 0;
    if (current >= item.count) return;
    if ('vibrate' in navigator) {
      try {
        navigator.vibrate(current + 1 >= item.count ? [16, 24, 16] : 10);
      } catch {
        // ignore
      }
    }
    onUpdateProgress(item.id, current + 1);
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

    return (
      <div className="view-enter">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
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
              onClick={() => onResetCollection(activeCollection)}
              title="تصفير العدادات"
            >
              <RotateCcw size={15} />
              <span>إعادة</span>
            </button>
          </div>
        </div>

        <div className="card" style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <div>
              <h1 style={{ margin: '0 0 2px', fontSize: '1.28rem', fontWeight: 700 }}>
                {activeCollection.title}
              </h1>
              {activeCollection.subtitle && (
                <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>{activeCollection.subtitle}</div>
              )}
            </div>
            <span className="live-tag">
              {stats.done} / {stats.total}
            </span>
          </div>
          <div className="progress-bar">
            <div className="progress-bar-fill" style={{ width: `${stats.pct}%` }} />
          </div>
          <p style={{ margin: '8px 0 0', fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
            اضغط على بطاقة الذكر لاحتساب التكرار تلقائياً
          </p>
        </div>

        {stats.done === stats.total && stats.total > 0 && (
          <div
            className="card"
            style={{
              marginBottom: 16,
              background: 'var(--emerald-soft)',
              borderColor: 'var(--emerald)',
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '16px 18px',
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

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {activeCollection.items.map((item) => {
            const done = progressMap[item.id] || 0;
            const remaining = Math.max(0, item.count - done);
            const isCompleted = remaining === 0;

            return (
              <div
                key={item.id}
                className={`dhikr-card ${isCompleted ? 'completed' : ''}`}
                onClick={() => handleTapDhikr(item)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleTapDhikr(item);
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
      </div>
    );
  }

  return (
    <div className="view-enter">
      <div style={{ marginBottom: 16 }}>
        <h1 style={{ margin: '0 0 4px', fontSize: '1.45rem', fontWeight: 700 }}>الأذكار وحصن المسلم</h1>
        <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
          تعمل بالكامل بدون إنترنت — الأذكار اليومية و {hisn.length} باباً من كتاب حصن المسلم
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
