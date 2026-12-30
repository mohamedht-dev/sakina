import type { RadioStation, Reciter } from '../types';

const FULL_SURAH_LIST = Array.from({ length: 114 }, (_, i) => i + 1).join(',');

export const FEATURED_RECITER_IDS = [
  102, // ماهر المعيقلي
  92,  // ياسر الدوسري
  123, // مشاري العفاسي
  86,  // ناصر القطامي
  54,  // عبدالرحمن السديس
  31,  // سعود الشريم
  30,  // سعد الغامدي
  112, // محمد صديق المنشاوي
  118, // محمود خليل الحصري
  51,  // عبدالباسط عبدالصمد
  20,  // خالد الجليل
  81,  // فارس عباد
  12,  // إدريس أبكر
  254, // بدر التركي
];

export const FALLBACK_RECITERS: Reciter[] = [
  {
    id: 102,
    name: 'ماهر المعيقلي',
    letter: 'م',
    moshaf: [
      {
        id: 1021,
        name: 'حفص عن عاصم - مرتل',
        rewaya_id: 1,
        server: 'https://cdn.mp3quran.net/audio/maher-muaiqly/r3/',
        surah_total: 114,
        moshaf_type: 11,
        surah_list: FULL_SURAH_LIST,
      },
    ],
  },
  {
    id: 92,
    name: 'ياسر الدوسري',
    letter: 'ي',
    moshaf: [
      {
        id: 921,
        name: 'حفص عن عاصم - مرتل',
        rewaya_id: 1,
        server: 'https://cdn.mp3quran.net/audio/yasser-dosari/r1/',
        surah_total: 114,
        moshaf_type: 11,
        surah_list: FULL_SURAH_LIST,
      },
    ],
  },
  {
    id: 123,
    name: 'مشاري العفاسي',
    letter: 'م',
    moshaf: [
      {
        id: 1231,
        name: 'حفص عن عاصم - مرتل',
        rewaya_id: 1,
        server: 'https://cdn.mp3quran.net/audio/mishary-alafasy/r2/',
        surah_total: 114,
        moshaf_type: 11,
        surah_list: FULL_SURAH_LIST,
      },
    ],
  },
  {
    id: 86,
    name: 'ناصر القطامي',
    letter: 'ن',
    moshaf: [
      {
        id: 861,
        name: 'حفص عن عاصم - مرتل',
        rewaya_id: 1,
        server: 'https://cdn.mp3quran.net/audio/nasser-qatami/r1/',
        surah_total: 114,
        moshaf_type: 11,
        surah_list: FULL_SURAH_LIST,
      },
    ],
  },
  {
    id: 54,
    name: 'عبدالرحمن السديس',
    letter: 'ع',
    moshaf: [
      {
        id: 541,
        name: 'حفص عن عاصم - مرتل',
        rewaya_id: 1,
        server: 'https://cdn.mp3quran.net/audio/abdulrahman-sudais/r1/',
        surah_total: 114,
        moshaf_type: 11,
        surah_list: FULL_SURAH_LIST,
      },
    ],
  },
  {
    id: 31,
    name: 'سعود الشريم',
    letter: 'س',
    moshaf: [
      {
        id: 311,
        name: 'حفص عن عاصم - مرتل',
        rewaya_id: 1,
        server: 'https://cdn.mp3quran.net/audio/saud-shuraim/r1/',
        surah_total: 114,
        moshaf_type: 11,
        surah_list: FULL_SURAH_LIST,
      },
    ],
  },
  {
    id: 30,
    name: 'سعد الغامدي',
    letter: 'س',
    moshaf: [
      {
        id: 301,
        name: 'حفص عن عاصم - مرتل',
        rewaya_id: 1,
        server: 'https://cdn.mp3quran.net/audio/saad-ghamdi/r1/',
        surah_total: 114,
        moshaf_type: 11,
        surah_list: FULL_SURAH_LIST,
      },
    ],
  },
  {
    id: 112,
    name: 'محمد صديق المنشاوي',
    letter: 'م',
    moshaf: [
      {
        id: 1121,
        name: 'حفص عن عاصم - مرتل',
        rewaya_id: 1,
        server: 'https://cdn.mp3quran.net/audio/muhammad-minshawi/r4/',
        surah_total: 114,
        moshaf_type: 11,
        surah_list: FULL_SURAH_LIST,
      },
    ],
  },
  {
    id: 118,
    name: 'محمود خليل الحصري',
    letter: 'م',
    moshaf: [
      {
        id: 1181,
        name: 'حفص عن عاصم - مرتل',
        rewaya_id: 1,
        server: 'https://cdn.mp3quran.net/audio/mahmoud-husary/r6/',
        surah_total: 114,
        moshaf_type: 11,
        surah_list: FULL_SURAH_LIST,
      },
    ],
  },
  {
    id: 51,
    name: 'عبدالباسط عبدالصمد',
    letter: 'ع',
    moshaf: [
      {
        id: 511,
        name: 'حفص عن عاصم - مجود',
        rewaya_id: 1,
        server: 'https://cdn.mp3quran.net/audio/abdulbasit-abdulsamad/r3/',
        surah_total: 114,
        moshaf_type: 11,
        surah_list: FULL_SURAH_LIST,
      },
    ],
  },
  {
    id: 20,
    name: 'خالد الجليل',
    letter: 'خ',
    moshaf: [
      {
        id: 201,
        name: 'حفص عن عاصم - مرتل',
        rewaya_id: 1,
        server: 'https://cdn.mp3quran.net/audio/khalid-jalil/r1/',
        surah_total: 114,
        moshaf_type: 11,
        surah_list: FULL_SURAH_LIST,
      },
    ],
  },
  {
    id: 81,
    name: 'فارس عباد',
    letter: 'ف',
    moshaf: [
      {
        id: 811,
        name: 'حفص عن عاصم - مرتل',
        rewaya_id: 1,
        server: 'https://cdn.mp3quran.net/audio/fares-abbad/r1/',
        surah_total: 114,
        moshaf_type: 11,
        surah_list: FULL_SURAH_LIST,
      },
    ],
  },
  {
    id: 12,
    name: 'إدريس أبكر',
    letter: 'إ',
    moshaf: [
      {
        id: 121,
        name: 'حفص عن عاصم - مرتل',
        rewaya_id: 1,
        server: 'https://cdn.mp3quran.net/audio/idrees-abkar/r1/',
        surah_total: 114,
        moshaf_type: 11,
        surah_list: FULL_SURAH_LIST,
      },
    ],
  },
  {
    id: 254,
    name: 'بدر التركي',
    letter: 'ب',
    moshaf: [
      {
        id: 2541,
        name: 'حفص عن عاصم - مرتل',
        rewaya_id: 1,
        server: 'https://cdn.mp3quran.net/audio/badr-turki/r1/',
        surah_total: 114,
        moshaf_type: 11,
        surah_list: FULL_SURAH_LIST,
      },
    ],
  },
];

export const FALLBACK_RADIOS: RadioStation[] = [
  { id: 101, name: 'إذاعة ماهر المعيقلي', url: 'https://backup.qurango.net/radio/maher' },
  { id: 102, name: 'إذاعة مشاري العفاسي', url: 'https://backup.qurango.net/radio/mishary_alafasi' },
  { id: 103, name: 'إذاعة ياسر الدوسري', url: 'https://backup.qurango.net/radio/yasser_aldosari' },
  { id: 104, name: 'إذاعة عبدالرحمن السديس', url: 'https://backup.qurango.net/radio/abdulrahman_alsudaes' },
  { id: 105, name: 'إذاعة ناصر القطامي', url: 'https://backup.qurango.net/radio/nasser_alqatami' },
  { id: 106, name: 'إذاعة سعد الغامدي', url: 'https://backup.qurango.net/radio/saad_alghamdi' },
];
