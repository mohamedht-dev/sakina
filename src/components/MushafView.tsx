import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  Check,
  ChevronDown,
  Copy,
  Headphones,
  Minus,
  Plus,
  Search,
  Sparkles,
  SunMedium,
  X,
} from 'lucide-react';
import { useAudio } from '../context/AudioContext';
import { FALLBACK_RECITERS } from '../data/fallbackReciters';
import { JUZ_LIST } from '../data/juzData';
import { useWakeLock } from '../hooks/useWakeLock';
import {
  fetchReciters,
  fetchSurahWithTafsir,
  normalizeArabic,
  searchQuranVerses,
  SUWAR_LIST,
} from '../services/api';
import type { AyahBookmark, AyahItem, Reciter, SearchMatch, SurahTextData } from '../types';

interface MushafViewProps {
  initialSurahId: number | null;
  onClearInitialSurah: () => void;
  onLastReadChange: (surahId: number, page?: number) => void;
}

type PaperTheme = 'sepia' | 'light' | 'oled';

const BOOKMARKS_KEY = 'sakina_ayah_bookmarks_v1';
const PREFERRED_RECITER_KEY = 'sakina_mushaf_reciter_id_v1';
const PAPER_THEME_KEY = 'sakina_mushaf_paper_v1';

export const MushafView: React.FC<MushafViewProps> = ({
  initialSurahId,
  onClearInitialSurah,
  onLastReadChange,
}) => {
  const { playSurah } = useAudio();
  const [subTab, setSubTab] = useState<'index' | 'juz' | 'search' | 'bookmarks'>('index');
  const [surahFilter, setSurahFilter] = useState('');
  const [activeSurahId, setActiveSurahId] = useState<number | null>(initialSurahId);
  const [surahData, setSurahData] = useState<SurahTextData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [readingMode, setReadingMode] = useState<'mushaf' | 'tafsir'>('mushaf');
  const [paperTheme, setPaperTheme] = useState<PaperTheme>(() => {
    const saved = localStorage.getItem(PAPER_THEME_KEY);
    return saved === 'sepia' || saved === 'light' || saved === 'oled' ? saved : 'sepia';
  });
  const [keepAwake, setKeepAwake] = useState(true);

  const [fontSize, setFontSize] = useState<number>(() => {
    const saved = Number(localStorage.getItem('sakina_mushaf_font') || '26');
    return saved >= 18 && saved <= 40 ? saved : 26;
  });

  // In-Mushaf Reciter Picker state
  const [reciters, setReciters] = useState<Reciter[]>(FALLBACK_RECITERS);
  const [selectedReciterId, setSelectedReciterId] = useState<number>(() => {
    return Number(localStorage.getItem(PREFERRED_RECITER_KEY) || '102'); // ماهر المعيقلي default
  });
  const [showReciterPicker, setShowReciterPicker] = useState(false);
  const [reciterQuery, setReciterQuery] = useState('');

  const [selectedAyah, setSelectedAyah] = useState<AyahItem | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  // Verse search state
  const [verseQuery, setVerseQuery] = useState('');
  const [verseResults, setVerseResults] = useState<SearchMatch[]>([]);
  const [isSearchingVerses, setIsSearchingVerses] = useState(false);

  const [bookmarks, setBookmarks] = useState<AyahBookmark[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(BOOKMARKS_KEY) || '[]');
    } catch {
      return [];
    }
  });

  // Screen Wake Lock while reading a Surah
  const { isSupported: wakeSupported } = useWakeLock(Boolean(activeSurahId && keepAwake));

  useEffect(() => {
    let mounted = true;
    fetchReciters().then((list) => {
      if (mounted && list.length > 0) setReciters(list);
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (initialSurahId) {
      setActiveSurahId(initialSurahId);
      onClearInitialSurah();
    }
  }, [initialSurahId, onClearInitialSurah]);

  useEffect(() => {
    if (!activeSurahId) return;
    let mounted = true;
    setIsLoading(true);
    setError(null);
    const meta = SUWAR_LIST.find((s) => s.id === activeSurahId);
    onLastReadChange(activeSurahId, meta?.start_page);

    fetchSurahWithTafsir(activeSurahId)
      .then((data) => {
        if (mounted) {
          setSurahData(data);
          setIsLoading(false);
        }
      })
      .catch((err: Error) => {
        if (mounted) {
          setError(err.message || 'تعذّر تحميل السورة');
          setIsLoading(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, [activeSurahId, onLastReadChange]);

  const activeReciter = useMemo(
    () => reciters.find((r) => r.id === selectedReciterId) || reciters[0] || FALLBACK_RECITERS[0],
    [reciters, selectedReciterId]
  );

  const filteredReciters = useMemo(() => {
    const q = normalizeArabic(reciterQuery);
    return reciters.filter((r) => !q || normalizeArabic(r.name).includes(q));
  }, [reciters, reciterQuery]);

  const adjustFont = (delta: number) => {
    setFontSize((prev) => {
      const next = Math.max(18, Math.min(38, prev + delta));
      localStorage.setItem('sakina_mushaf_font', String(next));
      return next;
    });
  };

  const changePaperTheme = (next: PaperTheme) => {
    setPaperTheme(next);
    localStorage.setItem(PAPER_THEME_KEY, next);
  };

  const toggleBookmark = (ayah: AyahItem) => {
    if (!surahData) return;
    setBookmarks((prev) => {
      const exists = prev.some(
        (b) => b.surahId === surahData.surahId && b.ayahNumberInSurah === ayah.numberInSurah
      );
      const next = exists
        ? prev.filter(
            (b) => !(b.surahId === surahData.surahId && b.ayahNumberInSurah === ayah.numberInSurah)
          )
        : [
            {
              surahId: surahData.surahId,
              surahName: surahData.name,
              ayahNumberInSurah: ayah.numberInSurah,
              text: ayah.text,
              savedAt: new Date().toISOString(),
            },
            ...prev,
          ];
      localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
      return next;
    });
  };

  const copyAyah = (ayah: AyahItem) => {
    if (!surahData) return;
    const formatted = `﴿${ayah.text}﴾ [${surahData.name}: ${ayah.numberInSurah}]`;
    navigator.clipboard?.writeText(formatted).then(() => {
      setCopiedId(ayah.number);
      setTimeout(() => setCopiedId(null), 1800);
    });
  };

  const handleVerseSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (verseQuery.trim().length < 2) return;
    setIsSearchingVerses(true);
    try {
      const matches = await searchQuranVerses(verseQuery);
      setVerseResults(matches);
    } finally {
      setIsSearchingVerses(false);
    }
  };

  const filteredSuwar = useMemo(() => {
    const q = normalizeArabic(surahFilter);
    return SUWAR_LIST.filter(
      (s) => !q || normalizeArabic(s.name).includes(q) || String(s.id) === q
    );
  }, [surahFilter]);

  const paperClass =
    paperTheme === 'sepia'
      ? 'mushaf-paper-sepia'
      : paperTheme === 'oled'
      ? 'mushaf-paper-oled'
      : 'mushaf-paper-light';

  // Reader View for an Active Surah
  if (activeSurahId) {
    const meta = SUWAR_LIST.find((s) => s.id === activeSurahId);
    const showBismillah = activeSurahId !== 1 && activeSurahId !== 9;

    return (
      <div className="view-enter">
        {/* Reader Top Bar */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            marginBottom: 12,
          }}
        >
          <button
            type="button"
            className="btn-soft"
            onClick={() => {
              setActiveSurahId(null);
              setSurahData(null);
            }}
          >
            <ArrowRight size={17} />
            <span>الفهرس</span>
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            {/* In-Mushaf Reciter Picker + Listen */}
            <button
              type="button"
              className="btn-soft"
              style={{ padding: '8px 12px', fontSize: '0.82rem' }}
              onClick={() => setShowReciterPicker(true)}
              title="اختيار القارئ"
            >
              <span>{activeReciter.name}</span>
              <ChevronDown size={14} />
            </button>
            <button
              type="button"
              className="btn-primary"
              style={{ padding: '8px 13px', fontSize: '0.82rem' }}
              onClick={() => {
                const moshaf = activeReciter.moshaf[0];
                if (moshaf) playSurah(activeReciter, moshaf, activeSurahId);
              }}
            >
              <Headphones size={15} />
              <span>استماع</span>
            </button>
            {wakeSupported && (
              <button
                type="button"
                className={`icon-btn ${keepAwake ? 'active' : ''}`}
                style={{ width: 35, height: 35 }}
                onClick={() => setKeepAwake((v) => !v)}
                title={keepAwake ? 'منع انطفاء الشاشة مفعّل' : 'تفعيل منع انطفاء الشاشة'}
              >
                <SunMedium size={15} />
              </button>
            )}
            <button
              type="button"
              className="icon-btn"
              style={{ width: 35, height: 35 }}
              onClick={() => adjustFont(-2)}
              aria-label="تصغير الخط"
            >
              <Minus size={14} />
            </button>
            <button
              type="button"
              className="icon-btn"
              style={{ width: 35, height: 35 }}
              onClick={() => adjustFont(2)}
              aria-label="تكبير الخط"
            >
              <Plus size={14} />
            </button>
          </div>
        </div>

        {/* Reading Mode + 3 Paper Themes Bar */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            marginBottom: 14,
          }}
        >
          <div className="segmented-tabs" style={{ flex: 1, minWidth: 220 }}>
            <button
              type="button"
              className={`segmented-tab ${readingMode === 'mushaf' ? 'active' : ''}`}
              onClick={() => setReadingMode('mushaf')}
            >
              المصحف المتصل
            </button>
            <button
              type="button"
              className={`segmented-tab ${readingMode === 'tafsir' ? 'active' : ''}`}
              onClick={() => setReadingMode('tafsir')}
            >
              مع التفسير الميسر
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              type="button"
              className={`chip ${paperTheme === 'sepia' ? 'active' : ''}`}
              style={{ padding: '6px 11px', fontSize: '0.78rem' }}
              onClick={() => changePaperTheme('sepia')}
            >
              ورق كريمي
            </button>
            <button
              type="button"
              className={`chip ${paperTheme === 'light' ? 'active' : ''}`}
              style={{ padding: '6px 11px', fontSize: '0.78rem' }}
              onClick={() => changePaperTheme('light')}
            >
              أبيض
            </button>
            <button
              type="button"
              className={`chip ${paperTheme === 'oled' ? 'active' : ''}`}
              style={{ padding: '6px 11px', fontSize: '0.78rem' }}
              onClick={() => changePaperTheme('oled')}
            >
              OLED أسود
            </button>
          </div>
        </div>

        {/* Surah Header Banner */}
        <div
          className={`card ${paperClass}`}
          style={{ textAlign: 'center', marginBottom: 14, padding: '18px 16px' }}
        >
          <div style={{ fontSize: '0.8rem', color: 'var(--gold)', fontWeight: 600, marginBottom: 4 }}>
            {meta?.makkia === 1 ? 'سورة مكية' : 'سورة مدنية'} • {surahData?.numberOfAyahs || '...'} آية • صفحة {meta?.start_page}
          </div>
          <h1
            style={{
              margin: 0,
              fontFamily: 'var(--font-quran)',
              fontSize: '2rem',
              color: paperTheme === 'oled' ? 'var(--gold-bright)' : 'var(--emerald)',
            }}
          >
            {surahData?.name || `سورة ${meta?.name}`}
          </h1>
          <p style={{ margin: '6px 0 0', fontSize: '0.78rem', opacity: 0.72 }}>
            اضغط على أي آية لقراءة التفسير الميسر أو حفظ علامة مرجعية
          </p>
        </div>

        {isLoading && (
          <div className="card" style={{ padding: 28 }}>
            <div className="skeleton" style={{ height: 26, marginBottom: 14, width: '60%', marginInline: 'auto' }} />
            <div className="skeleton" style={{ height: 20, marginBottom: 10 }} />
            <div className="skeleton" style={{ height: 20, marginBottom: 10 }} />
            <div className="skeleton" style={{ height: 20, width: '80%' }} />
          </div>
        )}

        {error && (
          <div className="card" style={{ textAlign: 'center', padding: 28 }}>
            <p style={{ color: '#C94A38', marginBottom: 12 }}>{error}</p>
            <button type="button" className="btn-primary" onClick={() => setActiveSurahId(activeSurahId)}>
              إعادة المحاولة
            </button>
          </div>
        )}

        {!isLoading && !error && surahData && (
          <>
            {readingMode === 'mushaf' ? (
              <div className={`card ${paperClass}`} style={{ padding: '24px 20px' }}>
                {showBismillah && (
                  <div className="bismillah-header">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>
                )}
                <div className="quran-text" style={{ fontSize: `${fontSize}px` }}>
                  {surahData.ayahs.map((ayah) => (
                    <span
                      key={ayah.number}
                      className={`ayah-inline-span ${selectedAyah?.number === ayah.number ? 'selected' : ''}`}
                      onClick={() => setSelectedAyah(ayah)}
                    >
                      {ayah.text}
                      <span className="ayah-badge">{ayah.numberInSurah}</span>
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {showBismillah && (
                  <div className={`card ${paperClass}`} style={{ padding: '12px 16px' }}>
                    <div className="bismillah-header" style={{ margin: 0, borderBottom: 'none', padding: 6 }}>
                      بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                    </div>
                  </div>
                )}
                {surahData.ayahs.map((ayah) => {
                  const isBookmarked = bookmarks.some(
                    (b) => b.surahId === surahData.surahId && b.ayahNumberInSurah === ayah.numberInSurah
                  );
                  return (
                    <div key={ayah.number} className={`card ${paperClass}`} style={{ padding: '18px 18px' }}>
                      <div
                        className="quran-text"
                        style={{ fontSize: `${fontSize}px`, marginBottom: 12, textAlign: 'right' }}
                      >
                        {ayah.text}
                        <span className="ayah-badge">{ayah.numberInSurah}</span>
                      </div>
                      {ayah.tafsir && (
                        <div className="dhikr-bless" style={{ marginBottom: 12 }}>
                          <strong style={{ color: 'var(--emerald)', display: 'block', marginBottom: 4 }}>
                            التفسير الميسر:
                          </strong>
                          {ayah.tafsir}
                        </div>
                      )}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <span style={{ fontSize: '0.76rem', opacity: 0.7 }}>
                          الجزء {ayah.juz} • صفحة {ayah.page}
                        </span>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button type="button" className="btn-ghost" onClick={() => copyAyah(ayah)}>
                            {copiedId === ayah.number ? <Check size={15} color="var(--emerald)" /> : <Copy size={15} />}
                            <span>{copiedId === ayah.number ? 'تم النسخ' : 'نسخ'}</span>
                          </button>
                          <button type="button" className="btn-ghost" onClick={() => toggleBookmark(ayah)}>
                            <Bookmark
                              size={15}
                              color={isBookmarked ? 'var(--gold)' : undefined}
                              fill={isBookmarked ? 'var(--gold)' : 'none'}
                            />
                            <span>{isBookmarked ? 'محفوظة' : 'حفظ'}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Next / Prev Surah Nav */}
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginTop: 18 }}>
              <button
                type="button"
                className="btn-soft"
                disabled={activeSurahId <= 1}
                style={{ opacity: activeSurahId <= 1 ? 0.45 : 1 }}
                onClick={() => {
                  if (activeSurahId > 1) {
                    setActiveSurahId(activeSurahId - 1);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }
                }}
              >
                السورة السابقة
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={activeSurahId >= 114}
                style={{ opacity: activeSurahId >= 114 ? 0.45 : 1 }}
                onClick={() => {
                  if (activeSurahId < 114) {
                    setActiveSurahId(activeSurahId + 1);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }
                }}
              >
                السورة التالية
              </button>
            </div>
          </>
        )}

        {/* In-Mushaf Reciter Picker Modal */}
        {showReciterPicker && (
          <div className="sheet-backdrop" onClick={() => setShowReciterPicker(false)}>
            <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700 }}>اختر القارئ للاستماع داخل المصحف</h2>
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: 34, height: 34 }}
                  onClick={() => setShowReciterPicker(false)}
                >
                  <X size={16} />
                </button>
              </div>
              <div className="search-box" style={{ marginBottom: 12 }}>
                <Search size={17} />
                <input
                  type="text"
                  className="search-input"
                  placeholder="ابحث عن شيخك المفضل..."
                  value={reciterQuery}
                  onChange={(e) => setReciterQuery(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: '52dvh', overflowY: 'auto' }}>
                {filteredReciters.slice(0, 60).map((r) => {
                  const isSel = r.id === activeReciter.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      className="surah-row"
                      style={{
                        textAlign: 'right',
                        borderColor: isSel ? 'var(--emerald)' : undefined,
                        background: isSel ? 'var(--emerald-soft)' : undefined,
                      }}
                      onClick={() => {
                        setSelectedReciterId(r.id);
                        localStorage.setItem(PREFERRED_RECITER_KEY, String(r.id));
                        setShowReciterPicker(false);
                        const m = r.moshaf[0];
                        if (m && activeSurahId) playSurah(r, m, activeSurahId);
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>{r.name}</div>
                        <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>{r.moshaf[0]?.name}</div>
                      </div>
                      {isSel && <Check size={17} color="var(--emerald)" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Ayah Tafsir & Actions Drawer */}
        {selectedAyah && surahData && (
          <div className="sheet-backdrop" onClick={() => setSelectedAyah(null)}>
            <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                <span className="live-tag">
                  {surahData.name} • الآية {selectedAyah.numberInSurah}
                </span>
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: 34, height: 34 }}
                  onClick={() => setSelectedAyah(null)}
                >
                  <X size={16} />
                </button>
              </div>

              <div className="quran-text" style={{ fontSize: '1.5rem', textAlign: 'right', marginBottom: 16 }}>
                {selectedAyah.text}
              </div>

              <div className="dhikr-bless" style={{ marginBottom: 18 }}>
                <strong style={{ color: 'var(--emerald)', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                  <Sparkles size={15} />
                  التفسير الميسر
                </strong>
                {selectedAyah.tafsir || 'لا يتوفر تفسير لهذه الآية حالياً.'}
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button
                  type="button"
                  className="btn-primary"
                  style={{ flex: 1 }}
                  onClick={() => toggleBookmark(selectedAyah)}
                >
                  <Bookmark size={16} />
                  <span>
                    {bookmarks.some(
                      (b) => b.surahId === surahData.surahId && b.ayahNumberInSurah === selectedAyah.numberInSurah
                    )
                      ? 'إزالة العلامة'
                      : 'حفظ كعلامة مرجعية'}
                  </span>
                </button>
                <button type="button" className="btn-soft" onClick={() => copyAyah(selectedAyah)}>
                  {copiedId === selectedAyah.number ? <Check size={16} /> : <Copy size={16} />}
                  <span>{copiedId === selectedAyah.number ? 'تم النسخ' : 'نسخ الآية'}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="view-enter">
      <div style={{ marginBottom: 16 }}>
        <h1 style={{ margin: '0 0 4px', fontSize: '1.45rem', fontWeight: 700 }}>المصحف الشريف</h1>
        <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
          114 سورة و30 جزءاً بالرسم العثماني مع التفسير الميسر و3 ألوان للقراءة
        </p>
      </div>

      <div className="segmented-tabs" style={{ marginBottom: 14 }}>
        <button
          type="button"
          className={`segmented-tab ${subTab === 'index' ? 'active' : ''}`}
          onClick={() => setSubTab('index')}
        >
          السور
        </button>
        <button
          type="button"
          className={`segmented-tab ${subTab === 'juz' ? 'active' : ''}`}
          onClick={() => setSubTab('juz')}
        >
          الأجزاء (30)
        </button>
        <button
          type="button"
          className={`segmented-tab ${subTab === 'search' ? 'active' : ''}`}
          onClick={() => setSubTab('search')}
        >
          بحث
        </button>
        <button
          type="button"
          className={`segmented-tab ${subTab === 'bookmarks' ? 'active' : ''}`}
          onClick={() => setSubTab('bookmarks')}
        >
          العلامات ({bookmarks.length})
        </button>
      </div>

      {subTab === 'index' && (
        <>
          <div className="search-box" style={{ marginBottom: 14 }}>
            <Search size={18} />
            <input
              type="text"
              className="search-input"
              placeholder="ابحث عن سورة (مثلاً: الكهف، يس، الملك، البقرة)..."
              value={surahFilter}
              onChange={(e) => setSurahFilter(e.target.value)}
            />
          </div>

          <div className="grid-2 stack-mobile">
            {filteredSuwar.map((s) => (
              <div
                key={s.id}
                className="surah-row card-interactive"
                onClick={() => setActiveSurahId(s.id)}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div className="surah-number-diamond">{s.id}</div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '1rem' }}>سورة {s.name}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                      {s.makkia === 1 ? 'مكية' : 'مدنية'} • الصفحات {s.start_page}–{s.end_page}
                    </div>
                  </div>
                </div>
                <BookOpen size={17} color="var(--emerald)" />
              </div>
            ))}
          </div>
        </>
      )}

      {subTab === 'juz' && (
        <div className="grid-2 stack-mobile">
          {JUZ_LIST.map((j) => (
            <div
              key={j.juz}
              className="surah-row card-interactive"
              onClick={() => setActiveSurahId(j.startSurahId)}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div
                  className="surah-number-diamond"
                  style={{ background: 'var(--gold-soft)', color: 'var(--gold)' }}
                >
                  {j.juz}
                </div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.98rem' }}>{j.nameAr}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                    يبدأ من سورة {j.startSurahName} (آية {j.startAyah}) • صفحة {j.startPage}
                  </div>
                </div>
              </div>
              <BookOpen size={17} color="var(--emerald)" />
            </div>
          ))}
        </div>
      )}

      {subTab === 'search' && (
        <div>
          <form onSubmit={handleVerseSearch} style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
            <div className="search-box">
              <Search size={18} />
              <input
                type="text"
                className="search-input"
                placeholder="اكتب كلمة أو عبارة للبحث في القرآن (مثلاً: السكينة، إن مع العسر)..."
                value={verseQuery}
                onChange={(e) => setVerseQuery(e.target.value)}
              />
            </div>
            <button type="submit" className="btn-primary" style={{ flexShrink: 0 }}>
              {isSearchingVerses ? 'يبحث...' : 'بحث'}
            </button>
          </form>

          {verseResults.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {verseResults.map((m, idx) => (
                <div
                  key={`${m.surahNumber}-${m.numberInSurah}-${idx}`}
                  className="card card-interactive"
                  style={{ padding: 16 }}
                  onClick={() => setActiveSurahId(m.surahNumber)}
                >
                  <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--emerald)', marginBottom: 6 }}>
                    {m.surahName} • الآية {m.numberInSurah}
                  </div>
                  <div className="quran-text" style={{ fontSize: '1.3rem', textAlign: 'right', lineHeight: 2 }}>
                    {m.text}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="card" style={{ textAlign: 'center', padding: '36px 20px', color: 'var(--ink-muted)' }}>
              {isSearchingVerses
                ? 'جارٍ البحث في آيات القرآن الكريم...'
                : 'اكتب كلمة قرآنية واضغط «بحث» لعرض الآيات المطابقة فوراً.'}
            </div>
          )}
        </div>
      )}

      {subTab === 'bookmarks' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {bookmarks.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: '40px 20px' }}>
              <Bookmark size={32} color="var(--ink-muted)" style={{ marginBottom: 10 }} />
              <div style={{ fontWeight: 700, marginBottom: 4 }}>لا توجد علامات محفوظة بعد</div>
              <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--ink-muted)' }}>
                أثناء قراءة أي سورة، اضغط على الآية لحفظها والعودة إليها لاحقاً.
              </p>
            </div>
          ) : (
            bookmarks.map((b) => (
              <div
                key={`${b.surahId}-${b.ayahNumberInSurah}`}
                className="card card-interactive"
                style={{ padding: 16 }}
                onClick={() => setActiveSurahId(b.surahId)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--emerald)' }}>
                    {b.surahName} • الآية {b.ayahNumberInSurah}
                  </span>
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ padding: '2px 8px', fontSize: '0.76rem' }}
                    onClick={(e) => {
                      e.stopPropagation();
                      const next = bookmarks.filter(
                        (x) => !(x.surahId === b.surahId && x.ayahNumberInSurah === b.ayahNumberInSurah)
                      );
                      setBookmarks(next);
                      localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
                    }}
                  >
                    حذف
                  </button>
                </div>
                <div className="quran-text" style={{ fontSize: '1.25rem', textAlign: 'right', lineHeight: 2 }}>
                  {b.text}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
