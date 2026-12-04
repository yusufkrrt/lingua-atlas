import type { CEFRLevel, LanguageOption } from './types';

export interface CEFRDescriptor {
  level: CEFRLevel;
  titleTr: string;
  shortDescTr: string;
  xpTarget: number;
}

export const CEFR_LEVELS: CEFRDescriptor[] = [
  {
    level: 'A0',
    titleTr: 'Sıfırdan Başlangıç',
    shortDescTr: 'Alfabe, temel selamlaşma, sesler ve ilk kelimeler',
    xpTarget: 150,
  },
  {
    level: 'A1',
    titleTr: 'Başlangıç',
    shortDescTr: 'Basit cümleler, kendini tanıtma ve günlük ifadeler',
    xpTarget: 400,
  },
  {
    level: 'A2',
    titleTr: 'Temel',
    shortDescTr: 'Alışveriş, seyahat, geçmiş/gelecek zaman ve kısa diyaloglar',
    xpTarget: 800,
  },
  {
    level: 'B1',
    titleTr: 'Orta',
    shortDescTr: 'Akıcı günlük konuşma, görüş bildirme ve bağlaçlı cümleler',
    xpTarget: 1500,
  },
  {
    level: 'B2',
    titleTr: 'Orta Üstü',
    shortDescTr: 'Soyut konular, iş iletişimi, deyimler ve nüanslı ifade',
    xpTarget: 2600,
  },
  {
    level: 'C1',
    titleTr: 'İleri',
    shortDescTr: 'Akademik ve profesyonel doğallık, karmaşık dil yapıları',
    xpTarget: 4500,
  },
];

export const CORE_LANGUAGES: LanguageOption[] = [
  {
    code: 'ru',
    nameTr: 'Rusça',
    nativeName: 'Русский',
    script: 'Kiril Alfabesi',
    speechLocale: 'ru-RU',
    featured: true,
    family: 'Slav Dilleri',
    starterGreeting: 'Привет, как дела?',
    starterGreetingTr: 'Merhaba, nasılsın?',
  },
  {
    code: 'en',
    nameTr: 'İngilizce',
    nativeName: 'English',
    script: 'Latin Alfabesi',
    speechLocale: 'en-US',
    featured: true,
    family: 'Cermen Dilleri',
    starterGreeting: 'Nice to meet you!',
    starterGreetingTr: 'Tanıştığımıza memnun oldum!',
  },
  {
    code: 'de',
    nameTr: 'Almanca',
    nativeName: 'Deutsch',
    script: 'Latin Alfabesi',
    speechLocale: 'de-DE',
    featured: true,
    family: 'Cermen Dilleri',
    starterGreeting: 'Guten Tag, wie geht es Ihnen?',
    starterGreetingTr: 'İyi günler, nasılsınız?',
  },
  {
    code: 'es',
    nameTr: 'İspanyolca',
    nativeName: 'Español',
    script: 'Latin Alfabesi',
    speechLocale: 'es-ES',
    featured: true,
    family: 'Romen Dilleri',
    starterGreeting: '¡Hola! ¿Cómo estás?',
    starterGreetingTr: 'Merhaba! Nasılsın?',
  },
  {
    code: 'fr',
    nameTr: 'Fransızca',
    nativeName: 'Français',
    script: 'Latin Alfabesi',
    speechLocale: 'fr-FR',
    featured: true,
    family: 'Romen Dilleri',
    starterGreeting: 'Bonjour, enchanté !',
    starterGreetingTr: 'Günaydın, memnun oldum!',
  },
];

