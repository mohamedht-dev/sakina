import type { CityOption } from '../types';

export const ARAB_CITIES: CityOption[] = [
  { id: 'riyadh', nameAr: 'الرياض', countryAr: 'السعودية', cityEn: 'Riyadh', countryCode: 'SA', lat: 24.7136, lng: 46.6753 },
  { id: 'makkah', nameAr: 'مكة المكرمة', countryAr: 'السعودية', cityEn: 'Makkah', countryCode: 'SA', lat: 21.4225, lng: 39.8262 },
  { id: 'madinah', nameAr: 'المدينة المنورة', countryAr: 'السعودية', cityEn: 'Madinah', countryCode: 'SA', lat: 24.4672, lng: 39.6111 },
  { id: 'jeddah', nameAr: 'جدة', countryAr: 'السعودية', cityEn: 'Jeddah', countryCode: 'SA', lat: 21.4858, lng: 39.1925 },
  { id: 'dammam', nameAr: 'الدمام', countryAr: 'السعودية', cityEn: 'Dammam', countryCode: 'SA', lat: 26.4207, lng: 50.0888 },
  { id: 'abha', nameAr: 'أبها', countryAr: 'السعودية', cityEn: 'Abha', countryCode: 'SA', lat: 18.2164, lng: 42.5053 },
  { id: 'taif', nameAr: 'الطائف', countryAr: 'السعودية', cityEn: 'Taif', countryCode: 'SA', lat: 21.2703, lng: 40.4158 },
  { id: 'tabuk', nameAr: 'تبوك', countryAr: 'السعودية', cityEn: 'Tabuk', countryCode: 'SA', lat: 28.3838, lng: 36.555 },
  { id: 'buraidah', nameAr: 'بريدة', countryAr: 'السعودية', cityEn: 'Buraidah', countryCode: 'SA', lat: 26.326, lng: 43.975 },
  { id: 'hail', nameAr: 'حائل', countryAr: 'السعودية', cityEn: 'Hail', countryCode: 'SA', lat: 27.5114, lng: 41.7208 },
  { id: 'dubai', nameAr: 'دبي', countryAr: 'الإمارات', cityEn: 'Dubai', countryCode: 'AE', lat: 25.2048, lng: 55.2708 },
  { id: 'kuwait', nameAr: 'الكويت', countryAr: 'الكويت', cityEn: 'Kuwait City', countryCode: 'KW', lat: 29.3759, lng: 47.9774 },
  { id: 'doha', nameAr: 'الدوحة', countryAr: 'قطر', cityEn: 'Doha', countryCode: 'QA', lat: 25.2854, lng: 51.531 },
  { id: 'manama', nameAr: 'المنامة', countryAr: 'البحرين', cityEn: 'Manama', countryCode: 'BH', lat: 26.2285, lng: 50.586 },
  { id: 'muscat', nameAr: 'مسقط', countryAr: 'عُمان', cityEn: 'Muscat', countryCode: 'OM', lat: 23.588, lng: 58.3829 },
  { id: 'cairo', nameAr: 'القاهرة', countryAr: 'مصر', cityEn: 'Cairo', countryCode: 'EG', lat: 30.0444, lng: 31.2357 },
  { id: 'amman', nameAr: 'عمّان', countryAr: 'الأردن', cityEn: 'Amman', countryCode: 'JO', lat: 31.9454, lng: 35.9284 },
  { id: 'rabat', nameAr: 'الرباط', countryAr: 'المغرب', cityEn: 'Rabat', countryCode: 'MA', lat: 34.0209, lng: -6.8416 },
  { id: 'istanbul', nameAr: 'إسطنبول', countryAr: 'تركيا', cityEn: 'Istanbul', countryCode: 'TR', lat: 41.0082, lng: 28.9784 },
  { id: 'london', nameAr: 'لندن', countryAr: 'بريطانيا', cityEn: 'London', countryCode: 'GB', lat: 51.5074, lng: -0.1278 },
];

export const DEFAULT_CITY = ARAB_CITIES[0]; // الرياض
