import React, { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  Compass,
  Contrast,
  Headphones,
  Home,
  Moon,
  Sparkles,
  Sun,
} from 'lucide-react';
import { AudioPlayerBar } from './components/AudioPlayerBar';
import { AdhkarView } from './components/AdhkarView';
import { HomeView, type KhatmahState } from './components/HomeView';
import { MisbahaPrayersView } from './components/MisbahaPrayersView';
import { MushafView } from './components/MushafView';
import { QuranAudioView } from './components/QuranAudioView';
import { AudioProvider, useAudio } from './context/AudioContext';
import { ARAB_CITIES, DEFAULT_CITY } from './data/cities';
import { fetchPrayerTimesByCoords, fetchPrayerTimesForCity } from './services/api';
import type { AdhkarCollection, CityOption, PrayerDataResponse, TabId } from './types';

type ThemeMode = 'light' | 'dark' | 'oled';

const CITY_STORAGE_KEY = 'sakina_city_id_v1';
const THEME_STORAGE_KEY = 'sakina_theme_v1';
const LAST_SURAH_KEY = 'sakina_last_surah_v1';
const ADHKAR_PROGRESS_KEY = 'sakina_adhkar_progress_v1';
const KHATMAH_STORAGE_KEY = 'sakina_khatmah_v1';

interface StoredAdhkarProgress {
  date: string;
  counts: Record<string, number>;
}

