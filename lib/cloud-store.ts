'use client';

import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  sanitizeId,
  sanitizeLangCode,
  sanitizeLanguageProgressPayload,
  sanitizePracticeSessionPayload,
  sanitizeStudyNotePayload,
  sanitizeUserProfilePayload,
  sanitizeVocabPayload,
} from './learning-engine';
import type {
  CEFRLevel,
  LanguageProgress,
  PracticeSessionRecord,
  StudyNote,
  UserProfile,
  VocabCard,
  VocabMastery,
} from './types';

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export async function ensureUserProfile(
  user: User,
  seed?: Partial<UserProfile>
): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid: String(data.uid || user.uid),
        displayName: String(data.displayName || user.displayName || 'Öğrenci'),
        photoURL: data.photoURL ? String(data.photoURL) : undefined,
        activeLanguageCode: String(data.activeLanguageCode || 'ru'),
        totalXp: Number(data.totalXp || 0),
        streakDays: Number(data.streakDays || 0),
        lastPracticeDate: String(data.lastPracticeDate || ''),
        sessionsCompleted: Number(data.sessionsCompleted || 0),
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      };
    }

    const payload = sanitizeUserProfilePayload({
      uid: user.uid,
      displayName: user.displayName || seed?.displayName || 'Öğrenci',
      photoURL: user.photoURL || undefined,
      activeLanguageCode: seed?.activeLanguageCode || 'ru',
      totalXp: seed?.totalXp ?? 0,
      streakDays: seed?.streakDays ?? 0,
      lastPracticeDate: seed?.lastPracticeDate || '',
      sessionsCompleted: seed?.sessionsCompleted ?? 0,
    });

    await setDoc(ref, {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      uid: user.uid,
      displayName: String(payload.displayName),
      photoURL: payload.photoURL ? String(payload.photoURL) : undefined,
      activeLanguageCode: String(payload.activeLanguageCode),
      totalXp: Number(payload.totalXp),
      streakDays: Number(payload.streakDays),
      lastPracticeDate: String(payload.lastPracticeDate),
      sessionsCompleted: Number(payload.sessionsCompleted),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateActiveLanguageInCloud(
  userId: string,
  activeLanguageCode: string
): Promise<void> {
  const path = `users/${userId}`;
  try {
    await updateDoc(doc(db, 'users', userId), {
      activeLanguageCode: sanitizeLangCode(activeLanguageCode),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function upsertLanguageProgressInCloud(
  userId: string,
  progress: Omit<LanguageProgress, 'createdAt' | 'updatedAt'>,
  isExistingDoc: boolean
): Promise<void> {
  const code = sanitizeLangCode(progress.languageCode);
  const path = `users/${userId}/languages/${code}`;
  const ref = doc(db, 'users', userId, 'languages', code);
  const payload = sanitizeLanguageProgressPayload({
    ...progress,
    userId,
    languageCode: code,
  });

  try {
    if (isExistingDoc) {
      await updateDoc(ref, {
        level: payload.level,
        placementTaken: payload.placementTaken,
        xp: payload.xp,
        sessionsCount: payload.sessionsCount,
        correctCount: payload.correctCount,
        totalAnswers: payload.totalAnswers,
        weakTopics: payload.weakTopics,
        recentPrompts: payload.recentPrompts,
        updatedAt: serverTimestamp(),
      });
    } else {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, {
          level: payload.level,
          placementTaken: payload.placementTaken,
          xp: payload.xp,
          sessionsCount: payload.sessionsCount,
          correctCount: payload.correctCount,
          totalAnswers: payload.totalAnswers,
          weakTopics: payload.weakTopics,
          recentPrompts: payload.recentPrompts,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateLanguageLevelOnlyInCloud(
  userId: string,
  languageCode: string,
  languageName: string,
  level: CEFRLevel,
  placementTaken: boolean
): Promise<void> {
  const code = sanitizeLangCode(languageCode);
  const path = `users/${userId}/languages/${code}`;
  const ref = doc(db, 'users', userId, 'languages', code);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        level,
        placementTaken,
        updatedAt: serverTimestamp(),
      });
    } else {
      const payload = sanitizeLanguageProgressPayload({
        userId,
        languageCode: code,
        languageName,
        level,
        placementTaken,
        xp: 0,
        sessionsCount: 0,
        correctCount: 0,
        totalAnswers: 0,
        weakTopics: [],
        recentPrompts: [],
      });
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserStudyTotalsInCloud(
  userId: string,
  totals: {
    activeLanguageCode: string;
    totalXp: number;
    streakDays: number;
    lastPracticeDate: string;
    sessionsCompleted: number;
  }
): Promise<void> {
  const path = `users/${userId}`;
  try {
    await updateDoc(doc(db, 'users', userId), {
      activeLanguageCode: sanitizeLangCode(totals.activeLanguageCode),
      totalXp: Math.min(10000000, Math.max(0, Math.round(totals.totalXp))),
      streakDays: Math.min(36500, Math.max(0, Math.round(totals.streakDays))),
      lastPracticeDate: totals.lastPracticeDate.slice(0, 10),
      sessionsCompleted: Math.min(1000000, Math.max(0, Math.round(totals.sessionsCompleted))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createPracticeSessionInCloud(
  userId: string,
  sessionId: string,
  session: Omit<PracticeSessionRecord, 'id' | 'createdAt'>
): Promise<void> {
  const safeId = sanitizeId(sessionId, 'sess');
  const path = `users/${userId}/sessions/${safeId}`;
  const payload = sanitizePracticeSessionPayload({
    ...session,
    userId,
  });

  try {
    await setDoc(doc(db, 'users', userId, 'sessions', safeId), {
      ...payload,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveVocabCardInCloud(
  userId: string,
  vocabId: string,
  vocab: Omit<VocabCard, 'id' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const safeId = sanitizeId(vocabId, 'vocab');
  const path = `users/${userId}/vocab/${safeId}`;
  const ref = doc(db, 'users', userId, 'vocab', safeId);
  const payload = sanitizeVocabPayload({ ...vocab, userId });

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        term: payload.term,
        transliteration: payload.transliteration,
        translation: payload.translation,
        example: payload.example,
        level: payload.level,
        mastery: payload.mastery,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateVocabMasteryInCloud(
  userId: string,
  vocabId: string,
  mastery: VocabMastery
): Promise<void> {
  const safeId = sanitizeId(vocabId, 'vocab');
  const path = `users/${userId}/vocab/${safeId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'vocab', safeId), {
      mastery,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteVocabCardInCloud(
  userId: string,
  vocabId: string
): Promise<void> {
  const safeId = sanitizeId(vocabId, 'vocab');
  const path = `users/${userId}/vocab/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'vocab', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveStudyNoteInCloud(
  userId: string,
  noteId: string,
  note: Omit<StudyNote, 'id' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const safeId = sanitizeId(noteId, 'note');
  const path = `users/${userId}/notes/${safeId}`;
  const ref = doc(db, 'users', userId, 'notes', safeId);
  const payload = sanitizeStudyNotePayload({ ...note, userId });

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        languageCode: payload.languageCode,
        title: payload.title,
        content: payload.content,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteStudyNoteInCloud(
  userId: string,
  noteId: string
): Promise<void> {
  const safeId = sanitizeId(noteId, 'note');
  const path = `users/${userId}/notes/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'notes', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export const SYSTEM_API_KEY_NOTE_ID = 'system_gemini_api_key';

export async function saveGeminiApiKeyInCloud(userId: string, apiKey: string): Promise<void> {
  const trimmed = apiKey.trim();
  if (!trimmed) {
    await deleteStudyNoteInCloud(userId, SYSTEM_API_KEY_NOTE_ID);
    return;
  }
  await saveStudyNoteInCloud(userId, SYSTEM_API_KEY_NOTE_ID, {
    userId,
    languageCode: 'en',
    title: '__SYSTEM_GEMINI_API_KEY__',
    content: trimmed.slice(0, 500),
  });
}

export function subscribeToLearnerCloudData(
  userId: string,
  callbacks: {
    onProfile: (profile: UserProfile | null) => void;
    onLanguages: (items: Record<string, LanguageProgress>) => void;
    onSessions: (items: PracticeSessionRecord[]) => void;
    onVocab: (items: VocabCard[]) => void;
    onNotes: (items: StudyNote[]) => void;
    onGeminiApiKey?: (apiKey: string) => void;
    onError?: (err: Error) => void;
  }
): () => void {
  const unsubs: Unsubscribe[] = [];

  const profilePath = `users/${userId}`;
  unsubs.push(
    onSnapshot(
      doc(db, 'users', userId),
      (snap) => {
        if (!snap.exists()) {
          callbacks.onProfile(null);
          return;
        }
        const d = snap.data();
        callbacks.onProfile({
          uid: String(d.uid || userId),
          displayName: String(d.displayName || 'Öğrenci'),
          photoURL: d.photoURL ? String(d.photoURL) : undefined,
          activeLanguageCode: String(d.activeLanguageCode || 'ru'),
          totalXp: Number(d.totalXp || 0),
          streakDays: Number(d.streakDays || 0),
          lastPracticeDate: String(d.lastPracticeDate || ''),
          sessionsCompleted: Number(d.sessionsCompleted || 0),
          createdAt: toIsoString(d.createdAt),
          updatedAt: toIsoString(d.updatedAt),
        });
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, profilePath);
        } catch (err) {
          callbacks.onError?.(err as Error);
        }
      }
    )
  );

  const langsPath = `users/${userId}/languages`;
  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', userId, 'languages'), where('userId', '==', userId)),
      (snap) => {
        const map: Record<string, LanguageProgress> = {};
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          const code = String(d.languageCode || docSnap.id);
          map[code] = {
            userId: String(d.userId || userId),
            languageCode: code,
            languageName: String(d.languageName || code),
            level: (d.level as CEFRLevel) || 'A0',
            placementTaken: Boolean(d.placementTaken),
            xp: Number(d.xp || 0),
            sessionsCount: Number(d.sessionsCount || 0),
            correctCount: Number(d.correctCount || 0),
            totalAnswers: Number(d.totalAnswers || 0),
            weakTopics: Array.isArray(d.weakTopics) ? d.weakTopics.map(String) : [],
            recentPrompts: Array.isArray(d.recentPrompts) ? d.recentPrompts.map(String) : [],
            createdAt: toIsoString(d.createdAt),
            updatedAt: toIsoString(d.updatedAt),
          };
        });
        callbacks.onLanguages(map);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, langsPath);
        } catch (err) {
          callbacks.onError?.(err as Error);
        }
      }
    )
  );

  const sessionsPath = `users/${userId}/sessions`;
  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', userId, 'sessions'), where('userId', '==', userId)),
      (snap) => {
        const list: PracticeSessionRecord[] = [];
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          list.push({
            id: docSnap.id,
            userId: String(d.userId || userId),
            languageCode: String(d.languageCode || 'ru'),
            languageName: String(d.languageName || 'Dil'),
            mode: d.mode === 'placement' ? 'placement' : 'practice',
            level: (d.level as CEFRLevel) || 'A0',
            topic: String(d.topic || 'Genel Pratik'),
            scorePercent: Number(d.scorePercent || 0),
            correctCount: Number(d.correctCount || 0),
            totalCount: Number(d.totalCount || 1),
            xpEarned: Number(d.xpEarned || 0),
            recommendedLevel: (d.recommendedLevel as CEFRLevel) || 'A0',
            createdAt: toIsoString(d.createdAt),
          });
        });
        list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        callbacks.onSessions(list.slice(0, 40));
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, sessionsPath);
        } catch (err) {
          callbacks.onError?.(err as Error);
        }
      }
    )
  );

  const vocabPath = `users/${userId}/vocab`;
  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', userId, 'vocab'), where('userId', '==', userId)),
      (snap) => {
        const list: VocabCard[] = [];
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          list.push({
            id: docSnap.id,
            userId: String(d.userId || userId),
            languageCode: String(d.languageCode || 'ru'),
            term: String(d.term || ''),
            transliteration: String(d.transliteration || ''),
            translation: String(d.translation || ''),
            example: String(d.example || ''),
            level: (d.level as CEFRLevel) || 'A0',
            mastery: (d.mastery as VocabMastery) || 'learning',
            createdAt: toIsoString(d.createdAt),
            updatedAt: toIsoString(d.updatedAt),
          });
        });
        list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
        callbacks.onVocab(list);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, vocabPath);
        } catch (err) {
          callbacks.onError?.(err as Error);
        }
      }
    )
  );

  const notesPath = `users/${userId}/notes`;
  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', userId, 'notes'), where('userId', '==', userId)),
      (snap) => {
        const list: StudyNote[] = [];
        let foundApiKey = '';
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          if (docSnap.id === SYSTEM_API_KEY_NOTE_ID) {
            foundApiKey = String(d.content || '').trim();
            return;
          }
          list.push({
            id: docSnap.id,
            userId: String(d.userId || userId),
            languageCode: String(d.languageCode || 'ru'),
            title: String(d.title || ''),
            content: String(d.content || ''),
            createdAt: toIsoString(d.createdAt),
            updatedAt: toIsoString(d.updatedAt),
          });
        });
        list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
        callbacks.onNotes(list);
        callbacks.onGeminiApiKey?.(foundApiKey);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, notesPath);
        } catch (err) {
          callbacks.onError?.(err as Error);
        }
      }
    )
  );

  return () => {
    unsubs.forEach((u) => u());
  };
}
