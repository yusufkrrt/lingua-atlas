import type {
  CEFRLevel,
  LanguageProgress,
  PracticeSessionRecord,
  StudyNote,
  UserProfile,
  VocabCard,
  VocabMastery,
} from './types';

export const LEVEL_ORDER: CEFRLevel[] = ['A0', 'A1', 'A2', 'B1', 'B2', 'C1'];

export function isValidCEFRLevel(value: string): value is CEFRLevel {
  return LEVEL_ORDER.includes(value as CEFRLevel);
}

export function getNextLevel(level: CEFRLevel): CEFRLevel {
  const idx = LEVEL_ORDER.indexOf(level);
  if (idx === -1 || idx >= LEVEL_ORDER.length - 1) return 'C1';
  return LEVEL_ORDER[idx + 1];
}

/**
 * Normalizes multilingual text (Latin, Cyrillic, Turkish, German, Spanish, Japanese, etc.)
 * for fair deterministic answer evaluation without penalizing punctuation or casing.
 */
export function normalizeAnswer(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[.,!?;:"'«»„“”¿¡()[\]{}—–\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j += 1) prev[j] = j;

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j += 1) prev[j] = curr[j];
  }
  return prev[b.length];
}

export function evaluateDeterministicAnswer(
  userAnswer: string,
  expectedAnswer: string,
  acceptedAlternatives: string[] = []
): { isCorrect: boolean; similarity: number } {
  const normUser = normalizeAnswer(userAnswer);
  if (!normUser) {
    return { isCorrect: false, similarity: 0 };
  }

  const candidates = [expectedAnswer, ...acceptedAlternatives]
    .map(normalizeAnswer)
    .filter(Boolean);

  let bestSimilarity = 0;
  for (const candidate of candidates) {
    if (normUser === candidate) {
      return { isCorrect: true, similarity: 1 };
    }
    const maxLen = Math.max(normUser.length, candidate.length);
    const dist = levenshteinDistance(normUser, candidate);
    const similarity = maxLen > 0 ? Math.max(0, 1 - dist / maxLen) : 0;
    if (similarity > bestSimilarity) {
      bestSimilarity = similarity;
    }
    // Allow 1 minor typo on longer answers (>= 8 chars)
    if (maxLen >= 8 && dist <= 1) {
      return { isCorrect: true, similarity };
    }
  }

  return {
    isCorrect: false,
    similarity: Number(bestSimilarity.toFixed(2)),
  };
}

export interface PlacementAnswerInput {
  targetLevel: CEFRLevel;
  isCorrect: boolean;
}

export interface PlacementResult {
  recommendedLevel: CEFRLevel;
  scorePercent: number;
  correctCount: number;
  totalCount: number;
  summaryTr: string;
}

/**
 * Calculates the learner's recommended CEFR level from a progressive placement test.
 * Higher-band correct answers carry greater weight while still grounding placement
 * in solid foundational mastery so beginners aren't placed too high.
 */
export function calculatePlacementResult(
  answers: PlacementAnswerInput[]
): PlacementResult {
  const totalCount = Math.max(1, answers.length);
  const correctCount = answers.filter((a) => a.isCorrect).length;
  const scorePercent = Math.round((correctCount / totalCount) * 100);

  const levelWeights: Record<CEFRLevel, number> = {
    A0: 1,
    A1: 1.5,
    A2: 2,
    B1: 2.5,
    B2: 3,
    C1: 3.5,
  };

  let weightedScore = 0;
  let maxWeighted = 0;
  for (const ans of answers) {
    const w = levelWeights[ans.targetLevel] ?? 1;
    maxWeighted += w;
    if (ans.isCorrect) weightedScore += w;
  }

  const ratio = maxWeighted > 0 ? weightedScore / maxWeighted : 0;

  let recommendedLevel: CEFRLevel = 'A0';
  if (correctCount === 0 || ratio < 0.14) {
    recommendedLevel = 'A0';
  } else if (ratio < 0.3) {
    recommendedLevel = 'A1';
  } else if (ratio < 0.48) {
    recommendedLevel = 'A2';
  } else if (ratio < 0.7) {
    recommendedLevel = 'B1';
  } else if (ratio < 0.9) {
    recommendedLevel = 'B2';
  } else {
    recommendedLevel = 'C1';
  }

  const summaries: Record<CEFRLevel, string> = {
    A0: 'Sıfırdan başlamak en doğrusu! Alfabe, temel kelimeler ve seslerle sağlam bir temel atacağız.',
    A1: 'Temel aşinalığınız var. Günlük kalıplar ve kısa cümle kurma pratikleriyle hızla ilerleyeceksiniz.',
    A2: 'Temel yapıları kavrıyorsunuz. Zaman kipleri, seyahat ve akıcı günlük diyaloglara odaklanalım.',
    B1: 'Orta seviyedesiniz! Daha doğal ifadeler, bağlaçlar ve çeviri pratikleriyle akıcılık kazanabilirsiniz.',
    B2: 'Güçlü bir orta-üstü temeliniz var. Nüanslı dilbilgisi, iş iletişimi ve deyimlerle seviyenizi pekiştirelim.',
    C1: 'İleri düzeydesiniz! Karmaşık metinler, ince anlam farkları ve profesyonel ifade pratikleri sizi bekliyor.',
  };

  return {
    recommendedLevel,
    scorePercent,
    correctCount,
    totalCount,
    summaryTr: summaries[recommendedLevel],
  };
}

