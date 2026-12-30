import azkarSabah from './azkar_sabah.json';
import azkarMassa from './azkar_massa.json';
import azkarPrayer from './azkar_prayer.json';
import hisnMuslimRaw from './hisn_muslim.json';
import type { AdhkarCollection } from '../types';

interface MuslimKitFile {
  title: string;
  content: Array<{ zekr: string; repeat: number; bless: string }>;
}

interface HisnRawCategory {
  id: number;
  category: string;
  array: Array<{ id: number; text: string; count: number; audio?: string }>;
}

const AUDIO_BASE = 'https://raw.githubusercontent.com/rn0x/Adhkar-json/main';

function mapMuslimKit(
  id: string,
  subtitle: string,
  iconKey: AdhkarCollection['iconKey'],
  raw: MuslimKitFile
): AdhkarCollection {
  return {
    id,
    title: raw.title,
    subtitle,
    featured: true,
    iconKey,
    items: raw.content.map((item, idx) => ({
      id: `${id}-${idx}`,
      text: item.zekr,
      count: Number(item.repeat) || 1,
      bless: item.bless || undefined,
    })),
  };
}

export function getAllAdhkarCollections(): {
  featured: AdhkarCollection[];
  hisn: AdhkarCollection[];
} {
  const hisnRaw = hisnMuslimRaw as HisnRawCategory[];
  const sleepCategory = hisnRaw.find((c) => c.category.includes('أذكار النوم'));

  const featured: AdhkarCollection[] = [
    mapMuslimKit('sabah', 'تُقال بعد الفجر حتى الشروق', 'sun', azkarSabah as MuslimKitFile),
    mapMuslimKit('massa', 'تُقال بعد العصر حتى الغروب', 'moon', azkarMassa as MuslimKitFile),
    mapMuslimKit('after-prayer', 'الأذكار المشروعة بعد السلام', 'prayer', azkarPrayer as MuslimKitFile),
    ...(sleepCategory
      ? [
          {
            id: 'sleep',
            title: 'أذكار النوم',
            subtitle: 'حصنك وسكينتك قبل النوم',
            featured: true,
            iconKey: 'bed' as const,
            items: sleepCategory.array.map((item) => ({
              id: `sleep-${item.id}`,
              text: item.text,
              count: Number(item.count) || 1,
              audioUrl: item.audio ? `${AUDIO_BASE}${item.audio}` : undefined,
            })),
          },
        ]
      : []),
  ];

  const hisn: AdhkarCollection[] = hisnRaw
    .filter((cat) => !cat.category.includes('أذكار الصباح والمساء') && !cat.category.includes('أذكار النوم'))
    .map((cat) => ({
      id: `hisn-${cat.id}`,
      title: cat.category,
      iconKey: 'book',
      items: cat.array.map((item) => ({
        id: `hisn-${cat.id}-${item.id}`,
        text: item.text,
        count: Number(item.count) || 1,
        audioUrl: item.audio ? `${AUDIO_BASE}${item.audio}` : undefined,
      })),
    }));

  return { featured, hisn };
}