export const EXPANDED_LANGUAGES: LanguageOption[] = [
  {
    code: 'it',
    nameTr: 'İtalyanca',
    nativeName: 'Italiano',
    script: 'Latin Alfabesi',
    speechLocale: 'it-IT',
    featured: false,
    family: 'Romen Dilleri',
    starterGreeting: 'Ciao, piacere di conoscerti!',
    starterGreetingTr: 'Selam, tanıştığımıza memnun oldum!',
  },
  {
    code: 'ja',
    nameTr: 'Japonca',
    nativeName: '日本語',
    script: 'Hiragana / Katakana / Kanji',
    speechLocale: 'ja-JP',
    featured: false,
    family: 'Japon Dilleri',
    starterGreeting: 'はじめまして',
    starterGreetingTr: 'Tanıştığımıza memnun oldum',
  },
  {
    code: 'ko',
    nameTr: 'Korece',
    nativeName: '한국어',
    script: 'Hangul Alfabesi',
    speechLocale: 'ko-KR',
    featured: false,
    family: 'Kore Dilleri',
    starterGreeting: '안녕하세요',
    starterGreetingTr: 'Merhaba',
  },
  {
    code: 'ar',
    nameTr: 'Arapça',
    nativeName: 'العربية',
    script: 'Arap Alfabesi',
    speechLocale: 'ar-SA',
    featured: false,
    family: 'Sami Dilleri',
    starterGreeting: 'مرحباً، كيف حالك؟',
    starterGreetingTr: 'Merhaba, nasılsın?',
  },
  {
    code: 'pt',
    nameTr: 'Portekizce',
    nativeName: 'Português',
    script: 'Latin Alfabesi',
    speechLocale: 'pt-BR',
    featured: false,
    family: 'Romen Dilleri',
    starterGreeting: 'Olá, tudo bem?',
    starterGreetingTr: 'Merhaba, her şey yolunda mı?',
  },
  {
    code: 'nl',
    nameTr: 'Hollandaca',
    nativeName: 'Nederlands',
    script: 'Latin Alfabesi',
    speechLocale: 'nl-NL',
    featured: false,
    family: 'Cermen Dilleri',
    starterGreeting: 'Goedendag, hoe gaat het?',
    starterGreetingTr: 'İyi günler, nasılsın?',
  },
  {
    code: 'zh',
    nameTr: 'Çince (Mandarin)',
    nativeName: '中文',
    script: 'Hanzi + Pinyin',
    speechLocale: 'zh-CN',
    featured: false,
    family: 'Çin-Tibet Dilleri',
    starterGreeting: '你好，很高兴认识你',
    starterGreetingTr: 'Merhaba, tanıştığımıza sevindim',
  },
  {
    code: 'sv',
    nameTr: 'İsveççe',
    nativeName: 'Svenska',
    script: 'Latin Alfabesi',
    speechLocale: 'sv-SE',
    featured: false,
    family: 'Kuzey Cermen',
    starterGreeting: 'Hej, hur mår du?',
    starterGreetingTr: 'Merhaba, nasılsın?',
  },
  {
    code: 'el',
    nameTr: 'Yunanca',
    nativeName: 'Ελληνικά',
    script: 'Yunan Alfabesi',
    speechLocale: 'el-GR',
    featured: false,
    family: 'Helenik',
    starterGreeting: 'Γεια σου, τι κάνεις;',
    starterGreetingTr: 'Merhaba, ne haber?',
  },
  {
    code: 'pl',
    nameTr: 'Lehçe',
    nativeName: 'Polski',
    script: 'Latin Alfabesi',
    speechLocale: 'pl-PL',
    featured: false,
    family: 'Slav Dilleri',
    starterGreeting: 'Cześć, jak się masz?',
    starterGreetingTr: 'Selam, nasılsın?',
  },
];

export const ALL_PRESET_LANGUAGES: LanguageOption[] = [
  ...CORE_LANGUAGES,
  ...EXPANDED_LANGUAGES,
];

export const PRACTICE_TOPICS: Array<{ id: string; labelTr: string; focusTr: string }> = [
  {
    id: 'everyday',
    labelTr: 'Günlük Konuşma',
    focusTr: 'Selamlaşma, tanışma, günlük rutinler ve doğal diyaloglar',
  },
  {
    id: 'foundations',
    labelTr: 'Temel Kelimeler & Telaffuz',
    focusTr: 'En sık kullanılan kelimeler, sayılar, renkler ve temel kalıplar',
  },
  {
    id: 'travel',
    labelTr: 'Seyahat & Ulaşım',
    focusTr: 'Havalimanı, otel, yön tarifi, restoran ve bilet alma',
  },
  {
    id: 'work',
    labelTr: 'İş & Kariyer',
    focusTr: 'Toplantılar, e-posta, mülakat ve profesyonel iletişim',
  },
  {
    id: 'grammar',
    labelTr: 'Dilbilgisi & Cümle Yapısı',
    focusTr: 'Fiil çekimleri, zamanlar, ismin halleri ve bağlaçlar',
  },
  {
    id: 'culture',
    labelTr: 'Kültür & Günlük Yaşam',
    focusTr: 'Alışveriş, hobiler, yerel ifadeler ve sosyal yaşam',
  },
];

export function getLanguageByCode(
  code: string,
  customLanguages: LanguageOption[] = []
): LanguageOption {
  const found =
    ALL_PRESET_LANGUAGES.find((l) => l.code === code) ||
    customLanguages.find((l) => l.code === code);
  if (found) return found;
  return CORE_LANGUAGES[0];
}

export function getCEFRDescriptor(level: CEFRLevel): CEFRDescriptor {
  return CEFR_LEVELS.find((d) => d.level === level) || CEFR_LEVELS[0];
}
