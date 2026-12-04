'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider, testConnection } from '@/lib/firebase';
import {
  createPracticeSessionInCloud,
  deleteStudyNoteInCloud,
  deleteVocabCardInCloud,
  ensureUserProfile,
  saveGeminiApiKeyInCloud,
  saveStudyNoteInCloud,
  saveVocabCardInCloud,
  subscribeToLearnerCloudData,
  updateActiveLanguageInCloud,
  updateLanguageLevelOnlyInCloud,
  updateUserStudyTotalsInCloud,
  updateVocabMasteryInCloud,
  upsertLanguageProgressInCloud,
} from '@/lib/cloud-store';
import { ALL_PRESET_LANGUAGES, CORE_LANGUAGES, getLanguageByCode } from '@/lib/languages';
import { setStoredGeminiApiKey } from '@/lib/gemini-client';
import {
  computeSessionOutcome,
  computeStreak,
  cycleMastery,
  getIsoDateString,
  slugifyLanguageCode,
} from '@/lib/learning-engine';
import type {
  CEFRLevel,
  LanguageOption,
  LanguageProgress,
  PracticeSessionRecord,
  StudyNote,
  UserProfile,
  VocabCard,
  VocabHighlight,
} from '@/lib/types';

const GUEST_STORAGE_KEY = 'linguaatlas_guest_state_v1';
const CUSTOM_LANGS_KEY = 'linguaatlas_custom_langs_v1';

interface GuestSnapshot {
  profile: UserProfile;
  languages: Record<string, LanguageProgress>;
  sessions: PracticeSessionRecord[];
  vocab: VocabCard[];
  notes: StudyNote[];
}

function createInitialGuestState(): GuestSnapshot {
  const now = new Date().toISOString();
  const initialLangs: Record<string, LanguageProgress> = {};
  for (const lang of CORE_LANGUAGES) {
    initialLangs[lang.code] = {
      userId: 'guest',
      languageCode: lang.code,
      languageName: lang.nameTr,
      level: 'A0',
      placementTaken: false,
      xp: 0,
      sessionsCount: 0,
      correctCount: 0,
      totalAnswers: 0,
      weakTopics: [],
      recentPrompts: [],
      createdAt: now,
      updatedAt: now,
    };
  }
  return {
    profile: {
      uid: 'guest',
      displayName: 'Misafir Öğrenci',
      activeLanguageCode: 'ru',
      totalXp: 0,
      streakDays: 0,
      lastPracticeDate: '',
      sessionsCompleted: 0,
      createdAt: now,
      updatedAt: now,
    },
    languages: initialLangs,
    sessions: [],
    vocab: [],
    notes: [],
  };
}

interface CompleteSessionPayload {
  languageCode: string;
  languageName: string;
  mode: 'practice' | 'placement';
  level: CEFRLevel;
  topic: string;
  correctCount: number;
  totalCount: number;
  missedSkillLabels: string[];
  newPrompts: string[];
  overrideRecommendedLevel?: CEFRLevel;
  markPlacementTaken?: boolean;
}

interface LearnerContextValue {
  user: User | null;
  authReady: boolean;
  authLoading: boolean;
  authError: string | null;
  cloudError: string | null;
  profile: UserProfile;
  languages: Record<string, LanguageProgress>;
  sessions: PracticeSessionRecord[];
  vocab: VocabCard[];
  notes: StudyNote[];
  customLanguages: LanguageOption[];
  activeLanguage: LanguageOption;
  activeProgress: LanguageProgress;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  selectLanguage: (languageCode: string) => Promise<void>;
  setLanguageLevel: (
    languageCode: string,
    level: CEFRLevel,
    placementTaken?: boolean
  ) => Promise<void>;
  recordCompletedSession: (
    payload: CompleteSessionPayload
  ) => Promise<{ xpEarned: number; recommendedLevel: CEFRLevel; shouldSuggestLevelUp: boolean }>;
  saveVocabHighlight: (
    languageCode: string,
    level: CEFRLevel,
    highlight: VocabHighlight
  ) => Promise<void>;
  updateVocabEntry: (
    vocabId: string,
    updates: {
      term: string;
      translation: string;
      transliteration: string;
      example: string;
      level: CEFRLevel;
    }
  ) => Promise<void>;
  toggleVocabMastery: (vocabId: string) => Promise<void>;
  removeVocabCard: (vocabId: string) => Promise<void>;
  saveStudyNote: (input: {
    id?: string;
    languageCode: string;
    title: string;
    content: string;
  }) => Promise<void>;
  removeStudyNote: (noteId: string) => Promise<void>;
  addCustomLanguage: (nameTr: string, nativeName: string, script: string) => Promise<LanguageOption>;
  saveGeminiApiKey: (apiKey: string) => Promise<void>;
  clearErrors: () => void;
}

