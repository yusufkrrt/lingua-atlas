'use client';

import { GoogleGenAI, Type, type GenerateContentConfig } from '@google/genai';
import type {
  CEFRLevel,
  PlacementQuestion,
  PracticeExercise,
  TranslationEvaluation,
} from '@/lib/types';

const API_KEY_STORAGE_KEY = 'linguaatlas_gemini_api_key_v1';
export const API_KEY_CHANGED_EVENT = 'linguaatlas:apikey-changed';

/**
 * Lowest-token-cost Gemini models:
 * - gemini-2.5-flash-lite: ultra-fast, lowest cost, zero thinking token overhead by default.
 * - gemini-3.1-flash-lite: lightweight fallback if primary is busy/unavailable.
 */
export const GEMINI_LITE_MODEL = 'gemini-2.5-flash-lite';
export const GEMINI_FALLBACK_MODEL = 'gemini-3.1-flash-lite';

export class MissingApiKeyError extends Error {
  constructor() {
    super(
      'Gemini API anahtarı henüz girilmemiş. Lütfen sağ üstteki "AI Anahtarı" butonundan kendi anahtarınızı ekleyin.'
    );
    this.name = 'MissingApiKeyError';
  }
}

export function getUserCustomGeminiApiKey(): string {
  if (typeof window !== 'undefined') {
    try {
      const saved = window.localStorage.getItem(API_KEY_STORAGE_KEY)?.trim();
      if (saved) return saved;
    } catch {
      // ignore storage errors
    }
  }
  return '';
}

export function hasDefaultSiteApiKey(): boolean {
  const envKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY?.trim() || '';
  return Boolean(envKey && envKey !== 'MY_GEMINI_API_KEY');
}

export function getStoredGeminiApiKey(): string {
  const custom = getUserCustomGeminiApiKey();
  if (custom) return custom;
  const envKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY?.trim() || '';
  if (envKey && envKey !== 'MY_GEMINI_API_KEY') return envKey;
  return '';
}

export function setStoredGeminiApiKey(apiKey: string): void {
  if (typeof window === 'undefined') return;
  const trimmed = apiKey.trim();
  try {
    if (trimmed) {
      window.localStorage.setItem(API_KEY_STORAGE_KEY, trimmed);
    } else {
      window.localStorage.removeItem(API_KEY_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
  cachedKey = '';
  cachedClient = null;
  window.dispatchEvent(new Event(API_KEY_CHANGED_EVENT));
}

export function hasGeminiApiKey(): boolean {
  return Boolean(getStoredGeminiApiKey());
}

let cachedKey = '';
let cachedClient: GoogleGenAI | null = null;
let primaryCooldownUntil = 0;

function getClient(): GoogleGenAI {
  const apiKey = getStoredGeminiApiKey();
  if (!apiKey) {
    throw new MissingApiKeyError();
  }
  if (!cachedClient || cachedKey !== apiKey) {
    cachedKey = apiKey;
    cachedClient = new GoogleGenAI({ apiKey });
  }
  return cachedClient;
}

function isTransientOrModelError(error: unknown): boolean {
  const raw = error instanceof Error ? error.message : String(error);
  return (
    raw.includes('503') ||
    raw.includes('UNAVAILABLE') ||
    raw.includes('high demand') ||
    raw.includes('overloaded') ||
    raw.includes('RESOURCE_EXHAUSTED') ||
    raw.includes('429') ||
    raw.includes('404') ||
    raw.includes('NOT_FOUND') ||
    raw.includes('GEMINI_TIMEOUT')
  );
}

export function formatGeminiClientError(error: unknown): string {
  if (error instanceof MissingApiKeyError) {
    return error.message;
  }
  const raw = error instanceof Error ? error.message : String(error);
  if (raw.includes('GEMINI_TIMEOUT')) {
    return 'Yapay zeka yanıtı beklenenden uzun sürdü. Lütfen birkaç saniye sonra tekrar deneyin.';
  }
  if (raw.includes('503') || raw.includes('UNAVAILABLE') || raw.includes('high demand')) {
    return 'Yapay zeka servisi şu anda yoğun. Lütfen birkaç saniye sonra tekrar deneyin.';
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return 'API istek kotasına ulaşıldı. Lütfen birkaç saniye bekleyip tekrar deneyin.';
  }
  if (
    raw.includes('API_KEY_INVALID') ||
    raw.includes('PERMISSION_DENIED') ||
    raw.includes('401') ||
    raw.includes('403')
  ) {
    return 'API anahtarı doğrulanamadı veya yetkisiz. Lütfen AI Anahtarı ayarından anahtarınızı kontrol edin.';
  }
  return `Yapay zeka isteği başarısız oldu: ${raw.slice(0, 180)}`;
}

async function callModelWithTimeout(
  model: string,
  contents: string,
  config: GenerateContentConfig,
  timeoutMs: number
): Promise<string> {
  const ai = getClient();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const response = await Promise.race([
      ai.models.generateContent({ model, contents, config }),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('GEMINI_TIMEOUT')), timeoutMs);
      }),
    ]);
    return (response.text ?? '').trim();
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function generateJsonLite(params: {
  contents: string;
  config: GenerateContentConfig;
}): Promise<string> {
  const skipPrimary = Date.now() < primaryCooldownUntil;
  const attempts = skipPrimary
    ? [
        { model: GEMINI_FALLBACK_MODEL, timeoutMs: 22000 },
        { model: GEMINI_LITE_MODEL, timeoutMs: 18000 },
      ]
    : [
        { model: GEMINI_LITE_MODEL, timeoutMs: 18000 },
        { model: GEMINI_FALLBACK_MODEL, timeoutMs: 22000 },
      ];

  let lastError: unknown = null;

  for (const attempt of attempts) {
    try {
      const text = await callModelWithTimeout(
        attempt.model,
        params.contents,
        params.config,
        attempt.timeoutMs
      );
      if (text) return text;
      lastError = new Error('Boş yanıt alındı');
    } catch (error) {
      lastError = error;
      if (error instanceof MissingApiKeyError || !isTransientOrModelError(error)) {
        throw error;
      }
      if (attempt.model === GEMINI_LITE_MODEL) {
        primaryCooldownUntil = Date.now() + 90_000;
      }
    }
  }

  throw lastError ?? new Error('Yapay zeka servisi geçici olarak yanıt vermedi.');
}

