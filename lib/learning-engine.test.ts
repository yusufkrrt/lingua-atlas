import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculatePlacementResult,
  computeSessionOutcome,
  computeStreak,
  cycleMastery,
  evaluateDeterministicAnswer,
  normalizeAnswer,
  sanitizeLanguageProgressPayload,
  sanitizeUserProfilePayload,
  slugifyLanguageCode,
} from './learning-engine';

test('normalizeAnswer strips punctuation and handles Cyrillic, German, and Turkish cleanly', () => {
  assert.equal(normalizeAnswer('  Привет, как дела?! '), 'привет как дела');
  assert.equal(normalizeAnswer('Guten Tag! Wie geht es Ihnen?'), 'guten tag wie geht es ihnen');
  assert.equal(normalizeAnswer('¡Hola! ¿Cómo estás?'), 'hola cómo estás');
});

test('evaluateDeterministicAnswer matches exact, alternative, and 1-typo long answers', () => {
  assert.equal(evaluateDeterministicAnswer('Привет!', 'Привет').isCorrect, true);
  assert.equal(
    evaluateDeterministicAnswer('Ich möchte einen Kaffee', 'Ich möchte Kaffee', [
      'Ich möchte einen Kaffee',
    ]).isCorrect,
    true
  );
  // 1 minor typo on an 11-char phrase is tolerated
  assert.equal(
    evaluateDeterministicAnswer('Guten Morgn', 'Guten Morgen').isCorrect,
    true
  );
  // Completely wrong answer fails
  assert.equal(
    evaluateDeterministicAnswer('Tschüss', 'Guten Morgen').isCorrect,
    false
  );
  // Empty answer fails
  assert.equal(evaluateDeterministicAnswer('   ', 'Hello').isCorrect, false);
});

test('calculatePlacementResult maps performance across A0..C1 bands accurately', () => {
  const zeroRes = calculatePlacementResult([
    { targetLevel: 'A0', isCorrect: false },
    { targetLevel: 'A1', isCorrect: false },
    { targetLevel: 'A2', isCorrect: false },
    { targetLevel: 'B1', isCorrect: false },
    { targetLevel: 'B2', isCorrect: false },
    { targetLevel: 'C1', isCorrect: false },
  ]);
  assert.equal(zeroRes.recommendedLevel, 'A0');
  assert.equal(zeroRes.scorePercent, 0);

  const a2Res = calculatePlacementResult([
    { targetLevel: 'A0', isCorrect: true },
    { targetLevel: 'A1', isCorrect: true },
    { targetLevel: 'A2', isCorrect: true },
    { targetLevel: 'B1', isCorrect: false },
    { targetLevel: 'B2', isCorrect: false },
    { targetLevel: 'C1', isCorrect: false },
  ]);
  assert.equal(a2Res.recommendedLevel, 'A2');
  assert.equal(a2Res.scorePercent, 50);

  const c1Res = calculatePlacementResult([
    { targetLevel: 'A0', isCorrect: true },
    { targetLevel: 'A1', isCorrect: true },
    { targetLevel: 'A2', isCorrect: true },
    { targetLevel: 'B1', isCorrect: true },
    { targetLevel: 'B2', isCorrect: true },
    { targetLevel: 'C1', isCorrect: true },
  ]);
  assert.equal(c1Res.recommendedLevel, 'C1');
  assert.equal(c1Res.scorePercent, 100);
});

test('computeStreak increments on consecutive days, preserves on same day, and resets on gaps', () => {
  assert.equal(computeStreak('', '2026-12-02', 0), 1);
  assert.equal(computeStreak('2026-12-02', '2026-12-02', 4), 4);
  assert.equal(computeStreak('2026-12-01', '2026-12-02', 4), 5);
  assert.equal(computeStreak('2026-11-28', '2026-12-02', 7), 1);
});

test('computeSessionOutcome bounds weakTopics (<=10), recentPrompts (<=15), and suggests level up', () => {
  const outcome = computeSessionOutcome({
    currentLevel: 'A0',
    correctCount: 5,
    totalCount: 5,
    mode: 'practice',
    existingWeakTopics: Array.from({ length: 12 }, (_, i) => `Konu ${i}`),
    missedSkillLabels: ['Yeni Zayıf Konu'],
    existingRecentPrompts: Array.from({ length: 20 }, (_, i) => `Soru ${i}`),
    newPrompts: ['Yeni Soru A', 'Yeni Soru B'],
    currentLanguageXp: 120,
  });

  assert.equal(outcome.scorePercent, 100);
  assert.equal(outcome.xpEarned, 120); // 20 base + 75 correct + 25 bonus
  assert.equal(outcome.shouldSuggestLevelUp, true);
  assert.equal(outcome.recommendedLevel, 'A1');
  assert.equal(outcome.updatedWeakTopics.length, 10);
  assert.equal(outcome.updatedWeakTopics[0], 'Yeni Zayıf Konu');
  assert.equal(outcome.updatedRecentPrompts.length, 15);
  assert.equal(outcome.updatedRecentPrompts[0], 'Yeni Soru A');
});

test('slugifyLanguageCode and payload sanitizers obey Firestore schema rules', () => {
  assert.equal(slugifyLanguageCode('Fince (Suomi)'), 'custom-fince-suomi');
  assert.equal(slugifyLanguageCode('Çekçe'), 'custom-cekce');
  assert.match(slugifyLanguageCode('Gürcüce / ქართული'), /^[a-z0-9-]+$/);

  const sanitizedProfile = sanitizeUserProfilePayload({
    uid: 'user_123!@#',
    displayName: 'A'.repeat(120),
    activeLanguageCode: 'RU!',
    totalXp: -50,
    streakDays: 999999,
    lastPracticeDate: '2026-12-02-extra',
    sessionsCompleted: 5,
  });
  assert.equal(sanitizedProfile.uid, 'user_123');
  assert.equal((sanitizedProfile.displayName as string).length, 80);
  assert.equal(sanitizedProfile.activeLanguageCode, 'ru');
  assert.equal(sanitizedProfile.totalXp, 0);
  assert.equal(sanitizedProfile.streakDays, 36500);
  assert.equal(sanitizedProfile.lastPracticeDate, '2026-12-02');

  const sanitizedLang = sanitizeLanguageProgressPayload({
    userId: 'user_123',
    languageCode: 'ru',
    languageName: 'Rusça',
    level: 'A1',
    placementTaken: true,
    xp: 240,
    sessionsCount: 3,
    correctCount: 12,
    totalAnswers: 15,
    weakTopics: Array.from({ length: 15 }, (_, i) => `W${i}`),
    recentPrompts: Array.from({ length: 20 }, (_, i) => `P${i}`),
  });
  assert.equal(sanitizedLang.weakTopics.length, 10);
  assert.equal(sanitizedLang.recentPrompts.length, 15);
});

test('cycleMastery transitions learning -> review -> mastered -> learning', () => {
  assert.equal(cycleMastery('learning'), 'review');
  assert.equal(cycleMastery('review'), 'mastered');
  assert.equal(cycleMastery('mastered'), 'learning');
});
