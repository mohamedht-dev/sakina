import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  CloudDownload,
  HardDrive,
  Heart,
  Headphones,
  Loader2,
  Pause,
  Play,
  Radio,
  Search,
  Trash2,
} from 'lucide-react';
import { useAudio } from '../context/AudioContext';
import { FALLBACK_RADIOS, FALLBACK_RECITERS, FEATURED_RECITER_IDS } from '../data/fallbackReciters';
import {
  buildSurahAudioUrl,
  fetchRadios,
  fetchReciters,
  normalizeArabic,
  RIWAYAT_LIST,
  SUWAR_LIST,
} from '../services/api';
import { formatBytesAr } from '../services/offlineAudio';
import type { Moshaf, RadioStation, Reciter } from '../types';

interface QuranAudioViewProps {
  onOpenSurahInMushaf: (surahId: number) => void;
}

export const QuranAudioView: React.FC<QuranAudioViewProps> = ({ onOpenSurahInMushaf }) => {
  const {
    track,
    isPlaying,
    favoriteReciterIds,
    favoriteRadioIds,
    offlineTracks,
    downloadingUrls,
    playSurah,
    playOfflineTrack,
    playRadio,
    togglePlay,
    toggleFavoriteReciter,
    toggleFavoriteRadio,
    downloadSurahOffline,
    deleteOfflineSurah,
  } = useAudio();

  const [subTab, setSubTab] = useState<'reciters' | 'radios' | 'offline' | 'favorites'>('reciters');
  const [reciters, setReciters] = useState<Reciter[]>(FALLBACK_RECITERS);
  const [radios, setRadios] = useState<RadioStation[]>(FALLBACK_RADIOS);
  const [isLoadingReciters, setIsLoadingReciters] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRiwayaId, setSelectedRiwayaId] = useState<number | 'all'>('all');
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const [activeReciter, setActiveReciter] = useState<Reciter | null>(null);
  const [activeMoshafId, setActiveMoshafId] = useState<number | null>(null);
  const [surahSearch, setSurahSearch] = useState('');

  useEffect(() => {
    let mounted = true;
    fetchReciters().then((data) => {
      if (mounted) {
        setReciters(data);
        setIsLoadingReciters(false);
      }
    });
    fetchRadios().then((data) => {
      if (mounted) setRadios(data);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const offlineUrlSet = useMemo(() => new Set(offlineTracks.map((t) => t.url)), [offlineTracks]);
  const totalOfflineBytes = useMemo(
    () => offlineTracks.reduce((acc, t) => acc + (t.sizeBytes || 0), 0),
    [offlineTracks]
  );

  const featuredReciters = useMemo(() => {
    const map = new Map(reciters.map((r) => [r.id, r]));
    return FEATURED_RECITER_IDS.map((id) => map.get(id)).filter((r): r is Reciter => Boolean(r));
  }, [reciters]);

  const filteredReciters = useMemo(() => {
    const q = normalizeArabic(searchQuery);
    return reciters.filter((r) => {
      const matchesName = !q || normalizeArabic(r.name).includes(q);
      const matchesRiwaya =
        selectedRiwayaId === 'all' ||
        r.moshaf.some(
          (m) =>
            m.rewaya_id === selectedRiwayaId ||
            m.name.includes(RIWAYAT_LIST.find((rw) => rw.id === selectedRiwayaId)?.name || '___')
        );
      return matchesName && matchesRiwaya;
    });
  }, [reciters, searchQuery, selectedRiwayaId]);

  const filteredRadios = useMemo(() => {
    const q = normalizeArabic(searchQuery);
    return radios.filter((rad) => !q || normalizeArabic(rad.name).includes(q));
  }, [radios, searchQuery]);

  const openReciter = (r: Reciter) => {
    setActiveReciter(r);
    setActiveMoshafId(r.moshaf[0]?.id ?? null);
    setSurahSearch('');
    setDownloadError(null);
  };

  const handleSaveOffline = async (reciter: Reciter, moshaf: Moshaf, surahId: number) => {
    setDownloadError(null);
    try {
      await downloadSurahOffline(reciter, moshaf, surahId);
    } catch {
      setDownloadError('تعذّر حفظ السورة حالياً — تأكد من الاتصال بالإنترنت أو جرّب مرة أخرى');
    }
  };

  // Detail View: Selected Reciter's Surahs
  if (activeReciter) {
    const currentMoshaf: Moshaf | undefined =
      activeReciter.moshaf.find((m) => m.id === activeMoshafId) || activeReciter.moshaf[0];

    const availableIds = new Set(
      (currentMoshaf?.surah_list || '')
        .split(',')
        .map((n) => parseInt(n.trim(), 10))
        .filter((n) => !Number.isNaN(n))
    );

    const qSurah = normalizeArabic(surahSearch);
    const surahsToShow = SUWAR_LIST.filter((s) => {
      if (!availableIds.has(s.id)) return false;
      if (!qSurah) return true;
      return normalizeArabic(s.name).includes(qSurah) || String(s.id) === qSurah;
    });

    const isFav = favoriteReciterIds.includes(activeReciter.id);

    return (
      <div className="view-enter">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            marginBottom: 16,
          }}
        >
          <button type="button" className="btn-soft" onClick={() => setActiveReciter(null)}>
            <ArrowRight size={17} />
            <span>القراء</span>
          </button>

          <button
            type="button"
            className={`icon-btn ${isFav ? 'active' : ''}`}
            onClick={() => toggleFavoriteReciter(activeReciter.id)}
            aria-label="إضافة للمفضلة"
          >
            <Heart size={18} fill={isFav ? 'currentColor' : 'none'} />
          </button>
        </div>

        <div className="card" style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 14 }}>
            <div
              style={{
                width: 54,
                height: 54,
                borderRadius: 16,
                background: 'var(--emerald-soft)',
                color: 'var(--emerald)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Headphones size={26} />
            </div>
            <div>
              <h2 style={{ margin: '0 0 4px', fontSize: '1.25rem', fontWeight: 700 }}>
                {activeReciter.name}
              </h2>
              <div style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                {currentMoshaf?.name} • {currentMoshaf?.surah_total || surahsToShow.length} سورة
              </div>
            </div>
          </div>

          {activeReciter.moshaf.length > 1 && (
            <div className="chip-scroll">
              {activeReciter.moshaf.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`chip ${currentMoshaf?.id === m.id ? 'active' : ''}`}
                  onClick={() => setActiveMoshafId(m.id)}
                >
                  {m.name} ({m.surah_total})
                </button>
              ))}
            </div>
          )}

          <div className="search-box" style={{ marginTop: 10 }}>
            <Search size={17} />
            <input
              type="text"
              className="search-input"
              placeholder="ابحث عن سورة بالاسم أو الرقم..."
              value={surahSearch}
              onChange={(e) => setSurahSearch(e.target.value)}
            />
          </div>

          {downloadError && (
            <div style={{ marginTop: 10, fontSize: '0.8rem', color: '#C94A38' }}>{downloadError}</div>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {surahsToShow.map((surah) => {
            const isCurrent =
              track?.type === 'surah' &&
              track.reciterId === activeReciter.id &&
              track.moshafId === currentMoshaf?.id &&
              track.surahId === surah.id;

            const audioUrl = currentMoshaf ? buildSurahAudioUrl(currentMoshaf.server, surah.id) : '';
            const isSaved = offlineUrlSet.has(audioUrl);
            const isDownloading = downloadingUrls.includes(audioUrl);

            return (
              <div
                key={surah.id}
                className="surah-row"
                style={{
                  borderColor: isCurrent ? 'var(--emerald)' : undefined,
                  background: isCurrent ? 'var(--emerald-soft)' : undefined,
                }}
              >
                <div
                  style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, cursor: 'pointer', minWidth: 0 }}
                  onClick={() => {
                    if (isCurrent) {
                      togglePlay();
                    } else if (currentMoshaf) {
                      playSurah(activeReciter, currentMoshaf, surah.id);
                    }
                  }}
                >
                  <div className="surah-number-diamond">{surah.id}</div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: '0.98rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span>سورة {surah.name}</span>
                      {isSaved && (
                        <span style={{ fontSize: '0.7rem', color: 'var(--emerald)', fontWeight: 600 }}>
                          • أوفلاين
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                      {surah.makkia === 1 ? 'مكية' : 'مدنية'} • صفحة {surah.start_page}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ width: 36, height: 36 }}
                    title="قراءة السورة في المصحف"
                    onClick={() => onOpenSurahInMushaf(surah.id)}
                  >
                    <BookOpen size={16} />
                  </button>

                  <button
                    type="button"
                    className={`icon-btn ${isSaved ? 'active' : ''}`}
                    style={{ width: 36, height: 36 }}
                    disabled={isDownloading}
                    title={isSaved ? 'محفوظة للاستماع بدون إنترنت (اضغط للحذف)' : 'حفظ للاستماع بدون إنترنت'}
                    onClick={() => {
                      if (!currentMoshaf) return;
                      if (isSaved) {
                        void deleteOfflineSurah(audioUrl);
                      } else {
                        void handleSaveOffline(activeReciter, currentMoshaf, surah.id);
                      }
                    }}
                  >
                    {isDownloading ? (
                      <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} />
                    ) : isSaved ? (
                      <CheckCircle2 size={16} />
                    ) : (
                      <CloudDownload size={16} />
                    )}
                  </button>

                  <button
                    type="button"
                    className={isCurrent ? 'btn-primary' : 'btn-soft'}
                    style={{ width: 38, height: 38, padding: 0, borderRadius: '50%' }}
                    onClick={() => {
                      if (isCurrent) {
                        togglePlay();
                      } else if (currentMoshaf) {
                        playSurah(activeReciter, currentMoshaf, surah.id);
                      }
                    }}
                    aria-label={isCurrent && isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
                  >
                    {isCurrent && isPlaying ? <Pause size={16} /> : <Play size={16} style={{ marginRight: -2 }} />}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  const favoriteRecitersList = reciters.filter((r) => favoriteReciterIds.includes(r.id));
  const favoriteRadiosList = radios.filter((rad) => favoriteRadioIds.includes(rad.id));

  return (
    <div className="view-enter">
      <div style={{ marginBottom: 16 }}>
        <h1 style={{ margin: '0 0 4px', fontSize: '1.45rem', fontWeight: 700 }}>المكتبة الصوتية</h1>
        <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
          {reciters.length} قارئاً • {radios.length} إذاعة مباشرة • مع الحفظ للاستماع بدون إنترنت
        </p>
      </div>

      <div className="segmented-tabs" style={{ marginBottom: 14 }}>
        <button
          type="button"
          className={`segmented-tab ${subTab === 'reciters' ? 'active' : ''}`}
          onClick={() => setSubTab('reciters')}
        >
          القراء
        </button>
        <button
          type="button"
          className={`segmented-tab ${subTab === 'radios' ? 'active' : ''}`}
          onClick={() => setSubTab('radios')}
        >
          الإذاعات
        </button>
        <button
          type="button"
          className={`segmented-tab ${subTab === 'offline' ? 'active' : ''}`}
          onClick={() => setSubTab('offline')}
        >
          التحميلات ({offlineTracks.length})
        </button>
        <button
          type="button"
          className={`segmented-tab ${subTab === 'favorites' ? 'active' : ''}`}
          onClick={() => setSubTab('favorites')}
        >
          المفضلة ({favoriteReciterIds.length + favoriteRadioIds.length})
        </button>
      </div>

      {(subTab === 'reciters' || subTab === 'radios') && (
        <div className="search-box" style={{ marginBottom: 12 }}>
          <Search size={18} />
          <input
            type="text"
            className="search-input"
            placeholder={
              subTab === 'reciters'
                ? 'ابحث عن قارئ (مثلاً: المعيقلي، الدوسري، المنشاوي)...'
                : 'ابحث عن إذاعة قرآن...'
            }
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      )}

      {subTab === 'reciters' && (
        <>
          <div className="chip-scroll" style={{ marginBottom: 12 }}>
            <button
              type="button"
              className={`chip ${selectedRiwayaId === 'all' ? 'active' : ''}`}
              onClick={() => setSelectedRiwayaId('all')}
            >
              جميع الروايات
            </button>
            {RIWAYAT_LIST.slice(0, 10).map((rw) => (
              <button
                key={rw.id}
                type="button"
                className={`chip ${selectedRiwayaId === rw.id ? 'active' : ''}`}
                onClick={() => setSelectedRiwayaId(rw.id)}
              >
                {rw.name}
              </button>
            ))}
          </div>

          {!searchQuery && selectedRiwayaId === 'all' && (
            <>
              <div className="section-header" style={{ marginTop: 8 }}>
                <h2 className="section-title">أشهر القراء</h2>
              </div>
              <div className="chip-scroll" style={{ marginBottom: 14, gap: 10 }}>
                {featuredReciters.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    className="card card-interactive"
                    style={{ minWidth: 162, padding: '14px 16px', textAlign: 'right', flexShrink: 0 }}
                    onClick={() => openReciter(r)}
                  >
                    <div
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 10,
                        background: 'var(--emerald-soft)',
                        color: 'var(--emerald)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginBottom: 10,
                        fontWeight: 700,
                      }}
                    >
                      {r.name.charAt(0)}
                    </div>
                    <div style={{ fontWeight: 700, fontSize: '0.92rem', marginBottom: 2 }}>{r.name}</div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                      {r.moshaf.length > 1 ? `${r.moshaf.length} مصاحف` : `${r.moshaf[0]?.surah_total || 114} سورة`}
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}

          <div className="section-header" style={{ marginTop: 8 }}>
            <h2 className="section-title">
              جميع القراء {isLoadingReciters ? '(جارٍ التحديث...)' : `(${filteredReciters.length})`}
            </h2>
          </div>

          <div className="grid-2 stack-mobile">
            {filteredReciters.slice(0, 80).map((r) => {
              const isFav = favoriteReciterIds.includes(r.id);
              return (
                <div key={r.id} className="surah-row card-interactive" onClick={() => openReciter(r)}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                    <div className="surah-number-diamond">{r.letter || r.name.charAt(0)}</div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: '0.95rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {r.name}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {r.moshaf[0]?.name} • {r.moshaf[0]?.surah_total} سورة
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className={`icon-btn ${isFav ? 'active' : ''}`}
                    style={{ width: 34, height: 34, flexShrink: 0 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFavoriteReciter(r.id);
                    }}
                    aria-label="تفضيل القارئ"
                  >
                    <Heart size={15} fill={isFav ? 'currentColor' : 'none'} />
                  </button>
                </div>
              );
            })}
          </div>
        </>
      )}

      {subTab === 'radios' && (
        <div className="grid-2 stack-mobile">
          {filteredRadios.slice(0, 80).map((rad) => {
            const isCurrent = track?.type === 'radio' && track.radioId === rad.id;
            const isFav = favoriteRadioIds.includes(rad.id);
            return (
              <div
                key={rad.id}
                className="surah-row"
                style={{
                  borderColor: isCurrent ? 'var(--emerald)' : undefined,
                  background: isCurrent ? 'var(--emerald-soft)' : undefined,
                }}
              >
                <div
                  style={{ display: 'flex', alignItems: 'center', gap: 11, flex: 1, minWidth: 0, cursor: 'pointer' }}
                  onClick={() => (isCurrent ? togglePlay() : playRadio(rad))}
                >
                  <div className="surah-number-diamond" style={{ background: 'var(--gold-soft)', color: 'var(--gold)' }}>
                    <Radio size={18} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: '0.92rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {rad.name}
                    </div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>بث مباشر 24 ساعة</div>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <button
                    type="button"
                    className={`icon-btn ${isFav ? 'active' : ''}`}
                    style={{ width: 34, height: 34 }}
                    onClick={() => toggleFavoriteRadio(rad.id)}
                  >
                    <Heart size={15} fill={isFav ? 'currentColor' : 'none'} />
                  </button>
                  <button
                    type="button"
                    className={isCurrent ? 'btn-primary' : 'btn-soft'}
                    style={{ width: 36, height: 36, padding: 0, borderRadius: '50%' }}
                    onClick={() => (isCurrent ? togglePlay() : playRadio(rad))}
                  >
                    {isCurrent && isPlaying ? <Pause size={15} /> : <Play size={15} style={{ marginRight: -2 }} />}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {subTab === 'offline' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 18px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <HardDrive size={20} color="var(--emerald)" />
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>تلاوات محفوظة بدون إنترنت</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                  تعمل في وضع الطيران أو بدون شبكة
                </div>
              </div>
            </div>
            <span className="live-tag">{formatBytesAr(totalOfflineBytes)}</span>
          </div>

          {offlineTracks.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: '42px 20px' }}>
              <CloudDownload size={32} color="var(--ink-muted)" style={{ marginBottom: 10 }} />
              <div style={{ fontWeight: 700, marginBottom: 4 }}>لا توجد تلاوات محفوظة بعد</div>
              <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--ink-muted)' }}>
                اختر أي قارئ واضغط على أيقونة السحابة بجانب أي سورة لحفظها داخل التطبيق للاستماع بدون إنترنت.
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {offlineTracks.map((item) => {
                const isCurrent = track?.url === item.url;
                return (
                  <div
                    key={item.url}
                    className="surah-row"
                    style={{
                      borderColor: isCurrent ? 'var(--emerald)' : undefined,
                      background: isCurrent ? 'var(--emerald-soft)' : undefined,
                    }}
                  >
                    <div
                      style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, cursor: 'pointer', minWidth: 0 }}
                      onClick={() => (isCurrent ? togglePlay() : playOfflineTrack(item))}
                    >
                      <div className="surah-number-diamond">{item.surahId}</div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 700, fontSize: '0.96rem' }}>سورة {item.surahName}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                          {item.reciterName} • {formatBytesAr(item.sizeBytes)}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <button
                        type="button"
                        className="icon-btn"
                        style={{ width: 36, height: 36 }}
                        title="حذف من الجهاز"
                        onClick={() => void deleteOfflineSurah(item.url)}
                      >
                        <Trash2 size={15} />
                      </button>
                      <button
                        type="button"
                        className={isCurrent ? 'btn-primary' : 'btn-soft'}
                        style={{ width: 38, height: 38, padding: 0, borderRadius: '50%' }}
                        onClick={() => (isCurrent ? togglePlay() : playOfflineTrack(item))}
                      >
                        {isCurrent && isPlaying ? <Pause size={16} /> : <Play size={16} style={{ marginRight: -2 }} />}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {subTab === 'favorites' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {favoriteRecitersList.length === 0 && favoriteRadiosList.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: '42px 20px' }}>
              <Heart size={32} color="var(--ink-muted)" style={{ marginBottom: 10 }} />
              <div style={{ fontWeight: 700, marginBottom: 4 }}>المفضلة فارغة حالياً</div>
              <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--ink-muted)' }}>
                اضغط على أيقونة القلب بجانب أي قارئ أو إذاعة لحفظها هنا للوصول السريع.
              </p>
            </div>
          ) : (
            <>
              {favoriteRecitersList.length > 0 && (
                <div>
                  <h2 className="section-title" style={{ marginBottom: 10 }}>قراؤك المفضلون</h2>
                  <div className="grid-2 stack-mobile">
                    {favoriteRecitersList.map((r) => (
                      <div key={r.id} className="surah-row card-interactive" onClick={() => openReciter(r)}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                          <div className="surah-number-diamond">{r.name.charAt(0)}</div>
                          <div>
                            <div style={{ fontWeight: 700 }}>{r.name}</div>
                            <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>{r.moshaf[0]?.name}</div>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="icon-btn active"
                          style={{ width: 34, height: 34 }}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleFavoriteReciter(r.id);
                          }}
                        >
                          <Heart size={15} fill="currentColor" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {favoriteRadiosList.length > 0 && (
                <div>
                  <h2 className="section-title" style={{ marginBottom: 10 }}>إذاعاتك المفضلة</h2>
                  <div className="grid-2 stack-mobile">
                    {favoriteRadiosList.map((rad) => (
                      <div key={rad.id} className="surah-row">
                        <div
                          style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', flex: 1 }}
                          onClick={() => playRadio(rad)}
                        >
                          <Radio size={18} color="var(--gold)" />
                          <span style={{ fontWeight: 700 }}>{rad.name}</span>
                        </div>
                        <button type="button" className="btn-soft" onClick={() => playRadio(rad)}>
                          <Play size={14} /> تشغيل
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};