export function getIsoDateString(date: Date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function computeStreak(
  lastPracticeDate: string,
  todayIso: string,
  currentStreak: number
): number {
  if (!lastPracticeDate) return 1;
  if (lastPracticeDate === todayIso) {
    return Math.max(1, currentStreak);
  }
  const lastTime = Date.parse(`${lastPracticeDate}T00:00:00Z`);
  const todayTime = Date.parse(`${todayIso}T00:00:00Z`);
  if (Number.isNaN(lastTime) || Number.isNaN(todayTime)) {
    return 1;
  }
  const diffDays = Math.round((todayTime - lastTime) / (1000 * 60 * 60 * 24));
  if (diffDays === 1) {
    return Math.max(1, currentStreak) + 1;
  }
  return 1;
}

export interface SessionOutcomeInput {
  currentLevel: CEFRLevel;
  correctCount: number;
  totalCount: number;
  mode: 'practice' | 'placement';
  existingWeakTopics: string[];
  missedSkillLabels: string[];
  existingRecentPrompts: string[];
  newPrompts: string[];
  currentLanguageXp: number;
}

export interface SessionOutcome {
  scorePercent: number;
  xpEarned: number;
  recommendedLevel: CEFRLevel;
  shouldSuggestLevelUp: boolean;
  updatedWeakTopics: string[];
  updatedRecentPrompts: string[];
}

export function computeSessionOutcome(input: SessionOutcomeInput): SessionOutcome {
  const safeTotal = Math.max(1, input.totalCount);
  const safeCorrect = Math.min(safeTotal, Math.max(0, input.correctCount));
  const scorePercent = Math.round((safeCorrect / safeTotal) * 100);

  const baseXp = input.mode === 'placement' ? 40 : 20;
  const accuracyBonus = safeCorrect * 15 + (scorePercent >= 80 ? 25 : 0);
  const xpEarned = Math.min(5000, baseXp + accuracyBonus);

  const shouldSuggestLevelUp =
    input.mode === 'practice' &&
    scorePercent >= 85 &&
    input.currentLanguageXp + xpEarned >= 150 &&
    input.currentLevel !== 'C1';

  const recommendedLevel = shouldSuggestLevelUp
    ? getNextLevel(input.currentLevel)
    : input.currentLevel;

  // Keep unique weak topics bounded to 10 items (max 60 chars each)
  const weakSet = new Set<string>();
  for (const label of input.missedSkillLabels) {
    const clean = label.trim().slice(0, 60);
    if (clean) weakSet.add(clean);
  }
  for (const old of input.existingWeakTopics) {
    const clean = old.trim().slice(0, 60);
    if (clean && weakSet.size < 10) weakSet.add(clean);
  }
  const updatedWeakTopics = Array.from(weakSet).slice(0, 10);

  // Keep unique recent prompts bounded to 15 items (max 120 chars each) so future sessions stay fresh
  const promptSet = new Set<string>();
  for (const p of input.newPrompts) {
    const clean = p.trim().slice(0, 120);
    if (clean) promptSet.add(clean);
  }
  for (const old of input.existingRecentPrompts) {
    const clean = old.trim().slice(0, 120);
    if (clean && promptSet.size < 15) promptSet.add(clean);
  }
  const updatedRecentPrompts = Array.from(promptSet).slice(0, 15);

  return {
    scorePercent,
    xpEarned,
    recommendedLevel,
    shouldSuggestLevelUp,
    updatedWeakTopics,
    updatedRecentPrompts,
  };
}

/**
 * Converts any arbitrary user-entered language name into a Firestore-safe
 * languageCode matching `^[a-z0-9\-]+$` (2..40 chars).
 */
export function slugifyLanguageCode(rawName: string): string {
  const trMap: Record<string, string> = {
    ç: 'c',
    ğ: 'g',
    ı: 'i',
    İ: 'i',
    ö: 'o',
    ş: 's',
    ü: 'u',
    Ç: 'c',
    Ğ: 'g',
    Ö: 'o',
    Ş: 's',
    Ü: 'u',
  };
  const replaced = rawName
    .trim()
    .split('')
    .map((ch) => trMap[ch] ?? ch)
    .join('')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  const base = replaced || 'dil';
  return `custom-${base}`.slice(0, 40);
}

export function cycleMastery(current: VocabMastery): VocabMastery {
  if (current === 'learning') return 'review';
  if (current === 'review') return 'mastered';
  return 'learning';
}

// ============================================================================
// Defensive Firestore Payload Sanitizers (Synchronized with firebase-blueprint.json)
// ============================================================================

export function sanitizeId(id: string, fallbackPrefix = 'item'): string {
  const cleaned = id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  return cleaned.length > 0 ? cleaned : `${fallbackPrefix}_${Date.now()}`;
}

export function sanitizeLangCode(code: string): string {
  const cleaned = code.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 40);
  return cleaned.length >= 2 ? cleaned : 'en';
}

