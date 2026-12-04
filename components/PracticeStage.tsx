'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookmarkPlus,
  BookmarkCheck,
  CheckCircle2,
  HelpCircle,
  Loader2,
  RotateCcw,
  Volume2,
  XCircle,
} from 'lucide-react';
import { useLearner } from './LearnerProvider';
import { evaluateDeterministicAnswer } from '@/lib/learning-engine';
import { speakText } from '@/lib/speech';
import {
  evaluateTranslationClient,
  formatGeminiClientError,
  MissingApiKeyError,
} from '@/lib/gemini-client';
import type {
  CEFRLevel,
  LanguageOption,
  PracticeExercise,
} from '@/lib/types';

interface PracticeStageProps {
  language: LanguageOption;
  level: CEFRLevel;
  topicLabel: string;
  sessionTitle: string;
  exercises: PracticeExercise[];
  onExit: () => void;
  onGenerateAnother: () => void;
  onOpenApiKeyModal: () => void;
}

interface AnswerFeedback {
  isCorrect: boolean;
  score: number;
  correctedAnswer: string;
  explanationTr: string;
  tipTr?: string;
}

const TYPE_LABELS: Record<PracticeExercise['type'], string> = {
  multiple_choice: 'Çoktan Seçmeli',
  sentence_builder: 'Cümle Kurma',
  fill_blank: 'Boşluk Doldurma',
  translation: 'Serbest Çeviri & AI Değerlendirme',
};

