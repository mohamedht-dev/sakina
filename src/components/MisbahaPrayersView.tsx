import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Compass,
  MapPin,
  Navigation,
  Plus,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ARAB_CITIES } from '../data/cities';
import {
  calculateQiblaAngle,
  computeNextPrayer,
  formatTime12Ar,
} from '../services/api';
import type { CityOption, PrayerDataResponse, PrayerTimings } from '../types';

interface MisbahaPrayersViewProps {
  initialSubTab?: 'misbaha' | 'prayers';
  city: CityOption;
  prayerData: PrayerDataResponse | null;
  now: Date;
  onSelectCity: (city: CityOption) => void;
  onDetectLocation: () => void;
  isLocating: boolean;
}

const DEFAULT_PHRASES = [
  'سُبْحَانَ اللَّهِ',
  'الْحَمْدُ لِلَّهِ',
  'اللَّهُ أَكْبَرُ',
  'لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ',
  'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ وَأَتُوبُ إِلَيْهِ',
  'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ',
  'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ',
  'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ',
];

const TARGET_OPTIONS = [33, 100, 1000, 0];

const MISBAHA_STORAGE_KEY = 'sakina_misbaha_state_v1';

interface MisbahaPersisted {
  count: number;
  todayTotal: number;
  todayDate: string;
  allTimeTotal: number;
  target: number;
  phrase: string;
  customPhrases: string[];
  soundOn: boolean;
}

function loadMisbahaState(): MisbahaPersisted {
  const today = new Date().toISOString().slice(0, 10);
  try {
    const raw = localStorage.getItem(MISBAHA_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as MisbahaPersisted;
      return {
        ...parsed,
        todayTotal: parsed.todayDate === today ? parsed.todayTotal : 0,
        todayDate: today,
      };
    }
  } catch {
    // ignore
  }
  return {
    count: 0,
    todayTotal: 0,
    todayDate: today,
    allTimeTotal: 0,
    target: 33,
    phrase: DEFAULT_PHRASES[0],
    customPhrases: [],
    soundOn: true,
  };
}