// ---------------------------------------------------------------------------
// 1. Vocabulary AI Enrichment (Ultra-low token prompt)
// ---------------------------------------------------------------------------

export interface EnrichVocabInput {
  term: string;
  languageName: string;
  nativeName: string;
  script: string;
  existingTranslation?: string;
}

export interface EnrichedVocabResult {
  translation: string;
  transliteration: string;
  example: string;
  level: CEFRLevel;
}

export async function enrichVocabWordClient(
  input: EnrichVocabInput
): Promise<EnrichedVocabResult> {
  const term = input.term.trim().slice(0, 120);
  if (!term) {
    throw new Error('Detaylandırmak için bir kelime veya ifade yazın.');
  }

  const existing =
    input.existingTranslation && input.existingTranslation.trim() !== '—'
      ? input.existingTranslation.trim().slice(0, 120)
      : '';

  const prompt = `Dil: ${input.languageName} (${input.nativeName}, ${input.script})
Kelime/İfade: "${term}"${existing ? `\nKullanıcının notu: "${existing}"` : ''}

Kısa ve net JSON üret:
- translation: Türkçe anlam(lar)ı (en fazla 100 karakter, öz).
- transliteration: Türkçe konuşanlar için anlaşılır telaffuz/okunuş kılavuzu (örn. "pri-vyet" veya "/həˈloʊ/ · helov").
- example: Hedef dilde kısa doğal örnek cümle ve parantez içinde Türkçe çevirisi (en fazla 180 karakter).
- level: Tahmini CEFR seviyesi (A0, A1, A2, B1, B2 veya C1).`;

  const rawText = await generateJsonLite({
    contents: prompt,
    config: {
      systemInstruction: 'Yalnızca şemaya uyan geçerli ve kısa JSON döndür.',
      responseMimeType: 'application/json',
      maxOutputTokens: 320,
      temperature: 0.3,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          translation: { type: Type.STRING },
          transliteration: { type: Type.STRING },
          example: { type: Type.STRING },
          level: {
            type: Type.STRING,
            enum: ['A0', 'A1', 'A2', 'B1', 'B2', 'C1'],
          },
        },
        required: ['translation', 'transliteration', 'example', 'level'],
      },
    },
  });

  const parsed = JSON.parse(rawText) as Partial<EnrichedVocabResult>;
  const validLevels: CEFRLevel[] = ['A0', 'A1', 'A2', 'B1', 'B2', 'C1'];
  const level = validLevels.includes(parsed.level as CEFRLevel)
    ? (parsed.level as CEFRLevel)
    : 'A1';

  return {
    translation: (parsed.translation || existing || '—').trim().slice(0, 160),
    transliteration: (parsed.transliteration || '').trim().slice(0, 120),
    example: (parsed.example || '').trim().slice(0, 240),
    level,
  };
}