export function PracticeStage({
  language,
  level,
  topicLabel,
  sessionTitle,
  exercises,
  onExit,
  onGenerateAnother,
  onOpenApiKeyModal,
}: PracticeStageProps) {
  const { recordCompletedSession, saveVocabHighlight, setLanguageLevel } = useLearner();

  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string>('');
  const [textInput, setTextInput] = useState('');
  const [selectedTileIndices, setSelectedTileIndices] = useState<number[]>([]);
  const [showHint, setShowHint] = useState(false);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [evalError, setEvalError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<AnswerFeedback | null>(null);
  const [savedVocabKeys, setSavedVocabKeys] = useState<Record<string, boolean>>({});

  // Session cumulative tracking
  const [correctCount, setCorrectCount] = useState(0);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [missedSkills, setMissedSkills] = useState<string[]>([]);
  const [completedSummary, setCompletedSummary] = useState<{
    xpEarned: number;
    recommendedLevel: CEFRLevel;
    shouldSuggestLevelUp: boolean;
    scorePercent: number;
    finalCorrect: number;
  } | null>(null);
  const [levelUpApplied, setLevelUpApplied] = useState(false);

  const exercise = exercises[currentIndex];

  const builtSentence = useMemo(() => {
    if (!exercise?.wordBank) return '';
    return selectedTileIndices
      .map((idx) => exercise.wordBank?.[idx] ?? '')
      .filter(Boolean)
      .join(' ');
  }, [exercise, selectedTileIndices]);

  const currentUserAnswer = useMemo(() => {
    if (!exercise) return '';
    if (exercise.type === 'multiple_choice') return selectedOption;
    if (exercise.type === 'sentence_builder') return builtSentence;
    return textInput.trim();
  }, [exercise, selectedOption, builtSentence, textInput]);

  const handleToggleTile = (idx: number) => {
    if (feedback) return;
    setSelectedTileIndices((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
  };

  const handleCheckAnswer = async () => {
    if (!exercise || feedback) return;
    if (!currentUserAnswer) {
      setEvalError('Lütfen devam etmeden önce bir yanıt seçin veya yazın.');
      return;
    }

    setEvalError(null);

    if (exercise.type === 'translation') {
      setIsEvaluating(true);
      try {
        const data = await evaluateTranslationClient({
          languageName: language.nameTr,
          level,
          promptTr: exercise.promptTr,
          expectedAnswer: exercise.correctAnswer,
          userAnswer: currentUserAnswer,
          grammarNoteTr: exercise.grammarNoteTr,
        });

        const fb: AnswerFeedback = {
          isCorrect: data.isCorrect,
          score: data.score,
          correctedAnswer: data.correctedAnswer,
          explanationTr: data.feedbackTr,
          tipTr: data.tipTr,
        };
        setFeedback(fb);
        setAnsweredCount((c) => c + 1);
        if (fb.isCorrect) {
          setCorrectCount((c) => c + 1);
        } else {
          setMissedSkills((prev) => [...prev, exercise.skillLabel]);
        }
      } catch (err) {
        if (err instanceof MissingApiKeyError) {
          onOpenApiKeyModal();
        }
        setEvalError(formatGeminiClientError(err));
      } finally {
        setIsEvaluating(false);
      }
      return;
    }

    const result = evaluateDeterministicAnswer(
      currentUserAnswer,
      exercise.correctAnswer,
      exercise.acceptedAlternatives
    );

    const fb: AnswerFeedback = {
      isCorrect: result.isCorrect,
      score: result.isCorrect ? 100 : Math.round(result.similarity * 100),
      correctedAnswer: exercise.correctAnswer,
      explanationTr: exercise.explanationTr,
    };
    setFeedback(fb);
    setAnsweredCount((c) => c + 1);
    if (fb.isCorrect) {
      setCorrectCount((c) => c + 1);
    } else {
      setMissedSkills((prev) => [...prev, exercise.skillLabel]);
    }
  };

  const handleNext = async () => {
    if (currentIndex + 1 < exercises.length) {
      setCurrentIndex((i) => i + 1);
      setSelectedOption('');
      setTextInput('');
      setSelectedTileIndices([]);
      setShowHint(false);
      setFeedback(null);
      setEvalError(null);
      return;
    }

    const finalCorrect = correctCount;
    const total = exercises.length;
    const scorePercent = Math.round((finalCorrect / Math.max(1, total)) * 100);

    const outcome = await recordCompletedSession({
      languageCode: language.code,
      languageName: language.nameTr,
      mode: 'practice',
      level,
      topic: topicLabel,
      correctCount: finalCorrect,
      totalCount: total,
      missedSkillLabels: missedSkills,
      newPrompts: exercises.map((e) => e.targetText || e.correctAnswer || e.promptTr),
    });

    setCompletedSummary({
      xpEarned: outcome.xpEarned,
      recommendedLevel: outcome.recommendedLevel,
      shouldSuggestLevelUp: outcome.shouldSuggestLevelUp,
      scorePercent,
      finalCorrect,
    });
  };

  const handleSaveVocab = async () => {
    if (!exercise?.vocabHighlight) return;
    const key = `${language.code}:${exercise.vocabHighlight.term}`;
    if (savedVocabKeys[key]) return;
    await saveVocabHighlight(language.code, level, exercise.vocabHighlight);
    setSavedVocabKeys((prev) => ({ ...prev, [key]: true }));
  };

  const handleApplyLevelUp = async () => {
    if (!completedSummary) return;
    await setLanguageLevel(language.code, completedSummary.recommendedLevel, false);
    setLevelUpApplied(true);
  };

  if (completedSummary) {
    return (
      <section className="bg-white border border-slate-200 rounded-xl p-8 max-w-3xl mx-auto space-y-6">
        <div className="space-y-2 border-b border-slate-100 pb-6">
          <p className="text-xs text-slate-500">
            Oturum Tamamlandı · {language.nameTr} · {level} · {topicLabel}
          </p>
          <h2 className="font-display text-3xl font-semibold text-slate-900">
            Harika çalışma! İlerlemeniz kaydedildi.
          </h2>
        </div>

        <div className="grid grid-cols-3 gap-4 py-2">
          <div className="p-4 bg-slate-50 rounded-lg border border-slate-100">
            <p className="text-xs text-slate-500">Başarı Oranı</p>
            <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1">
              %{completedSummary.scorePercent}
            </p>
            <p className="text-xs text-slate-600 tabular-nums mt-0.5">
              {completedSummary.finalCorrect}/{exercises.length} doğru
            </p>
          </div>
          <div className="p-4 bg-slate-50 rounded-lg border border-slate-100">
            <p className="text-xs text-slate-500">Kazanılan XP</p>
            <p className="font-mono tabular-nums text-2xl font-semibold text-sky-700 mt-1">
              +{completedSummary.xpEarned}
            </p>
            <p className="text-xs text-slate-600 mt-0.5">Seviye puanına eklendi</p>
          </div>
          <div className="p-4 bg-slate-50 rounded-lg border border-slate-100">
            <p className="text-xs text-slate-500">Güncel Seviye</p>
            <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1">
              {levelUpApplied ? completedSummary.recommendedLevel : level}
            </p>
            <p className="text-xs text-slate-600 mt-0.5">{language.nameTr}</p>
          </div>
        </div>

        {completedSummary.shouldSuggestLevelUp && !levelUpApplied && (
          <div className="p-5 rounded-lg bg-sky-50 border border-sky-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-slate-900">
                Bir üst seviyeye ({completedSummary.recommendedLevel}) hazırsınız
              </p>
              <p className="text-xs text-slate-600">
                Yüksek doğruluğunuz ve XP birikiminiz sayesinde sonraki pratikleri{' '}
                {completedSummary.recommendedLevel} düzeyinde üretebiliriz.
              </p>
            </div>
            <button
              type="button"
              onClick={handleApplyLevelUp}
              className="px-4 py-2 text-xs font-medium text-white bg-sky-700 hover:bg-sky-800 rounded-lg whitespace-nowrap shrink-0"
            >
              {completedSummary.recommendedLevel} Seviyesine Geç
            </button>
          </div>
        )}

        {missedSkills.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-slate-700">
              Sonraki dinamik sette önceliklendirilecek konular:
            </p>
            <p className="text-sm text-slate-600">
              {Array.from(new Set(missedSkills)).join(' · ')}
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={onGenerateAnother}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" />
            Yeni Benzersiz Pratik Üret
          </button>
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            Çalışma Alanına Dön
          </button>
        </div>
      </section>
    );
  }

  if (!exercise) return null;

  const vocabKey = exercise.vocabHighlight
    ? `${language.code}:${exercise.vocabHighlight.term}`
    : '';
  const isVocabSaved = Boolean(vocabKey && savedVocabKeys[vocabKey]);
  const speakableText = exercise.targetText || (feedback ? exercise.correctAnswer : '');
  const progressPercent = Math.round(((currentIndex + (feedback ? 1 : 0)) / exercises.length) * 100);

  return (
    <section className="space-y-6">
      {/* Top session strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-slate-200 rounded-xl px-5 py-3.5">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onExit}
            aria-label="Pratikten çık"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            Çıkış
          </button>
          <span aria-hidden="true" className="text-slate-300">
            /
          </span>
          <span className="text-sm font-medium text-slate-900 truncate">{sessionTitle}</span>
        </div>

        <div className="flex items-center gap-4 text-xs text-slate-500 font-mono tabular-nums shrink-0">
          <span>
            Soru {currentIndex + 1} / {exercises.length}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {language.nameTr} {level}
          </span>
        </div>
      </div>

      {/* Progress bar */}
      <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
        <div
          className="h-full bg-sky-700 transition-transform duration-300 origin-left"
          style={{ transform: `scaleX(${Math.max(0.05, progressPercent / 100)})` }}
        />
      </div>

      {/* Two-Zone Interactive Sandbox Layout (65% Stage / 35% Concept & Tutor Deck) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Zone: Interactive Exercise Stage */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span className="font-medium text-sky-700">{TYPE_LABELS[exercise.type]}</span>
              <span aria-hidden="true">·</span>
              <span>{exercise.skillLabel}</span>
            </div>

            {speakableText && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => speakText(speakableText, language.speechLocale, false)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap"
                >
                  <Volume2 className="w-3.5 h-3.5 text-sky-700" />
                  Dinle
                </button>
                <button
                  type="button"
                  onClick={() => speakText(speakableText, language.speechLocale, true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors whitespace-nowrap"
                >
                  Yavaş
                </button>
              </div>
            )}
          </div>

          <div className="space-y-3">
            <h3 className="font-display text-2xl font-semibold text-slate-900 leading-snug">
              {exercise.promptTr}
            </h3>

            {exercise.targetText && (
              <div className="p-5 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
                <p className="text-xl font-medium text-slate-900 tracking-tight">
                  {exercise.targetText}
                </p>
                {exercise.transliteration && (
                  <p className="text-sm text-slate-500 font-mono">{exercise.transliteration}</p>
                )}
              </div>
            )}
          </div>

          {/* Interactive Exercise Controls */}
          {exercise.type === 'multiple_choice' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(exercise.options || []).map((option, idx) => {
                const isSelected = selectedOption === option;
                const isRightOption =
                  feedback &&
                  option.trim().toLowerCase() === exercise.correctAnswer.trim().toLowerCase();
                const isWrongSelection = feedback && isSelected && !feedback.isCorrect;

                let stateClasses =
                  'border-slate-200 bg-white hover:border-slate-300 text-slate-800';
                if (isRightOption) {
                  stateClasses = 'border-emerald-600 bg-emerald-50 text-emerald-950';
                } else if (isWrongSelection) {
                  stateClasses = 'border-red-600 bg-red-50 text-red-950';
                } else if (isSelected) {
                  stateClasses = 'border-sky-700 bg-sky-50/80 text-slate-900';
                }

                return (
                  <button
                    key={`${option}-${idx}`}
                    type="button"
                    disabled={Boolean(feedback)}
                    onClick={() => setSelectedOption(option)}
                    aria-pressed={isSelected}
                    className={`text-left p-4 rounded-lg border transition-colors flex items-start gap-3 ${stateClasses}`}
                  >
                    <span className="font-mono text-xs text-slate-400 mt-0.5 shrink-0">
                      {idx + 1}.
                    </span>
                    <span className="text-sm font-medium leading-snug">{option}</span>
                  </button>
                );
              })}
            </div>
          )}

          {exercise.type === 'sentence_builder' && (
            <div className="space-y-4">
              <div className="min-h-[68px] p-4 rounded-lg border border-dashed border-slate-300 bg-slate-50/70 flex flex-wrap items-center gap-2">
                {selectedTileIndices.length === 0 ? (
                  <span className="text-sm text-slate-400">
                    Aşağıdaki kelimelere sırayla tıklayarak cümleyi kurun...
                  </span>
                ) : (
                  selectedTileIndices.map((tileIdx) => (
                    <button
                      key={`selected-${tileIdx}`}
                      type="button"
                      disabled={Boolean(feedback)}
                      onClick={() => handleToggleTile(tileIdx)}
                      className="px-3.5 py-2 text-sm font-medium bg-sky-700 text-white rounded-md hover:bg-sky-800 transition-colors"
                    >
                      {exercise.wordBank?.[tileIdx]}
                    </button>
                  ))
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {(exercise.wordBank || []).map((word, idx) => {
                  const used = selectedTileIndices.includes(idx);
                  return (
                    <button
                      key={`bank-${word}-${idx}`}
                      type="button"
                      disabled={used || Boolean(feedback)}
                      onClick={() => handleToggleTile(idx)}
                      className={`px-3.5 py-2 text-sm font-medium rounded-md border transition-colors ${
                        used
                          ? 'border-slate-100 bg-slate-100 text-slate-300 cursor-default'
                          : 'border-slate-200 bg-white hover:border-sky-700 text-slate-800'
                      }`}
                    >
                      {word}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {(exercise.type === 'fill_blank' || exercise.type === 'translation') && (
            <div className="space-y-2">
              <label htmlFor="exercise-answer-input" className="text-xs font-medium text-slate-700">
                {exercise.type === 'fill_blank'
                  ? 'Boşluğa gelecek kelimeyi yazın'
                  : `${language.nameTr} çevirinizi veya yanıtınızı yazın`}
              </label>
              <input
                id="exercise-answer-input"
                type="text"
                disabled={Boolean(feedback) || isEvaluating}
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !feedback) {
                    e.preventDefault();
                    void handleCheckAnswer();
                  }
                }}
                placeholder={
                  exercise.type === 'fill_blank'
                    ? 'Eksik kelimeyi buraya yazın...'
                    : `${language.nameTr} olarak yazın...`
                }
                className="w-full h-12 px-4 text-base text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-700 disabled:bg-slate-50"
              />
            </div>
          )}

          {evalError && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800"
            >
              {evalError}
            </div>
          )}

          {/* Dual-Coded Semantic Feedback Banner */}
          {feedback && (
            <div
              role="status"
              className={`p-5 rounded-lg border space-y-3 ${
                feedback.isCorrect
                  ? 'bg-emerald-50/70 border-emerald-200'
                  : 'bg-red-50/70 border-red-200'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div
                  className={`flex items-center gap-2 text-sm font-semibold ${
                    feedback.isCorrect ? 'text-emerald-800' : 'text-red-800'
                  }`}
                >
                  {feedback.isCorrect ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 shrink-0" />
                  )}
                  <span>
                    {feedback.isCorrect ? 'Doğru Yanıt' : 'Düzeltme Gerekli'} · Puan:{' '}
                    <span className="font-mono tabular-nums">{feedback.score}/100</span>
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => speakText(feedback.correctedAnswer, language.speechLocale, false)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-900 whitespace-nowrap"
                >
                  <Volume2 className="w-3.5 h-3.5 text-sky-700" />
                  Doğrusunu Dinle
                </button>
              </div>

              <div className="text-sm text-slate-900">
                <span className="text-slate-500">Doğru ifade: </span>
                <span className="font-semibold">{feedback.correctedAnswer}</span>
              </div>

              <p className="text-sm text-slate-700 leading-relaxed">{feedback.explanationTr}</p>
              {feedback.tipTr && (
                <p className="text-xs text-slate-600 leading-relaxed">İpucu: {feedback.tipTr}</p>
              )}
            </div>
          )}

          {/* Primary Action Footer */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-100">
            {feedback && exercise.vocabHighlight ? (
              <button
                type="button"
                onClick={handleSaveVocab}
                disabled={isVocabSaved}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-sky-700 disabled:text-emerald-700 whitespace-nowrap"
              >
                {isVocabSaved ? (
                  <>
                    <BookmarkCheck className="w-4 h-4 shrink-0" />
                    Kelime Defterine Eklendi ({exercise.vocabHighlight.term})
                  </>
                ) : (
                  <>
                    <BookmarkPlus className="w-4 h-4 shrink-0" />
                    Deftere Kaydet: {exercise.vocabHighlight.term}
                  </>
                )}
              </button>
            ) : (
              <span className="text-xs text-slate-400">
                Yanıtı kontrol ettikten sonra kelime kartı açılır
              </span>
            )}

            {!feedback ? (
              <button
                type="button"
                onClick={() => void handleCheckAnswer()}
                disabled={isEvaluating}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
              >
                {isEvaluating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Değerlendiriliyor...
                  </>
                ) : (
                  'Yanıtı Kontrol Et'
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleNext()}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
              >
                {currentIndex + 1 < exercises.length ? 'Sonraki Soru' : 'Oturumu Tamamla'}
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Right Zone: Concept & Tutor Deck */}
        <aside className="lg:col-span-4 space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="space-y-1">
              <h4 className="text-sm font-semibold text-slate-900">Dilbilgisi ve Bağlam Notu</h4>
              <p className="text-sm text-slate-600 leading-relaxed">{exercise.grammarNoteTr}</p>
            </div>

            <div className="pt-4 border-t border-slate-100 space-y-2.5">
              <button
                type="button"
                onClick={() => setShowHint((v) => !v)}
                aria-expanded={showHint}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-700 hover:text-sky-800"
              >
                <HelpCircle className="w-4 h-4 shrink-0" />
                {showHint ? 'İpucunu Gizle' : 'İpucu Göster'}
              </button>
              {showHint && (
                <p className="text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3.5 leading-relaxed">
                  {exercise.hintTr}
                </p>
              )}
            </div>

            {exercise.vocabHighlight && (
              <div className="pt-4 border-t border-slate-100 space-y-1.5">
                <p className="text-xs text-slate-500">Öne Çıkan Kelime</p>
                {feedback ? (
                  <>
                    <p className="text-base font-semibold text-slate-900">
                      {exercise.vocabHighlight.term}
                    </p>
                    {exercise.vocabHighlight.transliteration && (
                      <p className="text-xs font-mono text-slate-500">
                        {exercise.vocabHighlight.transliteration}
                      </p>
                    )}
                    <p className="text-sm text-slate-700">{exercise.vocabHighlight.translation}</p>
                    {exercise.vocabHighlight.example && (
                      <p className="text-xs text-slate-500 italic pt-1">
                        {exercise.vocabHighlight.example}
                      </p>
                    )}
                  </>
                ) : (
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Soruyu yanıtladıktan sonra bu ifadenin okunuşu, anlamı ve örnek cümlesi burada
                    açılacak.
                  </p>
                )}
              </div>
            )}

            <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 font-mono tabular-nums">
              <span>Bu oturumda doğru</span>
              <span className="font-semibold text-slate-900">
                {correctCount} / {answeredCount}
              </span>
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}