export function sanitizeUserProfilePayload(profile: Omit<UserProfile, 'createdAt' | 'updatedAt'>) {
  const base: Record<string, unknown> = {
    uid: sanitizeId(profile.uid, 'user'),
    displayName: (profile.displayName || 'Öğrenci').trim().slice(0, 80) || 'Öğrenci',
    activeLanguageCode: sanitizeLangCode(profile.activeLanguageCode),
    totalXp: Math.min(10000000, Math.max(0, Math.round(profile.totalXp))),
    streakDays: Math.min(36500, Math.max(0, Math.round(profile.streakDays))),
    lastPracticeDate: (profile.lastPracticeDate || '').slice(0, 10),
    sessionsCompleted: Math.min(1000000, Math.max(0, Math.round(profile.sessionsCompleted))),
  };
  if (profile.photoURL && profile.photoURL.trim().length > 0) {
    base.photoURL = profile.photoURL.trim().slice(0, 512);
  }
  return base;
}

export function sanitizeLanguageProgressPayload(
  progress: Omit<LanguageProgress, 'createdAt' | 'updatedAt'>
) {
  return {
    userId: sanitizeId(progress.userId, 'user'),
    languageCode: sanitizeLangCode(progress.languageCode),
    languageName: (progress.languageName || 'Dil').trim().slice(0, 60) || 'Dil',
    level: isValidCEFRLevel(progress.level) ? progress.level : ('A0' as CEFRLevel),
    placementTaken: Boolean(progress.placementTaken),
    xp: Math.min(10000000, Math.max(0, Math.round(progress.xp))),
    sessionsCount: Math.min(1000000, Math.max(0, Math.round(progress.sessionsCount))),
    correctCount: Math.min(10000000, Math.max(0, Math.round(progress.correctCount))),
    totalAnswers: Math.min(10000000, Math.max(0, Math.round(progress.totalAnswers))),
    weakTopics: progress.weakTopics
      .map((s) => String(s).trim().slice(0, 60))
      .filter(Boolean)
      .slice(0, 10),
    recentPrompts: progress.recentPrompts
      .map((s) => String(s).trim().slice(0, 120))
      .filter(Boolean)
      .slice(0, 15),
  };
}