// ---------------------------------------------------------------------------
// 2. Dynamic Practice Session Generation
// ---------------------------------------------------------------------------

export interface GeneratePracticeInput {
  languageCode: string;
  languageName: string;
  nativeName: string;
  script: string;
  level: CEFRLevel;
  topic: string;
  customFocus?: string;
  count?: number;
  weakTopics?: string[];
  recentPrompts?: string[];
  sessionSeed?: number;
}

export async function generatePracticeSessionClient(
  body: GeneratePracticeInput
): Promise<{ sessionTitleTr: string; exercises: PracticeExercise[] }> {
  const languageName = (body.languageName || 'İngilizce').trim().slice(0, 60);
  const nativeName = (body.nativeName || languageName).trim().slice(0, 60);
  const script = (body.script || 'Latin Alfabesi').trim().slice(0, 60);
  const level: CEFRLevel = body.level || 'A0';
  const topic = (body.customFocus?.trim() || body.topic || 'Günlük Konuşma').slice(0, 80);
  const count = Math.min(6, Math.max(3, Number(body.count) || 5));
  const weakTopics = Array.isArray(body.weakTopics) ? body.weakTopics.slice(0, 5) : [];
  const recentPrompts = Array.isArray(body.recentPrompts) ? body.recentPrompts.slice(0, 8) : [];
  const sessionSeed =
    typeof body.sessionSeed === 'number' && Number.isFinite(body.sessionSeed)
      ? Math.floor(body.sessionSeed)
      : Math.floor(Math.random() * 1_000_000);

  const needsTransliteration = !script.toLowerCase().includes('latin');

  const prompt = `Türkçe konuşan öğrenci için ${languageName} (${nativeName}, ${script}) öğretmeni ol.
Seviye: ${level} | Konu: ${topic} | Tohum: #${sessionSeed}
${weakTopics.length > 0 ? `Zayıf noktalar: ${weakTopics.join(', ')}` : ''}
${recentPrompts.length > 0 ? `Tekrarlama: ${recentPrompts.join(' | ')}` : ''}

Tam ${count} alıştırma üret (kısa ve öz açıklamalarla):
1: multiple_choice (4 seçenek)
2: sentence_builder (wordBank karıştırılmış + 1 çeldirici, targetText="")
3: fill_blank (targetText içinde "___", correctAnswer yalnızca eksik kelime)
4: multiple_choice (bağlam/dilbilgisi)
5: translation (Türkçeden ${languageName} diline kısa çeviri)

Kurallar:
- Yönerge/ipucu/not/açıklamalar doğal TÜRKÇE ve kısa olsun.
- ${needsTransliteration ? 'Latin dışı alfabe olduğu için transliteration alanına Latin okunuş yaz.' : 'transliteration alanına gerekirse telaffuz notu yaz veya boş bırak.'}
- multiple_choice için options 4 benzersiz öğe olsun, correctAnswer birebir eşleşsin, cevap targetText içinde sızmasın.
- Her alıştırmada 1 vocabHighlight ver (term hedef dilde, translation Türkçe).`;

  const rawText = await generateJsonLite({
    contents: prompt,
    config: {
      systemInstruction: 'Yalnızca şemaya uyan geçerli JSON üret. Markdown ekleme.',
      responseMimeType: 'application/json',
      seed: sessionSeed % 2147483647,
      maxOutputTokens: 2200,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          sessionTitleTr: { type: Type.STRING },
          exercises: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                type: {
                  type: Type.STRING,
                  enum: ['multiple_choice', 'sentence_builder', 'fill_blank', 'translation'],
                },
                targetLevel: {
                  type: Type.STRING,
                  enum: ['A0', 'A1', 'A2', 'B1', 'B2', 'C1'],
                },
                skillLabel: { type: Type.STRING },
                promptTr: { type: Type.STRING },
                targetText: { type: Type.STRING },
                transliteration: { type: Type.STRING },
                options: { type: Type.ARRAY, items: { type: Type.STRING } },
                wordBank: { type: Type.ARRAY, items: { type: Type.STRING } },
                correctAnswer: { type: Type.STRING },
                acceptedAlternatives: { type: Type.ARRAY, items: { type: Type.STRING } },
                hintTr: { type: Type.STRING },
                grammarNoteTr: { type: Type.STRING },
                explanationTr: { type: Type.STRING },
                vocabHighlight: {
                  type: Type.OBJECT,
                  properties: {
                    term: { type: Type.STRING },
                    transliteration: { type: Type.STRING },
                    translation: { type: Type.STRING },
                    example: { type: Type.STRING },
                  },
                  required: ['term', 'transliteration', 'translation', 'example'],
                },
              },
              required: [
                'id',
                'type',
                'targetLevel',
                'skillLabel',
                'promptTr',
                'correctAnswer',
                'hintTr',
                'grammarNoteTr',
                'explanationTr',
              ],
            },
          },
        },
        required: ['sessionTitleTr', 'exercises'],
      },
    },
  });

  const parsed = JSON.parse(rawText) as {
    sessionTitleTr: string;
    exercises: PracticeExercise[];
  };

  const exercises = (parsed.exercises || []).map((ex, idx) => ({
    ...ex,
    id: ex.id || `ex_${sessionSeed}_${idx + 1}`,
    targetLevel: ex.targetLevel || level,
    options: Array.isArray(ex.options) ? ex.options.filter(Boolean) : [],
    wordBank: Array.isArray(ex.wordBank) ? ex.wordBank.filter(Boolean) : [],
    acceptedAlternatives: Array.isArray(ex.acceptedAlternatives)
      ? ex.acceptedAlternatives.filter(Boolean)
      : [],
  }));

  if (!exercises.length) {
    throw new Error('Dinamik pratik üretilemedi. Lütfen tekrar deneyin.');
  }

  return {
    sessionTitleTr: parsed.sessionTitleTr || `${languageName} · ${level} Pratik Seti`,
    exercises,
  };
}