export const MisbahaPrayersView: React.FC<MisbahaPrayersViewProps> = ({
  initialSubTab = 'misbaha',
  city,
  prayerData,
  now,
  onSelectCity,
  onDetectLocation,
  isLocating,
}) => {
  const [subTab, setSubTab] = useState<'misbaha' | 'prayers'>(initialSubTab);
  const [state, setState] = useState<MisbahaPersisted>(() => loadMisbahaState());
  const [newPhrase, setNewPhrase] = useState('');
  const [showAddPhrase, setShowAddPhrase] = useState(false);
  const audioCtxRef = useRef<AudioContext | null>(null);

  // Live Qibla Compass Sensor state (iOS Safari + Android)
  const [compassActive, setCompassActive] = useState(false);
  const [deviceHeading, setDeviceHeading] = useState<number | null>(null);
  const [compassError, setCompassError] = useState<string | null>(null);
  const wasAlignedRef = useRef(false);

  const qiblaAngle = calculateQiblaAngle(city.lat, city.lng);

  const persist = (next: MisbahaPersisted) => {
    setState(next);
    try {
      localStorage.setItem(MISBAHA_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const playSoftTick = (isMilestone: boolean) => {
    if (!state.soundOn) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) audioCtxRef.current = new AudioCtx();
      const ctx = audioCtxRef.current;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = isMilestone ? 660 : 420;
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (isMilestone ? 0.16 : 0.055));
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + (isMilestone ? 0.17 : 0.06));
    } catch {
      // ignore
    }
  };

  const handleIncrement = () => {
    const today = new Date().toISOString().slice(0, 10);
    const nextCount = state.count + 1;
    const hitTarget = state.target > 0 && nextCount === state.target;

    playSoftTick(hitTarget);
    if ('vibrate' in navigator) {
      try {
        navigator.vibrate(hitTarget ? [20, 30, 20] : 10);
      } catch {
        // ignore
      }
    }

    persist({
      ...state,
      count: nextCount,
      todayTotal: (state.todayDate === today ? state.todayTotal : 0) + 1,
      todayDate: today,
      allTimeTotal: state.allTimeTotal + 1,
    });
  };

  const handleAddCustomPhrase = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPhrase.trim();
    if (!trimmed) return;
    const nextCustom = [trimmed, ...state.customPhrases.filter((p) => p !== trimmed)];
    persist({ ...state, phrase: trimmed, count: 0, customPhrases: nextCustom });
    setNewPhrase('');
    setShowAddPhrase(false);
  };

  const enableLiveCompass = async () => {
    setCompassError(null);
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      setCompassError('هذا الجهاز لا يدعم حساس البوصلة، يمكنك الاعتماد على الزاوية الموضحة أعلاه.');
      return;
    }
    try {
      const DOE = DeviceOrientationEvent as unknown as {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };
      if (typeof DOE.requestPermission === 'function') {
        const perm = await DOE.requestPermission();
        if (perm !== 'granted') {
          setCompassError('يرجى السماح بالوصول إلى حساس الاتجاهات في إعدادات Safari لتشغيل البوصلة الحية.');
          return;
        }
      }
      setCompassActive(true);
    } catch {
      setCompassError('تعذّر تشغيل حساس البوصلة على هذا المتصفح.');
    }
  };

  useEffect(() => {
    if (!compassActive) return;

    const handleOrientation = (ev: DeviceOrientationEvent) => {
      const iosHeading = (ev as DeviceOrientationEvent & { webkitCompassHeading?: number })
        .webkitCompassHeading;
      let heading: number | null = null;
      if (typeof iosHeading === 'number' && !Number.isNaN(iosHeading)) {
        heading = iosHeading;
      } else if (typeof ev.alpha === 'number' && !Number.isNaN(ev.alpha)) {
        heading = (360 - ev.alpha) % 360;
      }
      if (heading !== null) {
        setDeviceHeading(Math.round(heading));
      }
    };

    window.addEventListener('deviceorientationabsolute', handleOrientation as EventListener, true);
    window.addEventListener('deviceorientation', handleOrientation, true);
    return () => {
      window.removeEventListener('deviceorientationabsolute', handleOrientation as EventListener, true);
      window.removeEventListener('deviceorientation', handleOrientation, true);
    };
  }, [compassActive]);

  // Alignment calculation when live sensor is active
  const angularDiff = useMemo(() => {
    if (deviceHeading === null) return null;
    return ((qiblaAngle - deviceHeading + 540) % 360) - 180;
  }, [deviceHeading, qiblaAngle]);

  const isAligned = angularDiff !== null && Math.abs(angularDiff) <= 5;

  useEffect(() => {
    if (isAligned && !wasAlignedRef.current) {
      if ('vibrate' in navigator) {
        try {
          navigator.vibrate(25);
        } catch {
          // ignore
        }
      }
    }
    wasAlignedRef.current = isAligned;
  }, [isAligned]);

  const allPhrases = useMemo(
    () => [...state.customPhrases, ...DEFAULT_PHRASES],
    [state.customPhrases]
  );

  const ringRadius = 104;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringRatio =
    state.target > 0
      ? Math.min(
          1,
          (state.count % state.target === 0 && state.count > 0 ? state.target : state.count % state.target) /
            state.target
        )
      : Math.min(1, (state.count % 33) / 33);
  const ringOffset = ringCircumference * (1 - ringRatio);

  const nextPrayer = prayerData ? computeNextPrayer(prayerData.timings, now) : null;

  const prayerRows: Array<{ key: keyof PrayerTimings; label: string }> = [
    { key: 'Fajr', label: 'الفجر' },
    { key: 'Sunrise', label: 'الشروق' },
    { key: 'Dhuhr', label: 'الظهر' },
    { key: 'Asr', label: 'العصر' },
    { key: 'Maghrib', label: 'المغرب' },
    { key: 'Isha', label: 'العشاء' },
  ];

  // Dial rotation: if live sensor active, rotate whole rose by -deviceHeading so top points where phone faces
  const dialRotation = deviceHeading !== null ? -deviceHeading : 0;

  return (
    <div className="view-enter">
      <div style={{ marginBottom: 16 }}>
        <h1 style={{ margin: '0 0 4px', fontSize: '1.45rem', fontWeight: 700 }}>المسبحة والمواقيت</h1>
        <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
          مسبحة إلكترونية هادئة، ومواقيت الصلاة بتقويم أم القرى مع بوصلة القبلة الحية
        </p>
      </div>

      <div className="segmented-tabs" style={{ marginBottom: 18 }}>
        <button
          type="button"
          className={`segmented-tab ${subTab === 'misbaha' ? 'active' : ''}`}
          onClick={() => setSubTab('misbaha')}
        >
          المسبحة الإلكترونية
        </button>
        <button
          type="button"
          className={`segmented-tab ${subTab === 'prayers' ? 'active' : ''}`}
          onClick={() => setSubTab('prayers')}
        >
          مواقيت الصلاة والقبلة
        </button>
      </div>

      {subTab === 'misbaha' && (
        <div>
          <div className="chip-scroll" style={{ marginBottom: 12 }}>
            <button
              type="button"
              className="chip"
              onClick={() => setShowAddPhrase((v) => !v)}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: 'var(--emerald)' }}
            >
              <Plus size={14} /> ذكر مخصص
            </button>
            {allPhrases.map((p) => (
              <button
                key={p}
                type="button"
                className={`chip ${state.phrase === p ? 'active' : ''}`}
                onClick={() => persist({ ...state, phrase: p, count: 0 })}
              >
                {p}
              </button>
            ))}
          </div>

          {showAddPhrase && (
            <form onSubmit={handleAddCustomPhrase} style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
              <input
                type="text"
                className="search-input"
                style={{ paddingRight: 14 }}
                placeholder="اكتب الذكر الذي تريد التسبيح به..."
                value={newPhrase}
                onChange={(e) => setNewPhrase(e.target.value)}
              />
              <button type="submit" className="btn-primary">
                إضافة
              </button>
            </form>
          )}

          <div className="card" style={{ textAlign: 'center', padding: '22px 18px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <div style={{ display: 'flex', gap: 6 }}>
                {TARGET_OPTIONS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    className={`chip ${state.target === t ? 'active' : ''}`}
                    style={{ padding: '5px 11px', fontSize: '0.78rem' }}
                    onClick={() => persist({ ...state, target: t })}
                  >
                    {t === 0 ? 'مفتوح' : t}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: 36, height: 36 }}
                  onClick={() => persist({ ...state, soundOn: !state.soundOn })}
                  title={state.soundOn ? 'كتم الصوت' : 'تفعيل صوت النقر'}
                >
                  {state.soundOn ? <Volume2 size={16} /> : <VolumeX size={16} />}
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: 36, height: 36 }}
                  onClick={() => persist({ ...state, count: 0 })}
                  title="تصفير العداد الحالي"
                >
                  <RotateCcw size={16} />
                </button>
              </div>
            </div>

            <div
              style={{
                fontFamily: 'var(--font-serif)',
                fontSize: '1.55rem',
                fontWeight: 700,
                color: 'var(--ink-primary)',
                margin: '12px 0 4px',
                lineHeight: 1.7,
              }}
            >
              {state.phrase}
            </div>

            <div className="misbaha-stage">
              <button
                type="button"
                className="misbaha-orb"
                onClick={handleIncrement}
                aria-label="اضغط للتسبيح"
              >
                <svg
                  width="230"
                  height="230"
                  viewBox="0 0 230 230"
                  style={{ position: 'absolute', inset: 0, transform: 'rotate(-90deg)' }}
                >
                  <circle cx="115" cy="115" r={ringRadius} fill="none" stroke="var(--bg-subtle)" strokeWidth="7" />
                  <circle
                    cx="115"
                    cy="115"
                    r={ringRadius}
                    fill="none"
                    stroke={state.target > 0 && state.count >= state.target ? 'var(--gold)' : 'var(--emerald)'}
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    style={{ transition: 'stroke-dashoffset 0.18s ease, stroke 0.25s ease' }}
                  />
                </svg>
                <span className="misbaha-count">{state.count}</span>
                <span className="misbaha-target-hint">
                  {state.target > 0 ? `الهدف ${state.target} • اضغط للذكر` : 'اضغط للتسبيح'}
                </span>
              </button>
            </div>

            <div className="grid-2" style={{ marginTop: 6 }}>
              <div style={{ background: 'var(--bg-subtle)', borderRadius: 'var(--radius-md)', padding: '12px 14px' }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>تسبيحات اليوم</div>
                <div style={{ fontSize: '1.3rem', fontWeight: 700, color: 'var(--emerald)' }}>
                  {state.todayTotal.toLocaleString('ar-SA')}
                </div>
              </div>
              <div style={{ background: 'var(--bg-subtle)', borderRadius: 'var(--radius-md)', padding: '12px 14px' }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>الإجمالي الكلي</div>
                <div style={{ fontSize: '1.3rem', fontWeight: 700, color: 'var(--gold)' }}>
                  {state.allTimeTotal.toLocaleString('ar-SA')}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {subTab === 'prayers' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card">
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
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <MapPin size={18} color="var(--emerald)" />
                <div>
                  <div style={{ fontWeight: 700 }}>{prayerData?.cityName || city.nameAr}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                    {prayerData?.hijri.fullFormatted} • تقويم أم القرى
                  </div>
                </div>
              </div>

              <button type="button" className="btn-soft" onClick={onDetectLocation} disabled={isLocating}>
                <Navigation size={15} />
                <span>{isLocating ? 'جارٍ التحديد...' : 'موقعي التلقائي'}</span>
              </button>
            </div>

            <div className="chip-scroll">
              {ARAB_CITIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`chip ${city.id === c.id ? 'active' : ''}`}
                  onClick={() => onSelectCity(c)}
                >
                  {c.nameAr}
                </button>
              ))}
            </div>
          </div>

          {prayerData && (
            <div className="card" style={{ padding: 14 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {prayerRows.map((row) => {
                  const isNext = nextPrayer?.key === row.key;
                  return (
                    <div
                      key={row.key}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '13px 16px',
                        borderRadius: 'var(--radius-md)',
                        background: isNext ? 'var(--emerald-soft)' : 'transparent',
                        border: isNext ? '1px solid var(--emerald)' : '1px solid transparent',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span style={{ fontWeight: isNext ? 700 : 600, fontSize: '0.98rem' }}>{row.label}</span>
                        {isNext && <span className="live-tag">القادمة بعد {nextPrayer?.remainingFormatted}</span>}
                      </div>
                      <span
                        style={{
                          fontWeight: 700,
                          fontSize: '1rem',
                          fontVariantNumeric: 'tabular-nums',
                          direction: 'ltr',
                          color: isNext ? 'var(--emerald)' : 'var(--ink-primary)',
                        }}
                      >
                        {formatTime12Ar(prayerData.timings[row.key] || '')}
                      </span>
                    </div>
                  );
                })}
                {prayerData.timings.Lastthird && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '11px 16px',
                      borderTop: '1px solid var(--border-subtle)',
                      marginTop: 4,
                      color: 'var(--ink-secondary)',
                      fontSize: '0.88rem',
                    }}
                  >
                    <span>الثلث الأخير من الليل</span>
                    <span style={{ fontWeight: 600, direction: 'ltr' }}>
                      {formatTime12Ar(prayerData.timings.Lastthird)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Live Interactive Qibla Compass */}
          <div className="card" style={{ textAlign: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 6 }}>
              <Compass size={19} color="var(--gold)" />
              <h2 className="section-title" style={{ margin: 0 }}>بوصلة القبلة الحية</h2>
            </div>
            <p style={{ margin: '0 0 12px', fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
              زاوية القبلة من <strong>{city.nameAr}</strong>: <strong>{qiblaAngle}°</strong> من الشمال
              {deviceHeading !== null ? ` • اتجاهك الحالي ${deviceHeading}°` : ''}
            </p>

            {isAligned && (
              <div className="qibla-aligned-pill">
                <CheckCircle2 size={16} />
                <span>أنت باتجاه القبلة الشريفة</span>
              </div>
            )}

            {!isAligned && angularDiff !== null && (
              <div style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--gold)', marginBottom: 12 }}>
                {angularDiff > 0 ? 'أدر الجوال قليلاً لليمين ↻' : 'أدر الجوال قليلاً لليسار ↺'} (متبقي {Math.abs(Math.round(angularDiff))}°)
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'center', position: 'relative', marginBottom: 14 }}>
              <svg width="210" height="210" viewBox="0 0 210 210" aria-label={`بوصلة القبلة ${qiblaAngle} درجة`}>
                {/* Fixed top phone pointer indicator */}
                <polygon points="105,4 99,14 111,14" fill={isAligned ? 'var(--emerald)' : 'var(--ink-muted)'} />

                <g
                  className="qibla-compass-wrap"
                  style={{ transform: `rotate(${dialRotation}deg)`, transformOrigin: '105px 105px' }}
                >
                  <circle
                    cx="105"
                    cy="105"
                    r="86"
                    fill="var(--bg-subtle)"
                    stroke={isAligned ? 'var(--emerald)' : 'var(--border-strong)'}
                    strokeWidth={isAligned ? '3.5' : '2'}
                  />
                  <circle cx="105" cy="105" r="70" fill="none" stroke="var(--border-subtle)" strokeDasharray="3 5" />
                  <text x="105" y="34" textAnchor="middle" fill="#C94A38" fontSize="13" fontWeight="700">ش</text>
                  <text x="105" y="186" textAnchor="middle" fill="var(--ink-muted)" fontSize="12">ج</text>
                  <text x="181" y="109" textAnchor="middle" fill="var(--ink-muted)" fontSize="12">شر</text>
                  <text x="29" y="109" textAnchor="middle" fill="var(--ink-muted)" fontSize="12">غ</text>

                  {/* Kaaba / Qibla Needle */}
                  <g transform={`rotate(${qiblaAngle} 105 105)`}>
                    <line x1="105" y1="105" x2="105" y2="38" stroke="var(--emerald)" strokeWidth="4" strokeLinecap="round" />
                    <polygon points="105,28 96,46 114,46" fill="var(--gold)" />
                    <circle cx="105" cy="105" r="7" fill="var(--emerald)" />
                  </g>
                </g>
              </svg>
            </div>

            {!compassActive ? (
              <button type="button" className="btn-primary" onClick={() => void enableLiveCompass()}>
                <Compass size={16} />
                <span>تفعيل البوصلة الحية بحساس الجوال</span>
              </button>
            ) : (
              <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                {deviceHeading === null
                  ? 'حرّك الجوال بشكل أفقي لمعايرة البوصلة (تعمل على الجوالات المزودة بحساس مغناطيسي).'
                  : 'البوصلة الحية تعمل الآن — ضع الجوال بشكل أفقي لمحاذاة السهم الذهبي للأعلى.'}
              </div>
            )}

            {compassError && (
              <p style={{ margin: '10px 0 0', fontSize: '0.8rem', color: '#C94A38' }}>{compassError}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