function loadTodayAdhkarProgress(): Record<string, number> {
  const today = new Date().toISOString().slice(0, 10);
  try {
    const raw = localStorage.getItem(ADHKAR_PROGRESS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as StoredAdhkarProgress;
    return parsed.date === today ? parsed.counts : {};
  } catch {
    return {};
  }
}

function loadKhatmahState(): KhatmahState {
  const today = new Date().toISOString().slice(0, 10);
  try {
    const raw = localStorage.getItem(KHATMAH_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as KhatmahState;
      return {
        ...parsed,
        todayPages: parsed.todayDate === today ? parsed.todayPages : 0,
        todayDate: today,
      };
    }
  } catch {
    // ignore
  }
  return {
    currentPage: 1,
    dailyGoalPages: 20,
    todayPages: 0,
    todayDate: today,
    streakDays: 0,
    lastCompletedDate: null,
  };
}

const SakinaAppShell: React.FC = () => {
  const { track } = useAudio();
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light' || saved === 'oled') return saved;
    return 'light';
  });

  const [city, setCity] = useState<CityOption>(() => {
    const savedId = localStorage.getItem(CITY_STORAGE_KEY);
    return ARAB_CITIES.find((c) => c.id === savedId) || DEFAULT_CITY;
  });

  const [prayerData, setPrayerData] = useState<PrayerDataResponse | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [now, setNow] = useState(() => new Date());

  const [lastReadSurahId, setLastReadSurahId] = useState<number>(() => {
    const saved = Number(localStorage.getItem(LAST_SURAH_KEY) || '18');
    return saved >= 1 && saved <= 114 ? saved : 18;
  });

  const [khatmah, setKhatmah] = useState<KhatmahState>(() => loadKhatmahState());

  const [pendingSurahId, setPendingSurahId] = useState<number | null>(null);
  const [pendingAdhkarId, setPendingAdhkarId] = useState<string | null>(null);
  const [toolsSubTab, setToolsSubTab] = useState<'misbaha' | 'prayers'>('misbaha');

  const [adhkarProgress, setAdhkarProgress] = useState<Record<string, number>>(() =>
    loadTodayAdhkarProgress()
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let mounted = true;
    fetchPrayerTimesForCity(city).then((data) => {
      if (mounted) setPrayerData(data);
    });
    return () => {
      mounted = false;
    };
  }, [city]);

  const cycleTheme = useCallback(() => {
    setTheme((t) => (t === 'light' ? 'dark' : t === 'dark' ? 'oled' : 'light'));
  }, []);

  const persistKhatmah = useCallback((next: KhatmahState) => {
    setKhatmah(next);
    try {
      localStorage.setItem(KHATMAH_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }, []);

  const handleLogWirdPages = useCallback(
    (pages: number) => {
      const today = new Date().toISOString().slice(0, 10);
      const baseToday = khatmah.todayDate === today ? khatmah.todayPages : 0;
      const nextToday = baseToday + pages;
      const nextPage = Math.min(604, khatmah.currentPage + pages);

      let nextStreak = khatmah.streakDays;
      let nextLastCompleted = khatmah.lastCompletedDate;
      if (nextToday >= khatmah.dailyGoalPages && khatmah.lastCompletedDate !== today) {
        nextStreak = khatmah.streakDays + 1;
        nextLastCompleted = today;
      }

      persistKhatmah({
        ...khatmah,
        currentPage: nextPage,
        todayPages: nextToday,
        todayDate: today,
        streakDays: nextStreak,
        lastCompletedDate: nextLastCompleted,
      });
    },
    [khatmah, persistKhatmah]
  );

  const handleChangeWirdGoal = useCallback(
    (goalPages: number) => {
      persistKhatmah({ ...khatmah, dailyGoalPages: goalPages });
    },
    [khatmah, persistKhatmah]
  );

  const handleResetKhatmah = useCallback(() => {
    const today = new Date().toISOString().slice(0, 10);
    persistKhatmah({
      ...khatmah,
      currentPage: 1,
      todayPages: 0,
      todayDate: today,
    });
  }, [khatmah, persistKhatmah]);

  const handleSelectCity = useCallback((nextCity: CityOption) => {
    setCity(nextCity);
    localStorage.setItem(CITY_STORAGE_KEY, nextCity.id);
  }, []);

  const handleDetectLocation = useCallback(() => {
    if (!('geolocation' in navigator)) return;
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        fetchPrayerTimesByCoords(pos.coords.latitude, pos.coords.longitude, 'موقعك الحالي')
          .then((data) => setPrayerData(data))
          .finally(() => setIsLocating(false));
      },
      () => setIsLocating(false),
      { timeout: 8000 }
    );
  }, []);

  const saveAdhkarProgress = useCallback((nextCounts: Record<string, number>) => {
    setAdhkarProgress(nextCounts);
    const today = new Date().toISOString().slice(0, 10);
    try {
      localStorage.setItem(ADHKAR_PROGRESS_KEY, JSON.stringify({ date: today, counts: nextCounts }));
    } catch {
      // ignore
    }
  }, []);

  const handleUpdateDhikr = useCallback(
    (entryId: string, nextCount: number) => {
      saveAdhkarProgress({ ...adhkarProgress, [entryId]: nextCount });
    },
    [adhkarProgress, saveAdhkarProgress]
  );

  const handleResetCollection = useCallback(
    (collection: AdhkarCollection) => {
      const next = { ...adhkarProgress };
      for (const item of collection.items) {
        delete next[item.id];
      }
      saveAdhkarProgress(next);
    },
    [adhkarProgress, saveAdhkarProgress]
  );

  const openSurahInMushaf = useCallback((surahId: number) => {
    setPendingSurahId(surahId);
    setActiveTab('mushaf');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openAdhkarCollection = useCallback((collectionId: string) => {
    setPendingAdhkarId(collectionId);
    setActiveTab('adhkar');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openPrayerSettings = useCallback(() => {
    setToolsSubTab('prayers');
    setActiveTab('tools');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleLastReadChange = useCallback(
    (surahId: number, page?: number) => {
      setLastReadSurahId(surahId);
      localStorage.setItem(LAST_SURAH_KEY, String(surahId));
      if (page && page > khatmah.currentPage) {
        persistKhatmah({ ...khatmah, currentPage: page });
      }
    },
    [khatmah, persistKhatmah]
  );

  const themeLabel =
    theme === 'light' ? 'نهاري' : theme === 'dark' ? 'ليلي' : 'OLED أسود';

  const renderThemeIcon = () => {
    if (theme === 'light') return <Moon size={18} />;
    if (theme === 'dark') return <Contrast size={18} />;
    return <Sun size={18} />;
  };

  const navItems: Array<{ id: TabId; label: string; icon: React.ReactNode }> = [
    { id: 'home', label: 'اليوم', icon: <Home size={20} /> },
    { id: 'audio', label: 'التلاوات', icon: <Headphones size={20} /> },
    { id: 'mushaf', label: 'المصحف', icon: <BookOpen size={20} /> },
    { id: 'adhkar', label: 'الأذكار', icon: <Sparkles size={20} /> },
    { id: 'tools', label: 'المسبحة', icon: <Compass size={20} /> },
  ];

  return (
    <div className="app-shell">
      {/* Desktop Sidebar Rail */}
      <aside className="desktop-sidebar" aria-label="التنقل الرئيسي">
        <div className="brand-lockup">
          <img src="./icon-512.jpg" alt="شعار سكينة" className="brand-icon" />
          <div className="brand-text">
            <span className="brand-title">سكينة</span>
            <span className="brand-sub">القرآن • الأذكار • المواقيت</span>
          </div>
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`sidebar-btn ${activeTab === item.id ? 'active' : ''}`}
              onClick={() => {
                setActiveTab(item.id);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <span style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
            المظهر: {themeLabel}
          </span>
          <button
            type="button"
            className="icon-btn"
            onClick={cycleTheme}
            title="تبديل المظهر (نهاري / ليلي / OLED أسود)"
            aria-label="تبديل المظهر"
          >
            {renderThemeIcon()}
          </button>
        </div>
      </aside>

      {/* Mobile Sticky Top Header */}
      <header className="top-bar">
        <div className="brand-lockup">
          <img src="./icon-512.jpg" alt="شعار سكينة" className="brand-icon" />
          <div className="brand-text">
            <span className="brand-title">سكينة</span>
            <span className="brand-sub">{prayerData?.cityName || city.nameAr}</span>
          </div>
        </div>

        <button
          type="button"
          className="icon-btn"
          onClick={cycleTheme}
          title={`المظهر الحالي: ${themeLabel}`}
          aria-label="تبديل المظهر"
        >
          {renderThemeIcon()}
        </button>
      </header>

      {/* Active View */}
      <main className={`main-content ${track ? 'has-player' : ''}`}>
        {activeTab === 'home' && (
          <HomeView
            city={city}
            prayerData={prayerData}
            now={now}
            lastReadSurahId={lastReadSurahId}
            adhkarProgress={adhkarProgress}
            khatmah={khatmah}
            onLogWirdPages={handleLogWirdPages}
            onChangeWirdGoal={handleChangeWirdGoal}
            onResetKhatmah={handleResetKhatmah}
            onNavigate={(tab) => {
              setActiveTab(tab);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenSurah={openSurahInMushaf}
            onOpenAdhkarCollection={openAdhkarCollection}
            onOpenPrayerSettings={openPrayerSettings}
          />
        )}

        {activeTab === 'audio' && <QuranAudioView onOpenSurahInMushaf={openSurahInMushaf} />}

        {activeTab === 'mushaf' && (
          <MushafView
            initialSurahId={pendingSurahId}
            onClearInitialSurah={() => setPendingSurahId(null)}
            onLastReadChange={handleLastReadChange}
          />
        )}

        {activeTab === 'adhkar' && (
          <AdhkarView
            initialCollectionId={pendingAdhkarId}
            onClearInitialCollection={() => setPendingAdhkarId(null)}
            progressMap={adhkarProgress}
            onUpdateProgress={handleUpdateDhikr}
            onResetCollection={handleResetCollection}
          />
        )}

        {activeTab === 'tools' && (
          <MisbahaPrayersView
            key={toolsSubTab}
            initialSubTab={toolsSubTab}
            city={city}
            prayerData={prayerData}
            now={now}
            onSelectCity={handleSelectCity}
            onDetectLocation={handleDetectLocation}
            isLocating={isLocating}
          />
        )}
      </main>

      <AudioPlayerBar />

      <nav className="bottom-nav" aria-label="شريط التنقل السفلي">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
            onClick={() => {
              setActiveTab(item.id);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
};

export function App() {
  return (
    <AudioProvider>
      <SakinaAppShell />
    </AudioProvider>
  );
}

export default App;
