import suwarData from '../data/suwar.json';
import riwayatData from '../data/riwayat.json';
import { FALLBACK_RADIOS, FALLBACK_RECITERS } from '../data/fallbackReciters';
import type {
  CityOption,
  PrayerDataResponse,
  PrayerTimings,
  RadioStation,
  Reciter,
  Riwaya,
  SearchMatch,
  SurahMeta,
  SurahTextData,
} from '../types';

export const SUWAR_LIST: SurahMeta[] = (suwarData as { suwar: SurahMeta[] }).suwar;
export const RIWAYAT_LIST: Riwaya[] = (riwayatData as { riwayat: Riwaya[] }).riwayat;

export function normalizeArabic(input: string): string {
  return input
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function buildSurahAudioUrl(server: string, surahId: number): string {
  const base = server.endsWith('/') ? server : `${server}/`;
  return `${base}${String(surahId).padStart(3, '0')}.mp3`;
}

export function getSurahById(surahId: number): SurahMeta | undefined {
  return SUWAR_LIST.find((s) => s.id === surahId);
}

function readCache<T>(key: string, maxAgeMs: number): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { ts: number; data: T };
    if (Date.now() - parsed.ts > maxAgeMs) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

function writeCache<T>(key: string, data: T): void {
  try {
    localStorage.setItem(key, JSON.stringify({ ts: Date.now(), data }));
  } catch {
    // Ignore quota errors
  }
}

export async function fetchReciters(): Promise<Reciter[]> {
  const cacheKey = 'sakina_reciters_v3';
  const cached = readCache<Reciter[]>(cacheKey, 1000 * 60 * 60 * 24);
  if (cached && cached.length > 20) return cached;

  try {
    const res = await fetch('https://www.mp3quran.net/api/v3/reciters?language=ar');
    if (!res.ok) throw new Error('Reciters fetch failed');
    const json = (await res.json()) as { reciters?: Reciter[] };
    if (json.reciters && json.reciters.length > 0) {
      writeCache(cacheKey, json.reciters);
      return json.reciters;
    }
  } catch {
    // Fallback to curated list
  }
  return FALLBACK_RECITERS;
}

export async function fetchRadios(): Promise<RadioStation[]> {
  const cacheKey = 'sakina_radios_v3';
  const cached = readCache<RadioStation[]>(cacheKey, 1000 * 60 * 60 * 24);
  if (cached && cached.length > 10) return cached;

  try {
    const res = await fetch('https://www.mp3quran.net/api/v3/radios?language=ar');
    if (!res.ok) throw new Error('Radios fetch failed');
    const json = (await res.json()) as { radios?: RadioStation[] };
    if (json.radios && json.radios.length > 0) {
      writeCache(cacheKey, json.radios);
      return json.radios;
    }
  } catch {
    // Fallback
  }
  return FALLBACK_RADIOS;
}

export async function fetchSurahWithTafsir(surahId: number): Promise<SurahTextData> {
  const cacheKey = `sakina_surah_${surahId}_v1`;
  const cached = readCache<SurahTextData>(cacheKey, 1000 * 60 * 60 * 24 * 30);
  if (cached) return cached;

  const res = await fetch(
    `https://api.alquran.cloud/v1/surah/${surahId}/editions/quran-uthmani,ar.muyassar`
  );
  if (!res.ok) throw new Error('تعذّر تحميل نص السورة، تحقق من الاتصال بالإنترنت');
  const json = await res.json();
  const uthmani = json.data?.[0];
  const muyassar = json.data?.[1];

  if (!uthmani || !uthmani.ayahs) {
    throw new Error('بيانات السورة غير مكتملة');
  }

  const BISMILLAH_PREFIX = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ ';

  const data: SurahTextData = {
    surahId,
    name: uthmani.name,
    revelationType: uthmani.revelationType,
    numberOfAyahs: uthmani.numberOfAyahs,
    ayahs: uthmani.ayahs.map((a: any, idx: number) => {
      let cleanText: string = String(a.text || '').replace(/^\uFEFF/, '');
      if (surahId !== 1 && surahId !== 9 && a.numberInSurah === 1 && cleanText.startsWith(BISMILLAH_PREFIX)) {
        cleanText = cleanText.slice(BISMILLAH_PREFIX.length).trim();
      }
      return {
        number: a.number,
        numberInSurah: a.numberInSurah,
        text: cleanText,
        tafsir: muyassar?.ayahs?.[idx]?.text || '',
        juz: a.juz,
        page: a.page,
        sajda: a.sajda,
      };
    }),
  };

  writeCache(cacheKey, data);
  return data;
}

export async function searchQuranVerses(query: string): Promise<SearchMatch[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];
  const res = await fetch(
    `https://api.alquran.cloud/v1/search/${encodeURIComponent(trimmed)}/all/quran-simple-clean`
  );
  if (!res.ok) return [];
  const json = await res.json();
  const matches = json.data?.matches || [];
  return matches.slice(0, 40).map((m: any) => ({
    surahNumber: m.surah?.number,
    surahName: m.surah?.name,
    numberInSurah: m.numberInSurah,
    text: m.text,
  }));
}

function cleanTime(t: string): string {
  return String(t || '00:00').split(' ')[0];
}

