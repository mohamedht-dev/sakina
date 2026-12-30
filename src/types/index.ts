export type TabId = 'home' | 'audio' | 'mushaf' | 'adhkar' | 'tools';

export interface Moshaf {
  id: number;
  name: string;
  rewaya_id?: number;
  server: string;
  surah_total: number;
  moshaf_type: number;
  surah_list: string;
}

export interface Reciter {
  id: number;
  name: string;
  letter: string;
  date?: string;
  moshaf: Moshaf[];
}

export interface SurahMeta {
  id: number;
  name: string;
  start_page: number;
  end_page: number;
  makkia: number;
  type: number;
}

export interface Riwaya {
  id: number;
  name: string;
}

export interface RadioStation {
  id: number;
  name: string;
  url: string;
  recent_date?: string;
}

export interface AyahItem {
  number: number;
  numberInSurah: number;
  text: string;
  tafsir?: string;
  juz: number;
  page: number;
  sajda?: boolean | object;
}

export interface SurahTextData {
  surahId: number;
  name: string;
  revelationType: string;
  numberOfAyahs: number;
  ayahs: AyahItem[];
}

export interface AyahBookmark {
  surahId: number;
  surahName: string;
  ayahNumberInSurah: number;
  text: string;
  savedAt: string;
}

export interface SearchMatch {
  surahNumber: number;
  surahName: string;
  numberInSurah: number;
  text: string;
}

export interface AdhkarEntry {
  id: string;
  text: string;
  count: number;
  bless?: string;
  audioUrl?: string;
}

export interface AdhkarCollection {
  id: string;
  title: string;
  subtitle?: string;
  featured?: boolean;
  iconKey?: 'sun' | 'moon' | 'prayer' | 'bed' | 'book';
  items: AdhkarEntry[];
}

export interface CityOption {
  id: string;
  nameAr: string;
  countryAr: string;
  cityEn: string;
  countryCode: string;
  lat: number;
  lng: number;
}

export interface PrayerTimings {
  Fajr: string;
  Sunrise: string;
  Dhuhr: string;
  Asr: string;
  Maghrib: string;
  Isha: string;
  Lastthird?: string;
}

export interface HijriDateInfo {
  day: string;
  monthAr: string;
  year: string;
  weekdayAr: string;
  fullFormatted: string;
}

export interface PrayerDataResponse {
  timings: PrayerTimings;
  hijri: HijriDateInfo;
  gregorianFormatted: string;
  cityName: string;
}

export type RepeatMode = 'none' | 'surah' | 'next';

export interface ActiveTrack {
  type: 'surah' | 'radio';
  title: string;
  subtitle: string;
  url: string;
  surahId?: number;
  reciterId?: number;
  reciterName?: string;
  moshafId?: number;
  moshafName?: string;
  server?: string;
  availableSurahs?: number[];
  radioId?: number;
}