const LearnerContext = createContext<LearnerContextValue | null>(null);

export function LearnerProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [cloudError, setCloudError] = useState<string | null>(null);

  const [guestState, setGuestState] = useState<GuestSnapshot>(() => createInitialGuestState());
  const [cloudProfile, setCloudProfile] = useState<UserProfile | null>(null);
  const [cloudLanguages, setCloudLanguages] = useState<Record<string, LanguageProgress>>({});
  const [cloudSessions, setCloudSessions] = useState<PracticeSessionRecord[]>([]);
  const [cloudVocab, setCloudVocab] = useState<VocabCard[]>([]);
  const [cloudNotes, setCloudNotes] = useState<StudyNote[]>([]);
  const [customLanguages, setCustomLanguages] = useState<LanguageOption[]>([]);

  const guestStateRef = useRef(guestState);

  useEffect(() => {
    guestStateRef.current = guestState;
  }, [guestState]);

  // Hydrate guest data & custom languages from localStorage on mount + test Firestore connection
  useEffect(() => {
    void testConnection();
    queueMicrotask(() => {
      try {
        const savedGuest = window.localStorage.getItem(GUEST_STORAGE_KEY);
        if (savedGuest) {
          const parsed = JSON.parse(savedGuest) as Partial<GuestSnapshot>;
          if (parsed && parsed.profile && parsed.languages) {
            setGuestState({
              profile: parsed.profile,
              languages: parsed.languages,
              sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
              vocab: Array.isArray(parsed.vocab) ? parsed.vocab : [],
              notes: Array.isArray(parsed.notes) ? parsed.notes : [],
            });
          }
        }
        const savedCustom = window.localStorage.getItem(CUSTOM_LANGS_KEY);
        if (savedCustom) {
          const parsedCustom = JSON.parse(savedCustom) as LanguageOption[];
          if (Array.isArray(parsedCustom)) {
            setCustomLanguages(parsedCustom);
          }
        }
      } catch {
        // Ignore malformed storage
      }
    });
  }, []);

  const persistGuest = useCallback((next: GuestSnapshot) => {
    setGuestState(next);
    try {
      window.localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  }, []);

  // Subscribe to Firebase Auth & Firestore
  useEffect(() => {
    let unsubCloud: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      if (unsubCloud) {
        unsubCloud();
        unsubCloud = null;
      }

      setUser(firebaseUser);
      setCloudError(null);

      if (!firebaseUser) {
        setCloudProfile(null);
        setCloudLanguages({});
        setCloudSessions([]);
        setCloudVocab([]);
        setCloudNotes([]);
        setAuthReady(true);
        return;
      }

      try {
        const seed = guestStateRef.current.profile;
        const ensured = await ensureUserProfile(firebaseUser, {
          activeLanguageCode: seed.activeLanguageCode,
          totalXp: seed.totalXp,
          streakDays: seed.streakDays,
          lastPracticeDate: seed.lastPracticeDate,
          sessionsCompleted: seed.sessionsCompleted,
        });
        setCloudProfile(ensured);

        unsubCloud = subscribeToLearnerCloudData(firebaseUser.uid, {
          onProfile: (p) => {
            if (p) setCloudProfile(p);
          },
          onLanguages: (l) => setCloudLanguages(l),
          onSessions: (s) => setCloudSessions(s),
          onVocab: (v) => setCloudVocab(v),
          onNotes: (n) => setCloudNotes(n),
          onGeminiApiKey: (cloudKey) => {
            if (cloudKey) {
              setStoredGeminiApiKey(cloudKey);
            }
          },
          onError: (err) => {
            setCloudError(err.message);
          },
        });
      } catch (err) {
        setCloudError(err instanceof Error ? err.message : 'Bulut profili yüklenemedi.');
      } finally {
        setAuthReady(true);
      }
    });

    return () => {
      unsubAuth();
      if (unsubCloud) unsubCloud();
    };
  }, []);

  const profile = useMemo<UserProfile>(() => {
    if (user && cloudProfile) return cloudProfile;
    return guestState.profile;
  }, [user, cloudProfile, guestState.profile]);

  const languages = useMemo<Record<string, LanguageProgress>>(() => {
    if (user) return cloudLanguages;
    return guestState.languages;
  }, [user, cloudLanguages, guestState.languages]);

  const sessions = useMemo<PracticeSessionRecord[]>(() => {
    if (user) return cloudSessions;
    return guestState.sessions;
  }, [user, cloudSessions, guestState.sessions]);

  const vocab = useMemo<VocabCard[]>(() => {
    if (user) return cloudVocab;
    return guestState.vocab;
  }, [user, cloudVocab, guestState.vocab]);

  const notes = useMemo<StudyNote[]>(() => {
    if (user) return cloudNotes;
    return guestState.notes;
  }, [user, cloudNotes, guestState.notes]);

  const activeLanguage = useMemo<LanguageOption>(() => {
    const code = profile.activeLanguageCode || 'ru';
    const found =
      ALL_PRESET_LANGUAGES.find((l) => l.code === code) ||
      customLanguages.find((l) => l.code === code);
    if (found) return found;
    const savedProgress = languages[code];
    if (savedProgress) {
      return {
        code,
        nameTr: savedProgress.languageName,
        nativeName: savedProgress.languageName,
        script: 'Özel Yazı Sistemi',
        speechLocale: 'en-US',
        featured: false,
        family: 'Özel Dil',
        starterGreeting: savedProgress.languageName,
        starterGreetingTr: 'Aktif dil',
        isCustom: true,
      };
    }
    return CORE_LANGUAGES[0];
  }, [profile.activeLanguageCode, customLanguages, languages]);

  const activeProgress = useMemo<LanguageProgress>(() => {
    const existing = languages[activeLanguage.code];
    if (existing) return existing;
    return {
      userId: user?.uid || 'guest',
      languageCode: activeLanguage.code,
      languageName: activeLanguage.nameTr,
      level: 'A0',
      placementTaken: false,
      xp: 0,
      sessionsCount: 0,
      correctCount: 0,
      totalAnswers: 0,
      weakTopics: [],
      recentPrompts: [],
    };
  }, [languages, activeLanguage, user?.uid]);

  const signInWithGoogle = useCallback(async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('popup-closed-by-user') || msg.includes('cancelled-popup-request')) {
        setAuthError(null);
      } else if (msg.includes('popup-blocked')) {
        setAuthError(
          'Tarayıcı giriş penceresini engelledi. Lütfen açılır pencerelere izin verip tekrar deneyin.'
        );
      } else {
        setAuthError('Google girişi tamamlanamadı. Lütfen tekrar deneyin.');
      }
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signOut(auth);
    } catch {
      setAuthError('Çıkış yapılırken bir sorun oluştu.');
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const selectLanguage = useCallback(
    async (languageCode: string) => {
      const lang = getLanguageByCode(languageCode, customLanguages);
      if (user) {
        await updateActiveLanguageInCloud(user.uid, lang.code);
      } else {
        const current = guestStateRef.current;
        const existingLang = current.languages[lang.code];
        const now = new Date().toISOString();
        persistGuest({
          ...current,
          profile: {
            ...current.profile,
            activeLanguageCode: lang.code,
            updatedAt: now,
          },
          languages: existingLang
            ? current.languages
            : {
                ...current.languages,
                [lang.code]: {
                  userId: 'guest',
                  languageCode: lang.code,
                  languageName: lang.nameTr,
                  level: 'A0',
                  placementTaken: false,
                  xp: 0,
                  sessionsCount: 0,
                  correctCount: 0,
                  totalAnswers: 0,
                  weakTopics: [],
                  recentPrompts: [],
                  createdAt: now,
                  updatedAt: now,
                },
              },
        });
      }
    },
    [user, customLanguages, persistGuest]
  );

  const setLanguageLevel = useCallback(
    async (languageCode: string, level: CEFRLevel, placementTaken = false) => {
      const lang = getLanguageByCode(languageCode, customLanguages);
      const existing = languages[languageCode];
      const nextPlacementTaken = placementTaken || Boolean(existing?.placementTaken);

      if (user) {
        await updateLanguageLevelOnlyInCloud(
          user.uid,
          languageCode,
          lang.nameTr,
          level,
          nextPlacementTaken
        );
      } else {
        const current = guestStateRef.current;
        const now = new Date().toISOString();
        const prev = current.languages[languageCode];
        persistGuest({
          ...current,
          languages: {
            ...current.languages,
            [languageCode]: {
              userId: 'guest',
              languageCode,
              languageName: lang.nameTr,
              level,
              placementTaken: nextPlacementTaken,
              xp: prev?.xp ?? 0,
              sessionsCount: prev?.sessionsCount ?? 0,
              correctCount: prev?.correctCount ?? 0,
              totalAnswers: prev?.totalAnswers ?? 0,
              weakTopics: prev?.weakTopics ?? [],
              recentPrompts: prev?.recentPrompts ?? [],
              createdAt: prev?.createdAt ?? now,
              updatedAt: now,
            },
          },
        });
      }
    },
    [user, customLanguages, languages, persistGuest]
  );

  const recordCompletedSession = useCallback(
    async (payload: CompleteSessionPayload) => {
      const existingLang = languages[payload.languageCode];
      const outcome = computeSessionOutcome({
        currentLevel: payload.level,
        correctCount: payload.correctCount,
        totalCount: payload.totalCount,
        mode: payload.mode,
        existingWeakTopics: existingLang?.weakTopics || [],
        missedSkillLabels: payload.missedSkillLabels,
        existingRecentPrompts: existingLang?.recentPrompts || [],
        newPrompts: payload.newPrompts,
        currentLanguageXp: existingLang?.xp || 0,
      });

      const finalRecommendedLevel = payload.overrideRecommendedLevel || outcome.recommendedLevel;
      const nextLevel =
        payload.mode === 'placement' && payload.overrideRecommendedLevel
          ? payload.overrideRecommendedLevel
          : existingLang?.level || payload.level;

      const todayIso = getIsoDateString();
      const nextStreak = computeStreak(profile.lastPracticeDate, todayIso, profile.streakDays);
      const nextTotalXp = profile.totalXp + outcome.xpEarned;
      const nextSessionsCompleted = profile.sessionsCompleted + 1;

      const updatedLangProgress: Omit<LanguageProgress, 'createdAt' | 'updatedAt'> = {
        userId: user?.uid || 'guest',
        languageCode: payload.languageCode,
        languageName: payload.languageName,
        level: nextLevel,
        placementTaken: Boolean(payload.markPlacementTaken || existingLang?.placementTaken),
        xp: (existingLang?.xp || 0) + outcome.xpEarned,
        sessionsCount: (existingLang?.sessionsCount || 0) + 1,
        correctCount: (existingLang?.correctCount || 0) + payload.correctCount,
        totalAnswers: (existingLang?.totalAnswers || 0) + payload.totalCount,
        weakTopics: outcome.updatedWeakTopics,
        recentPrompts: outcome.updatedRecentPrompts,
      };

      const sessionId = `sess_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
      const sessionPayload: Omit<PracticeSessionRecord, 'id' | 'createdAt'> = {
        userId: user?.uid || 'guest',
        languageCode: payload.languageCode,
        languageName: payload.languageName,
        mode: payload.mode,
        level: payload.level,
        topic: payload.topic,
        scorePercent: outcome.scorePercent,
        correctCount: payload.correctCount,
        totalCount: payload.totalCount,
        xpEarned: outcome.xpEarned,
        recommendedLevel: finalRecommendedLevel,
      };

      if (user) {
        await Promise.all([
          updateUserStudyTotalsInCloud(user.uid, {
            activeLanguageCode: payload.languageCode,
            totalXp: nextTotalXp,
            streakDays: nextStreak,
            lastPracticeDate: todayIso,
            sessionsCompleted: nextSessionsCompleted,
          }),
          upsertLanguageProgressInCloud(user.uid, updatedLangProgress, Boolean(existingLang)),
          createPracticeSessionInCloud(user.uid, sessionId, sessionPayload),
        ]);
      } else {
        const current = guestStateRef.current;
        const now = new Date().toISOString();
        persistGuest({
          ...current,
          profile: {
            ...current.profile,
            activeLanguageCode: payload.languageCode,
            totalXp: nextTotalXp,
            streakDays: nextStreak,
            lastPracticeDate: todayIso,
            sessionsCompleted: nextSessionsCompleted,
            updatedAt: now,
          },
          languages: {
            ...current.languages,
            [payload.languageCode]: {
              ...updatedLangProgress,
              createdAt: existingLang?.createdAt || now,
              updatedAt: now,
            },
          },
          sessions: [
            {
              ...sessionPayload,
              id: sessionId,
              createdAt: now,
            },
            ...current.sessions,
          ].slice(0, 40),
        });
      }

      return {
        xpEarned: outcome.xpEarned,
        recommendedLevel: finalRecommendedLevel,
        shouldSuggestLevelUp: outcome.shouldSuggestLevelUp,
      };
    },
    [languages, profile, user, persistGuest]
  );

  const saveVocabHighlight = useCallback(
    async (languageCode: string, level: CEFRLevel, highlight: VocabHighlight) => {
      const cleanTerm = highlight.term.trim().slice(0, 120);
      if (!cleanTerm) return;
      const cleanTranslation = (highlight.translation || '').trim().slice(0, 160) || '—';
      const vocabId = `vocab_${languageCode}_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
      const itemPayload = {
        userId: user?.uid || 'guest',
        languageCode,
        term: cleanTerm,
        transliteration: (highlight.transliteration || '').trim().slice(0, 120),
        translation: cleanTranslation,
        example: (highlight.example || '').trim().slice(0, 240),
        level,
        mastery: 'learning' as const,
      };

      if (user) {
        await saveVocabCardInCloud(user.uid, vocabId, itemPayload);
      } else {
        const current = guestStateRef.current;
        const now = new Date().toISOString();
        const duplicate = current.vocab.some(
          (v) =>
            v.languageCode === languageCode &&
            v.term.toLowerCase() === cleanTerm.toLowerCase()
        );
        if (duplicate) return;
        persistGuest({
          ...current,
          vocab: [
            {
              ...itemPayload,
              id: vocabId,
              createdAt: now,
              updatedAt: now,
            },
            ...current.vocab,
          ],
        });
      }
    },
    [user, persistGuest]
  );

  const toggleVocabMastery = useCallback(
    async (vocabId: string) => {
      const target = vocab.find((v) => v.id === vocabId);
      if (!target) return;
      const nextMastery = cycleMastery(target.mastery);

      if (user) {
        await updateVocabMasteryInCloud(user.uid, vocabId, nextMastery);
      } else {
        const current = guestStateRef.current;
        const now = new Date().toISOString();
        persistGuest({
          ...current,
          vocab: current.vocab.map((v) =>
            v.id === vocabId ? { ...v, mastery: nextMastery, updatedAt: now } : v
          ),
        });
      }
    },
    [vocab, user, persistGuest]
  );

  const updateVocabEntry = useCallback(
    async (
      vocabId: string,
      updates: {
        term: string;
        translation: string;
        transliteration: string;
        example: string;
        level: CEFRLevel;
      }
    ) => {
      const target = vocab.find((v) => v.id === vocabId);
      if (!target) return;

      const nextPayload = {
        userId: user?.uid || 'guest',
        languageCode: target.languageCode,
        term: updates.term.trim().slice(0, 120),
        transliteration: updates.transliteration.trim().slice(0, 120),
        translation: updates.translation.trim().slice(0, 160),
        example: updates.example.trim().slice(0, 240),
        level: updates.level,
        mastery: target.mastery,
      };

      if (user) {
        await saveVocabCardInCloud(user.uid, vocabId, nextPayload);
      } else {
        const current = guestStateRef.current;
        const now = new Date().toISOString();
        persistGuest({
          ...current,
          vocab: current.vocab.map((v) =>
            v.id === vocabId ? { ...v, ...nextPayload, updatedAt: now } : v
          ),
        });
      }
    },
    [vocab, user, persistGuest]
  );

  const removeVocabCard = useCallback(
    async (vocabId: string) => {
      if (user) {
        await deleteVocabCardInCloud(user.uid, vocabId);
      } else {
        const current = guestStateRef.current;
        persistGuest({
          ...current,
          vocab: current.vocab.filter((v) => v.id !== vocabId),
        });
      }
    },
    [user, persistGuest]
  );

  const saveStudyNote = useCallback(
    async (input: { id?: string; languageCode: string; title: string; content: string }) => {
      const noteId =
        input.id || `note_${input.languageCode}_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
      const payload = {
        userId: user?.uid || 'guest',
        languageCode: input.languageCode,
        title: input.title.trim().slice(0, 100),
        content: input.content.trim().slice(0, 2000),
      };

      if (user) {
        await saveStudyNoteInCloud(user.uid, noteId, payload);
      } else {
        const current = guestStateRef.current;
        const now = new Date().toISOString();
        const exists = current.notes.some((n) => n.id === noteId);
        const nextNotes = exists
          ? current.notes.map((n) =>
              n.id === noteId ? { ...n, ...payload, updatedAt: now } : n
            )
          : [
              {
                ...payload,
                id: noteId,
                createdAt: now,
                updatedAt: now,
              },
              ...current.notes,
            ];
        persistGuest({
          ...current,
          notes: nextNotes,
        });
      }
    },
    [user, persistGuest]
  );

  const removeStudyNote = useCallback(
    async (noteId: string) => {
      if (user) {
        await deleteStudyNoteInCloud(user.uid, noteId);
      } else {
        const current = guestStateRef.current;
        persistGuest({
          ...current,
          notes: current.notes.filter((n) => n.id !== noteId),
        });
      }
    },
    [user, persistGuest]
  );

  const addCustomLanguage = useCallback(
    async (nameTr: string, nativeName: string, script: string): Promise<LanguageOption> => {
      const code = slugifyLanguageCode(nameTr);
      const newLang: LanguageOption = {
        code,
        nameTr: nameTr.trim().slice(0, 60),
        nativeName: (nativeName.trim() || nameTr.trim()).slice(0, 60),
        script: script.trim() || 'Latin Alfabesi',
        speechLocale: 'en-US',
        featured: false,
        family: 'Özel Eklenen Dil',
        starterGreeting: nativeName.trim() || nameTr.trim(),
        starterGreetingTr: 'Dinamik yapay zeka müfredatı hazır',
        isCustom: true,
      };

      setCustomLanguages((prev) => {
        const exists = prev.some((l) => l.code === code);
        const next = exists ? prev : [...prev, newLang];
        try {
          window.localStorage.setItem(CUSTOM_LANGS_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });

      if (user) {
        await updateActiveLanguageInCloud(user.uid, code);
        await updateLanguageLevelOnlyInCloud(user.uid, code, newLang.nameTr, 'A0', false);
      } else {
        const current = guestStateRef.current;
        const now = new Date().toISOString();
        persistGuest({
          ...current,
          profile: {
            ...current.profile,
            activeLanguageCode: code,
            updatedAt: now,
          },
          languages: {
            ...current.languages,
            [code]: current.languages[code] || {
              userId: 'guest',
              languageCode: code,
              languageName: newLang.nameTr,
              level: 'A0',
              placementTaken: false,
              xp: 0,
              sessionsCount: 0,
              correctCount: 0,
              totalAnswers: 0,
              weakTopics: [],
              recentPrompts: [],
              createdAt: now,
              updatedAt: now,
            },
          },
        });
      }

      return newLang;
    },
    [user, persistGuest]
  );

  const saveGeminiApiKey = useCallback(
    async (apiKey: string) => {
      setStoredGeminiApiKey(apiKey);
      if (user) {
        await saveGeminiApiKeyInCloud(user.uid, apiKey);
      }
    },
    [user]
  );

  const clearErrors = useCallback(() => {
    setAuthError(null);
    setCloudError(null);
  }, []);

  const value = useMemo<LearnerContextValue>(
    () => ({
      user,
      authReady,
      authLoading,
      authError,
      cloudError,
      profile,
      languages,
      sessions,
      vocab,
      notes,
      customLanguages,
      activeLanguage,
      activeProgress,
      signInWithGoogle,
      signOutUser,
      selectLanguage,
      setLanguageLevel,
      recordCompletedSession,
      saveVocabHighlight,
      updateVocabEntry,
      toggleVocabMastery,
      removeVocabCard,
      saveStudyNote,
      removeStudyNote,
      addCustomLanguage,
      saveGeminiApiKey,
      clearErrors,
    }),
    [
      user,
      authReady,
      authLoading,
      authError,
      cloudError,
      profile,
      languages,
      sessions,
      vocab,
      notes,
      customLanguages,
      activeLanguage,
      activeProgress,
      signInWithGoogle,
      signOutUser,
      selectLanguage,
      setLanguageLevel,
      recordCompletedSession,
      saveVocabHighlight,
      updateVocabEntry,
      toggleVocabMastery,
      removeVocabCard,
      saveStudyNote,
      removeStudyNote,
      addCustomLanguage,
      saveGeminiApiKey,
      clearErrors,
    ]
  );

  return <LearnerContext.Provider value={value}>{children}</LearnerContext.Provider>;
}

export function useLearner() {
  const ctx = useContext(LearnerContext);
  if (!ctx) {
    throw new Error('useLearner must be used inside LearnerProvider');
  }
  return ctx;
}
