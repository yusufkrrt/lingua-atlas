export type CEFRLevel = 'A0' | 'A1' | 'A2' | 'B1' | 'B2' | 'C1';

export type ExerciseType =
  | 'multiple_choice'
  | 'sentence_builder'
  | 'fill_blank'
  | 'translation';

export type VocabMastery = 'learning' | 'review' | 'mastered';

export type AppView = 'workspace' | 'languages' | 'placement' | 'notebook' | 'progress';

export interface LanguageOption {
  code: string;
  nameTr: string;
  nativeName: string;
  script: string;
  speechLocale: string;
  featured: boolean;
  family: string;
  starterGreeting: string;
  starterGreetingTr: string;
  isCustom?: boolean;
}

export interface VocabHighlight {
  term: string;
  transliteration: string;
  translation: string;
  example: string;
}

export interface PracticeExercise {
  id: string;
  type: ExerciseType;
  targetLevel: CEFRLevel;
  skillLabel: string;
  promptTr: string;
  targetText?: string;
  transliteration?: string;
  options?: string[];
  wordBank?: string[];
  correctAnswer: string;
  acceptedAlternatives?: string[];
  hintTr: string;
  grammarNoteTr: string;
  explanationTr: string;
  vocabHighlight?: VocabHighlight;
}

export interface PlacementQuestion {
  id: string;
  targetLevel: CEFRLevel;
  promptTr: string;
  targetText?: string;
  transliteration?: string;
  options: string[];
  correctAnswer: string;
  explanationTr: string;
}

export interface TranslationEvaluation {
  isCorrect: boolean;
  score: number;
  correctedAnswer: string;
  feedbackTr: string;
  tipTr: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  photoURL?: string;
  activeLanguageCode: string;
  totalXp: number;
  streakDays: number;
  lastPracticeDate: string;
  sessionsCompleted: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface LanguageProgress {
  userId: string;
  languageCode: string;
  languageName: string;
  level: CEFRLevel;
  placementTaken: boolean;
  xp: number;
  sessionsCount: number;
  correctCount: number;
  totalAnswers: number;
  weakTopics: string[];
  recentPrompts: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface PracticeSessionRecord {
  id: string;
  userId: string;
  languageCode: string;
  languageName: string;
  mode: 'practice' | 'placement';
  level: CEFRLevel;
  topic: string;
  scorePercent: number;
  correctCount: number;
  totalCount: number;
  xpEarned: number;
  recommendedLevel: CEFRLevel;
  createdAt: string;
}

export interface VocabCard {
  id: string;
  userId: string;
  languageCode: string;
  term: string;
  transliteration: string;
  translation: string;
  example: string;
  level: CEFRLevel;
  mastery: VocabMastery;
  createdAt: string;
  updatedAt: string;
}

export interface StudyNote {
  id: string;
  userId: string;
  languageCode: string;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}