function parseAladhanPayload(json: any, cityName: string): PrayerDataResponse {
  const d = json.data;
  const raw = d.timings;
  const timings: PrayerTimings = {
    Fajr: cleanTime(raw.Fajr),
    Sunrise: cleanTime(raw.Sunrise),
    Dhuhr: cleanTime(raw.Dhuhr),
    Asr: cleanTime(raw.Asr),
    Maghrib: cleanTime(raw.Maghrib),
    Isha: cleanTime(raw.Isha),
    Lastthird: raw.Lastthird ? cleanTime(raw.Lastthird) : undefined,
  };
  const h = d.date.hijri;
  const hijri = {
    day: h.day,
    monthAr: h.month?.ar || '',
    year: h.year,
    weekdayAr: h.weekday?.ar || '',
    fullFormatted: `${h.weekday?.ar || ''} ${h.day} ${h.month?.ar || ''} ${h.year} هـ`,
  };
  const gregorianFormatted = new Intl.DateTimeFormat('ar-SA', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  return { timings, hijri, gregorianFormatted, cityName };
}

export async function fetchPrayerTimesForCity(city: CityOption): Promise<PrayerDataResponse> {
  const todayKey = new Date().toISOString().slice(0, 10);
  const cacheKey = `sakina_prayers_${city.id}_${todayKey}`;
  const cached = readCache<PrayerDataResponse>(cacheKey, 1000 * 60 * 60 * 12);
  if (cached) return cached;

  try {
    const res = await fetch(
      `https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(city.cityEn)}&country=${encodeURIComponent(city.countryCode)}&method=4`
    );
    if (!res.ok) throw new Error('Aladhan error');
    const json = await res.json();
    const parsed = parseAladhanPayload(json, city.nameAr);
    writeCache(cacheKey, parsed);
    return parsed;
  } catch {
    return buildFallbackPrayerData(city.nameAr);
  }
}

export async function fetchPrayerTimesByCoords(
  lat: number,
  lng: number,
  label = 'موقعك الحالي'
): Promise<PrayerDataResponse> {
  try {
    const res = await fetch(
      `https://api.aladhan.com/v1/timings?latitude=${lat}&longitude=${lng}&method=4`
    );
    if (!res.ok) throw new Error('Aladhan geo error');
    const json = await res.json();
    return parseAladhanPayload(json, label);
  } catch {
    return buildFallbackPrayerData(label);
  }
}

function buildFallbackPrayerData(cityName: string): PrayerDataResponse {
  const now = new Date();
  let hijriFormatted = '';
  try {
    hijriFormatted = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(now);
  } catch {
    hijriFormatted = 'التقويم الهجري';
  }
  const gregorianFormatted = new Intl.DateTimeFormat('ar-SA', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(now);

  return {
    timings: {
      Fajr: '05:13',
      Sunrise: '06:37',
      Dhuhr: '11:56',
      Asr: '14:55',
      Maghrib: '17:15',
      Isha: '18:45',
      Lastthird: '02:09',
    },
    hijri: {
      day: '',
      monthAr: '',
      year: '',
      weekdayAr: '',
      fullFormatted: hijriFormatted,
    },
    gregorianFormatted,
    cityName,
  };
}

export function formatTime12Ar(time24: string): string {
  const [hStr, mStr] = cleanTime(time24).split(':');
  const h = parseInt(hStr, 10);
  const m = parseInt(mStr, 10);
  if (Number.isNaN(h) || Number.isNaN(m)) return time24;
  const suffix = h >= 12 ? 'م' : 'ص';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export interface NextPrayerInfo {
  key: keyof PrayerTimings;
  nameAr: string;
  time24: string;
  remainingFormatted: string;
}

const PRAYER_ORDER: Array<{ key: keyof PrayerTimings; nameAr: string }> = [
  { key: 'Fajr', nameAr: 'الفجر' },
  { key: 'Sunrise', nameAr: 'الشروق' },
  { key: 'Dhuhr', nameAr: 'الظهر' },
  { key: 'Asr', nameAr: 'العصر' },
  { key: 'Maghrib', nameAr: 'المغرب' },
  { key: 'Isha', nameAr: 'العشاء' },
];

export function computeNextPrayer(timings: PrayerTimings, now: Date): NextPrayerInfo {
  const nowSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();

  for (const p of PRAYER_ORDER) {
    const val = timings[p.key];
    if (!val) continue;
    const [h, m] = cleanTime(val).split(':').map(Number);
    const pSec = h * 3600 + m * 60;
    if (pSec > nowSec) {
      return {
        key: p.key,
        nameAr: p.nameAr,
        time24: val,
        remainingFormatted: formatCountdown(pSec - nowSec),
      };
    }
  }

  // Next is tomorrow's Fajr
  const [fh, fm] = cleanTime(timings.Fajr).split(':').map(Number);
  const tomorrowFajrSec = 24 * 3600 + fh * 3600 + fm * 60;
  return {
    key: 'Fajr',
    nameAr: 'الفجر',
    time24: timings.Fajr,
    remainingFormatted: formatCountdown(tomorrowFajrSec - nowSec),
  };
}

function formatCountdown(diffSeconds: number): string {
  const clamped = Math.max(0, diffSeconds);
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function calculateQiblaAngle(lat: number, lng: number): number {
  const kaabaLat = (21.422487 * Math.PI) / 180;
  const kaabaLng = (39.826206 * Math.PI) / 180;
  const userLat = (lat * Math.PI) / 180;
  const userLng = (lng * Math.PI) / 180;

  const dLng = kaabaLng - userLng;
  const y = Math.sin(dLng);
  const x = Math.cos(userLat) * Math.tan(kaabaLat) - Math.sin(userLat) * Math.cos(dLng);
  const bearing = (Math.atan2(y, x) * 180) / Math.PI;
  return Math.round((bearing + 360) % 360);
}
