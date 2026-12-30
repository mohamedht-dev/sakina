import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronLeft,
  Flame,
  Headphones,
  MapPin,
  Moon,
  Play,
  Plus,
  Radio,
  Sparkles,
  Sun,
} from 'lucide-react';
import { useAudio } from '../context/AudioContext';
import { getAllAdhkarCollections } from '../data/adhkarLoader';
import { FALLBACK_RADIOS, FALLBACK_RECITERS } from '../data/fallbackReciters';
import {
  computeNextPrayer,
  formatTime12Ar,
  getSurahById,
} from '../services/api';
import type { CityOption, PrayerDataResponse, PrayerTimings, TabId } from '../types';

export interface KhatmahState {
  currentPage: number; // 1..604
  dailyGoalPages: number; // e.g., 4, 10, 20
  todayPages: number;
  todayDate: string;
  streakDays: number;
  lastCompletedDate: string | null;
}

interface HomeViewProps {
  city: CityOption;
  prayerData: PrayerDataResponse | null;
  now: Date;
  lastReadSurahId: number;
  adhkarProgress: Record<string, number>;
  khatmah: KhatmahState;
  onLogWirdPages: (pages: number) => void;
  onChangeWirdGoal: (goalPages: number) => void;
  onResetKhatmah: () => void;
  onNavigate: (tab: TabId) => void;
  onOpenSurah: (surahId: number) => void;
  onOpenAdhkarCollection: (collectionId: string) => void;
  onOpenPrayerSettings: () => void;
}

const DAILY_AYAHS = [
  {
    surahId: 48,
    surahName: 'سورة الفتح',
    ayahNumber: 4,
    text: 'هُوَ ٱلَّذِىٓ أَنزَلَ ٱلسَّكِينَةَ فِى قُلُوبِ ٱلْمُؤْمِنِينَ لِيَزْدَادُوٓا۟ إِيمَٰنًا مَّعَ إِيمَٰنِهِمْ',
  },
  {
    surahId: 13,
    surahName: 'سورة الرعد',
    ayahNumber: 28,
    text: 'ٱلَّذِينَ ءَامَنُوا۟ وَتَطْمَئِنُّ قُلُوبُهُم بِذِكْرِ ٱللَّهِ ۗ أَلَا بِذِكْرِ ٱللَّهِ تَطْمَئِنُّ ٱلْقُلُوبُ',
  },
  {
    surahId: 94,
    surahName: 'سورة الشرح',
    ayahNumber: 5,
    text: 'فَإِنَّ مَعَ ٱلْعُسْرِ يُسْرًا ۝ إِنَّ مَعَ ٱلْعُسْرِ يُسْرًا',
  },
  {
    surahId: 2,
    surahName: 'سورة البقرة',
    ayahNumber: 152,
    text: 'فَٱذْكُرُونِىٓ أَذْكُرْكُمْ وَٱشْكُرُوا۟ لِى وَلَا تَكْفُرُونِ',
  },
  {
    surahId: 65,
    surahName: 'سورة الطلاق',
    ayahNumber: 3,
    text: 'وَمَن يَتَوَكَّلْ عَلَى ٱللَّهِ فَهُوَ حَسْبُهُۥٓ ۚ إِنَّ ٱللَّهَ بَٰلِغُ أَمْرِهِۦ',
  },
];

const PRAYER_SLOTS: Array<{ key: keyof PrayerTimings; label: string }> = [
  { key: 'Fajr', label: 'الفجر' },
  { key: 'Sunrise', label: 'الشروق' },
  { key: 'Dhuhr', label: 'الظهر' },
  { key: 'Asr', label: 'العصر' },
  { key: 'Maghrib', label: 'المغرب' },
  { key: 'Isha', label: 'العشاء' },
];

