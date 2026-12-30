import React, { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  Compass,
  Headphones,
  Home,
  Moon,
  Sparkles,
  Sun,
} from 'lucide-react';
import { AudioPlayerBar } from './components/AudioPlayerBar';
import { AdhkarView } from './components/AdhkarView';
import { HomeView } from './components/HomeView';
import { MisbahaPrayersView } from './components/MisbahaPrayersView';
import { MushafView } from './components/MushafView';
import { QuranAudioView } from './components/QuranAudioView';
import { AudioProvider, useAudio } from './context/AudioContext';
import { ARAB_CITIES, DEFAULT_CITY } from './data/cities';
import { fetchPrayerTimesByCoords, fetchPrayerTimesForCity } from './services/api';
import type { AdhkarCollection, CityOption, PrayerDataResponse, TabId } from './types';

const CITY_STORAGE_KEY = 'sakina_city_id_v1';
const THEME_STORAGE_KEY = 'sakina_theme_v1';
const LAST_SURAH_KEY = 'sakina_last_surah_v1';
const ADHKAR_PROGRESS_KEY = 'sakina_adhkar_progress_v1';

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

const SakinaAppShell: React.FC = () => {
  const { track } = useAudio();
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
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

  const [pendingSurahId, setPendingSurahId] = useState<number | null>(null);
  const [pendingAdhkarId, setPendingAdhkarId] = useState<string | null>(null);
  const [toolsSubTab, setToolsSubTab] = useState<'misbaha' | 'prayers'>('misbaha');

  const [adhkarProgress, setAdhkarProgress] = useState<Record<string, number>>(() =>
    loadTodayAdhkarProgress()
  );

  // Sync theme attribute on root
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  // 1-second live clock for prayer countdown
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Load Umm Al-Qura prayer times for selected city
  useEffect(() => {
    let mounted = true;
    fetchPrayerTimesForCity(city).then((data) => {
      if (mounted) setPrayerData(data);
    });
    return () => {
      mounted = false;
    };
  }, [city]);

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

  const handleLastReadChange = useCallback((surahId: number) => {
    setLastReadSurahId(surahId);
    localStorage.setItem(LAST_SURAH_KEY, String(surahId));
  }, []);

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
            {theme === 'dark' ? 'الوضع الليلي' : 'الوضع النهاري'}
          </span>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            aria-label="تبديل المظهر"
          >
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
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
          onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          aria-label="تبديل المظهر الليلي والنهاري"
        >
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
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

      {/* Persistent Global Audio Player */}
      <AudioPlayerBar />

      {/* Mobile Bottom Tab Bar */}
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