// ---------------------------------------------------------------------------
// 3. Translation Evaluation
// ---------------------------------------------------------------------------

export interface EvaluateTranslationInput {
  languageName: string;
  level: string;
  promptTr: string;
  expectedAnswer: string;
  userAnswer: string;
  grammarNoteTr: string;
}

export async function evaluateTranslationClient(
  body: EvaluateTranslationInput
): Promise<TranslationEvaluation> {
  const userAnswer = body.userAnswer.trim().slice(0, 300);
  if (!userAnswer) {
    throw new Error('Lütfen değerlendirme için bir yanıt yazın.');
  }

  const prompt = `${body.languageName} öğretmeni olarak ${body.level} seviyesindeki cevabı değerlendir.
Yönerge: ${body.promptTr.slice(0, 240)}
Referans: ${body.expectedAnswer.slice(0, 240)}
Öğrenci: "${userAnswer}"
Anlam doğru ve doğalsa isCorrect=true, score>=75 ver. Küçük noktalama/harf farklarını yoksay. Kısa Türkçe feedbackTr ve tipTr yaz.`;

  const rawText = await generateJsonLite({
    contents: prompt,
    config: {
      systemInstruction: 'Yalnızca şemaya uyan kısa JSON döndür.',
      responseMimeType: 'application/json',
      maxOutputTokens: 300,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          isCorrect: { type: Type.BOOLEAN },
          score: { type: Type.INTEGER },
          correctedAnswer: { type: Type.STRING },
          feedbackTr: { type: Type.STRING },
          tipTr: { type: Type.STRING },
        },
        required: ['isCorrect', 'score', 'correctedAnswer', 'feedbackTr', 'tipTr'],
      },
    },
  });

  const parsed = JSON.parse(rawText) as TranslationEvaluation;
  return {
    isCorrect: Boolean(parsed.isCorrect),
    score: Math.min(100, Math.max(0, Math.round(Number(parsed.score) || 0))),
    correctedAnswer: parsed.correctedAnswer || body.expectedAnswer,
    feedbackTr: parsed.feedbackTr || 'Yanıtınız değerlendirildi.',
    tipTr: parsed.tipTr || '',
  };
}