export function sanitizePracticeSessionPayload(
  session: Omit<PracticeSessionRecord, 'id' | 'createdAt'>
) {
  return {
    userId: sanitizeId(session.userId, 'user'),
    languageCode: sanitizeLangCode(session.languageCode),
    languageName: (session.languageName || 'Dil').trim().slice(0, 60) || 'Dil',
    mode: session.mode === 'placement' ? 'placement' : 'practice',
    level: isValidCEFRLevel(session.level) ? session.level : ('A0' as CEFRLevel),
    topic: (session.topic || 'Genel Pratik').trim().slice(0, 80) || 'Genel Pratik',
    scorePercent: Math.min(100, Math.max(0, Math.round(session.scorePercent))),
    correctCount: Math.min(100, Math.max(0, Math.round(session.correctCount))),
    totalCount: Math.min(100, Math.max(1, Math.round(session.totalCount))),
    xpEarned: Math.min(5000, Math.max(0, Math.round(session.xpEarned))),
    recommendedLevel: isValidCEFRLevel(session.recommendedLevel)
      ? session.recommendedLevel
      : ('A0' as CEFRLevel),
  };
}

export function sanitizeVocabPayload(
  vocab: Omit<VocabCard, 'id' | 'createdAt' | 'updatedAt'>
) {
  const validMasteries: VocabMastery[] = ['learning', 'review', 'mastered'];
  return {
    userId: sanitizeId(vocab.userId, 'user'),
    languageCode: sanitizeLangCode(vocab.languageCode),
    term: (vocab.term || '-').trim().slice(0, 120) || '-',
    transliteration: (vocab.transliteration || '').trim().slice(0, 120),
    translation: (vocab.translation || '-').trim().slice(0, 160) || '-',
    example: (vocab.example || '').trim().slice(0, 240),
    level: isValidCEFRLevel(vocab.level) ? vocab.level : ('A0' as CEFRLevel),
    mastery: validMasteries.includes(vocab.mastery) ? vocab.mastery : 'learning',
  };
}

export function sanitizeStudyNotePayload(
  note: Omit<StudyNote, 'id' | 'createdAt' | 'updatedAt'>
) {
  return {
    userId: sanitizeId(note.userId, 'user'),
    languageCode: sanitizeLangCode(note.languageCode),
    title: (note.title || '-').trim().slice(0, 100) || '-',
    content: (note.content || '-').trim().slice(0, 2000) || '-',
  };
}

export function validateDictionaryEntry(input: {
  term: string;
  translation: string;
  languageCode: string;
}): string | null {
  if (!input.languageCode || input.languageCode.trim().length < 2) {
    return 'Lütfen kelimenin kaydedileceği dili seçin.';
  }
  if (input.term.trim().length < 1) {
    return 'Lütfen kaydetmek istediğiniz kelimeyi veya ifadeyi yazın.';
  }
  if (input.translation.trim().length < 1) {
    return 'Lütfen kelimenin anlamını yazın.';
  }
  return null;
}

export function validateStudyNote(input: {
  title: string;
  content: string;
  languageCode: string;
}): string | null {
  if (!input.languageCode || input.languageCode.trim().length < 2) {
    return 'Lütfen notun bağlı olacağı dili seçin.';
  }
  if (input.title.trim().length < 1) {
    return 'Lütfen not için kısa bir başlık yazın.';
  }
  if (input.content.trim().length < 1) {
    return 'Lütfen not içeriğini boş bırakmayın.';
  }
  return null;
}

export function filterDictionaryEntries(
  items: VocabCard[],
  filters: {
    languageCode: string;
    mastery?: VocabMastery | 'all';
    query?: string;
  }
): VocabCard[] {
  const q = (filters.query || '').trim().toLowerCase();
  return items.filter((item) => {
    if (filters.languageCode !== 'all' && item.languageCode !== filters.languageCode) {
      return false;
    }
    if (filters.mastery && filters.mastery !== 'all' && item.mastery !== filters.mastery) {
      return false;
    }
    if (!q) return true;
    return (
      item.term.toLowerCase().includes(q) ||
      item.translation.toLowerCase().includes(q) ||
      item.transliteration.toLowerCase().includes(q) ||
      item.example.toLowerCase().includes(q)
    );
  });
}

export function filterStudyNotes(
  notes: StudyNote[],
  filters: {
    languageCode: string;
    query?: string;
  }
): StudyNote[] {
  const q = (filters.query || '').trim().toLowerCase();
  return notes.filter((note) => {
    if (filters.languageCode !== 'all' && note.languageCode !== filters.languageCode) {
      return false;
    }
    if (!q) return true;
    return (
      note.title.toLowerCase().includes(q) || note.content.toLowerCase().includes(q)
    );
  });
}