export const HomeView: React.FC<HomeViewProps> = ({
  city,
  prayerData,
  now,
  lastReadSurahId,
  adhkarProgress,
  khatmah,
  onLogWirdPages,
  onChangeWirdGoal,
  onResetKhatmah,
  onNavigate,
  onOpenSurah,
  onOpenAdhkarCollection,
  onOpenPrayerSettings,
}) => {
  const { track, playSurah, playRadio, togglePlay } = useAudio();
  const { featured } = useMemo(() => getAllAdhkarCollections(), []);
  const [showGoalPicker, setShowGoalPicker] = useState(false);

  const hour = now.getHours();
  const isFriday = now.getDay() === 5;
  const isNight = hour >= 20 || hour < 4;
  const isMorning = hour < 15;

  const contextualAdhkar = useMemo(
    () => featured.find((c) => c.id === (isMorning ? 'sabah' : 'massa')) || featured[0],
    [featured, isMorning]
  );

  const adhkarStats = useMemo(() => {
    if (!contextualAdhkar) return { done: 0, total: 0, pct: 0 };
    let done = 0;
    for (const item of contextualAdhkar.items) {
      if ((adhkarProgress[item.id] || 0) >= item.count) done += 1;
    }
    return {
      done,
      total: contextualAdhkar.items.length,
      pct: Math.round((done / contextualAdhkar.items.length) * 100),
    };
  }, [contextualAdhkar, adhkarProgress]);

  const nextPrayer = prayerData ? computeNextPrayer(prayerData.timings, now) : null;
  const lastReadSurah = getSurahById(lastReadSurahId);
  const dailyAyah = DAILY_AYAHS[now.getDate() % DAILY_AYAHS.length];

  // Smart Contextual Surah Spotlight: Friday -> Al-Kahf, Night -> Al-Mulk
  const spotlight = isFriday
    ? {
        surahId: 18,
        badge: 'نور يوم الجمعة',
        title: 'سورة الكهف',
        desc: 'من قرأ سورة الكهف في يوم الجمعة أضاء له من النور ما بين الجمعتين.',
      }
    : isNight
    ? {
        surahId: 67,
        badge: 'وِرد ما قبل النوم',
        title: 'سورة الملك',
        desc: 'سورة في القرآن ثلاثون آية شفعت لصاحبها — اقرأها أو استمع لها قبل النوم.',
      }
    : null;

  const khatmahPct = Math.min(100, Math.round((khatmah.currentPage / 604) * 100));
  const dailyWirdPct = Math.min(100, Math.round((khatmah.todayPages / Math.max(1, khatmah.dailyGoalPages)) * 100));
  const dailyWirdDone = khatmah.todayPages >= khatmah.dailyGoalPages;

  return (
    <div className="view-enter">
      {/* Sanctuary Hero: Prayer Times & Live Countdown */}
      <section className="hero-sanctuary" aria-label="مواقيت الصلاة اليوم">
        <div className="hero-top-row">
          <button type="button" className="city-pill" onClick={onOpenPrayerSettings}>
            <MapPin size={14} />
            <span>{prayerData?.cityName || city.nameAr}</span>
          </button>
          <span className="hijri-label">
            {prayerData?.hijri.fullFormatted || 'تقويم أم القرى'}
          </span>
        </div>

        <div className="hero-countdown-row">
          <div>
            <div className="next-prayer-kicker">الصلاة القادمة</div>
            <h1 className="next-prayer-name">
              {nextPrayer ? nextPrayer.nameAr : 'جارٍ التحميل...'}
            </h1>
            {nextPrayer && (
              <div style={{ fontSize: '0.86rem', color: 'var(--ink-on-hero-muted)', marginTop: 2 }}>
                الأذان الساعة {formatTime12Ar(nextPrayer.time24)}
              </div>
            )}
          </div>

          {nextPrayer && (
            <div className="countdown-clock" aria-label="الوقت المتبقي للصلاة القادمة">
              {nextPrayer.remainingFormatted}
            </div>
          )}
        </div>

        {prayerData && (
          <div className="prayer-strip">
            {PRAYER_SLOTS.map((slot) => {
              const isNext = nextPrayer?.key === slot.key;
              return (
                <div key={slot.key} className={`prayer-slot ${isNext ? 'is-next' : ''}`}>
                  <span className="prayer-slot-name">{slot.label}</span>
                  <span className="prayer-slot-time">
                    {formatTime12Ar(prayerData.timings[slot.key] || '')}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Smart Time/Day Spotlight (Al-Kahf on Friday / Al-Mulk at Night) */}
      {spotlight && (
        <div className="spotlight-card">
          <div style={{ flex: 1, minWidth: 200 }}>
            <span className="live-tag" style={{ marginBottom: 6 }}>
              {spotlight.badge}
            </span>
            <div style={{ fontWeight: 700, fontSize: '1.08rem', marginBottom: 2 }}>{spotlight.title}</div>
            <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>{spotlight.desc}</div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn-primary"
              style={{ padding: '9px 14px', fontSize: '0.84rem' }}
              onClick={() => onOpenSurah(spotlight.surahId)}
            >
              <BookOpen size={15} />
              <span>قراءة</span>
            </button>
            <button
              type="button"
              className="btn-soft"
              style={{ padding: '9px 14px', fontSize: '0.84rem' }}
              onClick={() => {
                const rec = FALLBACK_RECITERS[0];
                playSurah(rec, rec.moshaf[0], spotlight.surahId);
              }}
            >
              <Headphones size={15} />
              <span>استماع</span>
            </button>
          </div>
        </div>
      )}

      {/* Calm Daily Wird & Khatmah Tracker */}
      <div className="card" style={{ marginBottom: 14, padding: '18px 18px' }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            marginBottom: 10,
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontWeight: 700, fontSize: '1rem' }}>وِرد الختمة اليومي</span>
              {khatmah.streakDays > 0 && (
                <span className="live-tag" style={{ gap: 4 }}>
                  <Flame size={13} /> {khatmah.streakDays} {khatmah.streakDays > 2 ? 'أيام' : 'يوم'}
                </span>
              )}
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginTop: 2 }}>
              وصلت للصفحة {khatmah.currentPage} من 604 ({khatmahPct}% من الختمة)
            </div>
          </div>

          <button
            type="button"
            className="btn-ghost"
            style={{ fontSize: '0.78rem' }}
            onClick={() => setShowGoalPicker((v) => !v)}
          >
            الهدف: {khatmah.dailyGoalPages} صفحة/يوم
          </button>
        </div>

        {showGoalPicker && (
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: 6,
              marginBottom: 12,
              padding: '10px 12px',
              borderRadius: 'var(--radius-md)',
              background: 'var(--bg-subtle)',
            }}
          >
            {[
              { pages: 4, label: '4 صفحات (خفيف)' },
              { pages: 10, label: '10 صفحات (ختمة شهرين)' },
              { pages: 20, label: '20 صفحة (ختمة شهر)' },
            ].map((opt) => (
              <button
                key={opt.pages}
                type="button"
                className={`chip ${khatmah.dailyGoalPages === opt.pages ? 'active' : ''}`}
                style={{ fontSize: '0.78rem', padding: '5px 11px' }}
                onClick={() => {
                  onChangeWirdGoal(opt.pages);
                  setShowGoalPicker(false);
                }}
              >
                {opt.label}
              </button>
            ))}
            <button
              type="button"
              className="btn-ghost"
              style={{ fontSize: '0.76rem', marginRight: 'auto' }}
              onClick={() => {
                onResetKhatmah();
                setShowGoalPicker(false);
              }}
            >
              بدء ختمة جديدة
            </button>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', marginBottom: 5 }}>
          <span style={{ color: 'var(--ink-secondary)' }}>
            {dailyWirdDone ? (
              <span style={{ color: 'var(--emerald)', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Check size={14} /> أتممت وِرد اليوم ({khatmah.todayPages} صفحة)
              </span>
            ) : (
              `قرأت اليوم ${khatmah.todayPages} من ${khatmah.dailyGoalPages} صفحة`
            )}
          </span>
          <span style={{ fontWeight: 700, color: 'var(--emerald)' }}>{dailyWirdPct}%</span>
        </div>

        <div className="progress-bar" style={{ marginBottom: 12 }}>
          <div className="progress-bar-fill" style={{ width: `${dailyWirdPct}%` }} />
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button
            type="button"
            className="btn-soft"
            style={{ flex: 1, fontSize: '0.82rem', padding: '8px 12px' }}
            onClick={() => onLogWirdPages(4)}
          >
            <Plus size={14} /> 4 صفحات (بعد صلاة)
          </button>
          <button
            type="button"
            className="btn-soft"
            style={{ fontSize: '0.82rem', padding: '8px 12px' }}
            onClick={() => onLogWirdPages(1)}
          >
            <Plus size={14} /> صفحة
          </button>
          <button
            type="button"
            className="btn-primary"
            style={{ fontSize: '0.82rem', padding: '8px 14px' }}
            onClick={() => onOpenSurah(lastReadSurahId)}
          >
            افتح المصحف
          </button>
        </div>
      </div>

      {/* Contextual Daily Adhkar Banner */}
      {contextualAdhkar && (
        <div
          className="card card-interactive"
          style={{ marginBottom: 14, display: 'flex', flexDirection: 'column', gap: 12 }}
          onClick={() => onOpenAdhkarCollection(contextualAdhkar.id)}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 14,
                  background: isMorning ? 'var(--gold-soft)' : 'var(--emerald-soft)',
                  color: isMorning ? 'var(--gold)' : 'var(--emerald)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {isMorning ? <Sun size={22} /> : <Moon size={22} />}
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '1.02rem' }}>{contextualAdhkar.title}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                  أتممت {adhkarStats.done} من {adhkarStats.total} ذكراً اليوم (وضع التركيز)
                </div>
              </div>
            </div>
            <span className="btn-soft" style={{ padding: '7px 12px', fontSize: '0.82rem' }}>
              ابدأ الآن
              <ChevronLeft size={15} />
            </span>
          </div>
          <div className="progress-bar">
            <div className="progress-bar-fill" style={{ width: `${adhkarStats.pct}%` }} />
          </div>
        </div>
      )}

      {/* Quick Resume Cards: Continue Reading + Continue Listening */}
      <div className="grid-2 stack-mobile" style={{ marginBottom: 16 }}>
        <button
          type="button"
          className="card card-interactive"
          style={{ textAlign: 'right', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}
          onClick={() => onOpenSurah(lastReadSurahId)}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: 12,
                background: 'var(--emerald-soft)',
                color: 'var(--emerald)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <BookOpen size={20} />
            </div>
            <div>
              <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>تابع قراءة المصحف</div>
              <div style={{ fontWeight: 700, fontSize: '1rem' }}>
                سورة {lastReadSurah?.name || 'الفاتحة'}
              </div>
            </div>
          </div>
          <ChevronLeft size={18} color="var(--ink-muted)" />
        </button>

        <button
          type="button"
          className="card card-interactive"
          style={{ textAlign: 'right', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}
          onClick={() => {
            if (track) {
              togglePlay();
            } else {
              const reciter = FALLBACK_RECITERS[0];
              playSurah(reciter, reciter.moshaf[0], 18);
            }
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: 12,
                background: 'var(--gold-soft)',
                color: 'var(--gold)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Headphones size={20} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                {track ? 'تابع الاستماع' : 'تلاوة مقترحة'}
              </div>
              <div
                style={{
                  fontWeight: 700,
                  fontSize: '0.96rem',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {track ? track.title : 'سورة الكهف • ماهر المعيقلي'}
              </div>
            </div>
          </div>
          <Play size={18} color="var(--emerald)" />
        </button>
      </div>

      {/* Ayah of the Day */}
      <div className="section-header">
        <h2 className="section-title">آية وسكينة</h2>
        <button type="button" className="section-action" onClick={() => onOpenSurah(dailyAyah.surahId)}>
          اقرأ التفسير <ChevronLeft size={15} />
        </button>
      </div>

      <div
        className="card card-interactive"
        style={{
          marginBottom: 18,
          background: 'var(--bg-elevated)',
          textAlign: 'center',
          padding: '24px 20px',
        }}
        onClick={() => onOpenSurah(dailyAyah.surahId)}
      >
        <div
          className="quran-text"
          style={{ fontSize: '1.55rem', textAlign: 'center', lineHeight: 2.1, marginBottom: 10 }}
        >
          ﴿{dailyAyah.text}﴾
        </div>
        <div style={{ fontSize: '0.82rem', color: 'var(--gold)', fontWeight: 600 }}>
          {dailyAyah.surahName} • الآية {dailyAyah.ayahNumber}
        </div>
      </div>

      {/* Live Quran Radio Quick Strip */}
      <div className="section-header">
        <h2 className="section-title">إذاعات القرآن المباشرة</h2>
        <button type="button" className="section-action" onClick={() => onNavigate('audio')}>
          كل القراء والإذاعات <ChevronLeft size={15} />
        </button>
      </div>

      <div className="grid-2 stack-mobile">
        {FALLBACK_RADIOS.slice(0, 4).map((rad) => (
          <button
            key={rad.id}
            type="button"
            className="surah-row card-interactive"
            style={{ textAlign: 'right' }}
            onClick={() => playRadio(rad)}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
              <div
                className="surah-number-diamond"
                style={{ background: 'var(--gold-soft)', color: 'var(--gold)', width: 36, height: 36 }}
              >
                <Radio size={17} />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>{rad.name}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>بث مباشر • MP3Quran</div>
              </div>
            </div>
            <Sparkles size={16} color="var(--emerald)" />
          </button>
        ))}
      </div>
    </div>
  );
};