// ---------------------------------------------------------------------------
// 4. CEFR Placement Test Generation
// ---------------------------------------------------------------------------

export interface GeneratePlacementInput {
  languageName: string;
  nativeName: string;
  script: string;
  sessionSeed?: number;
}

export async function generatePlacementTestClient(
  body: GeneratePlacementInput
): Promise<PlacementQuestion[]> {
  const languageName = (body.languageName || 'İngilizce').trim().slice(0, 60);
  const nativeName = (body.nativeName || languageName).trim().slice(0, 60);
  const script = (body.script || 'Latin Alfabesi').trim().slice(0, 60);
  const sessionSeed =
    typeof body.sessionSeed === 'number' && Number.isFinite(body.sessionSeed)
      ? Math.floor(body.sessionSeed)
      : Math.floor(Math.random() * 1_000_000);

  const needsTransliteration = !script.toLowerCase().includes('latin');

  const prompt = `Türkçe konuşan öğrenci için ${languageName} (${nativeName}, ${script}) CEFR seviye testi hazırla. Tohum: #${sessionSeed}
Sırayla A0, A1, A2, B1, B2, C1 seviyelerinde tam 6 çoktan seçmeli (4 seçenekli) soru üret.
Kurallar:
- promptTr ve explanationTr kısa ve doğal TÜRKÇE olsun.
- correctAnswer 4 seçenekten biriyle birebir eşleşsin.
- targetText ve transliteration ASLA correctAnswer kelimesini içermesin (boşluk varsa "___" kullan; doğrudan çeviri sorusunda targetText="" bırak).
- ${needsTransliteration ? 'targetText doluysa transliteration yaz.' : 'transliteration boş bırakılabilir.'}`;

  const rawText = await generateJsonLite({
    contents: prompt,
    config: {
      systemInstruction: 'Yalnızca şemaya uyan geçerli JSON üret. Markdown ekleme.',
      responseMimeType: 'application/json',
      seed: sessionSeed % 2147483647,
      maxOutputTokens: 1600,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          questions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                targetLevel: {
                  type: Type.STRING,
                  enum: ['A0', 'A1', 'A2', 'B1', 'B2', 'C1'],
                },
                promptTr: { type: Type.STRING },
                targetText: { type: Type.STRING },
                transliteration: { type: Type.STRING },
                options: { type: Type.ARRAY, items: { type: Type.STRING } },
                correctAnswer: { type: Type.STRING },
                explanationTr: { type: Type.STRING },
              },
              required: [
                'id',
                'targetLevel',
                'promptTr',
                'options',
                'correctAnswer',
                'explanationTr',
              ],
            },
          },
        },
        required: ['questions'],
      },
    },
  });

  const parsed = JSON.parse(rawText) as { questions: PlacementQuestion[] };
  const questions = (parsed.questions || []).map((q, idx) => {
    const answerLower = (q.correctAnswer || '').trim().toLowerCase();
    const targetLower = (q.targetText || '').trim().toLowerCase();
    const leaksAnswer =
      Boolean(answerLower) &&
      Boolean(targetLower) &&
      (targetLower === answerLower ||
        (targetLower.includes(answerLower) && !q.promptTr.includes(q.targetText || '')));

    return {
      ...q,
      id: q.id || `pl_${sessionSeed}_${idx + 1}`,
      targetText: leaksAnswer ? '' : q.targetText || '',
      transliteration: leaksAnswer ? '' : q.transliteration || '',
      options: Array.isArray(q.options) ? q.options.filter(Boolean) : [],
    };
  });

  if (!questions.length) {
    throw new Error('Seviye testi soruları oluşturulamadı.');
  }

  return questions;
}
