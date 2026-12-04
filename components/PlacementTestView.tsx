'use client';

import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  Loader2,
  RotateCcw,
  SkipForward,
  Volume2,
  XCircle,
} from 'lucide-react';
import { useLearner } from './LearnerProvider';
import { ALL_PRESET_LANGUAGES, getCEFRDescriptor } from '@/lib/languages';
import { calculatePlacementResult, type PlacementResult } from '@/lib/learning-engine';
import { speakText } from '@/lib/speech';
import {
  formatGeminiClientError,
  generatePlacementTestClient,
  MissingApiKeyError,
} from '@/lib/gemini-client';
import type { PlacementQuestion } from '@/lib/types';

interface PlacementTestViewProps {
  onStartPracticeWithLevel: (languageCode: string) => void;
  onOpenApiKeyModal: () => void;
}

interface PlacementAnswerRecord {
  question: PlacementQuestion;
  chosenOption: string | null;
  isCorrect: boolean;
}

export function PlacementTestView({
  onStartPracticeWithLevel,
  onOpenApiKeyModal,
}: PlacementTestViewProps) {
  const { activeLanguage, customLanguages, selectLanguage, recordCompletedSession } = useLearner();

  const allLanguages = [...ALL_PRESET_LANGUAGES, ...customLanguages];
  const [overrideLangCode, setOverrideLangCode] = useState<string | null>(null);
  const [questions, setQuestions] = useState<PlacementQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<PlacementAnswerRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PlacementResult | null>(null);
  const [earnedXp, setEarnedXp] = useState(0);

  const targetLangCode = overrideLangCode ?? activeLanguage.code;
  const setTargetLangCode = setOverrideLangCode;

  const selectedLang =
    allLanguages.find((l) => l.code === targetLangCode) || activeLanguage;

  const handleStartTest = async () => {
    setLoading(true);
    setError(null);
    setResult(null);
    setAnswers([]);
    setCurrentIndex(0);

    try {
      const generated = await generatePlacementTestClient({
        languageName: selectedLang.nameTr,
        nativeName: selectedLang.nativeName,
        script: selectedLang.script,
        sessionSeed: Math.floor(Math.random() * 1_000_000),
      });
      setQuestions(generated);
    } catch (err) {
      if (err instanceof MissingApiKeyError) {
        onOpenApiKeyModal();
      }
      setError(formatGeminiClientError(err));
    } finally {
      setLoading(false);
    }
  };

  const finishTest = async (finalRecords: PlacementAnswerRecord[]) => {
    const calculated = calculatePlacementResult(
      finalRecords.map((r) => ({
        targetLevel: r.question.targetLevel,
        isCorrect: r.isCorrect,
      }))
    );
    setResult(calculated);

    await selectLanguage(selectedLang.code);
    const saved = await recordCompletedSession({
      languageCode: selectedLang.code,
      languageName: selectedLang.nameTr,
      mode: 'placement',
      level: calculated.recommendedLevel,
      topic: 'CEFR Seviye Belirleme Testi',
      correctCount: calculated.correctCount,
      totalCount: calculated.totalCount,
      missedSkillLabels: finalRecords
        .filter((r) => !r.isCorrect)
        .map((r) => `${r.question.targetLevel} Seviye Yapıları`),
      newPrompts: finalRecords.map((r) => r.question.targetText || r.question.promptTr),
      overrideRecommendedLevel: calculated.recommendedLevel,
      markPlacementTaken: true,
    });
    setEarnedXp(saved.xpEarned);
  };

  const handleSelectAnswer = async (option: string | null) => {
    const q = questions[currentIndex];
    if (!q) return;

    const isCorrect =
      option !== null &&
      option.trim().toLowerCase() === q.correctAnswer.trim().toLowerCase();

    const nextRecords = [...answers, { question: q, chosenOption: option, isCorrect }];
    setAnswers(nextRecords);

    if (currentIndex + 1 < questions.length) {
      setCurrentIndex((i) => i + 1);
    } else {
      await finishTest(nextRecords);
    }
  };

  const resetTest = () => {
    setQuestions([]);
    setAnswers([]);
    setCurrentIndex(0);
    setResult(null);
    setError(null);
  };

  // Result view
  if (result) {
    const descriptor = getCEFRDescriptor(result.recommendedLevel);
    return (
      <section className="max-w-4xl mx-auto space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-6">
          <div className="space-y-2 border-b border-slate-100 pb-6">
            <p className="text-xs text-slate-500">
              Seviye Belirleme Sonucu · {selectedLang.nameTr} ({selectedLang.nativeName})
            </p>
            <div className="flex flex-wrap items-baseline gap-4">
              <h2 className="font-display text-3xl font-semibold text-slate-900">
                Önerilen Seviye: <span className="font-mono text-sky-700">{result.recommendedLevel}</span>
              </h2>
              <span className="text-sm text-slate-600">{descriptor.titleTr}</span>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
              {result.summaryTr}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="p-4 bg-slate-50 border border-slate-100 rounded-lg">
              <p className="text-xs text-slate-500">Doğru Yanıt</p>
              <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1">
                {result.correctCount} / {result.totalCount}
              </p>
            </div>
            <div className="p-4 bg-slate-50 border border-slate-100 rounded-lg">
              <p className="text-xs text-slate-500">Başarı Yüzdesi</p>
              <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1">
                %{result.scorePercent}
              </p>
            </div>
            <div className="p-4 bg-slate-50 border border-slate-100 rounded-lg">
              <p className="text-xs text-slate-500">Kazanılan XP</p>
              <p className="font-mono tabular-nums text-2xl font-semibold text-sky-700 mt-1">
                +{earnedXp}
              </p>
            </div>
          </div>

          {/* Band-by-band breakdown */}
          <div className="space-y-3 pt-2">
            <h3 className="text-sm font-semibold text-slate-900">Seviye Bantlarına Göre Analiz</h3>
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
              {answers.map((rec, idx) => (
                <div
                  key={`${rec.question.id}-${idx}`}
                  className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-slate-900">
                        {rec.question.targetLevel}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
                          rec.isCorrect ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {rec.isCorrect ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Doğru
                          </>
                        ) : (
                          <>
                            <XCircle className="w-3.5 h-3.5" />
                            {rec.chosenOption ? 'Yanlış' : 'Geçildi'}
                          </>
                        )}
                      </span>
                    </div>
                    <p className="text-sm text-slate-800 font-medium">{rec.question.promptTr}</p>
                    <p className="text-xs text-slate-500">
                      Doğru cevap: <span className="text-slate-800">{rec.question.correctAnswer}</span> —{' '}
                      {rec.question.explanationTr}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => onStartPracticeWithLevel(selectedLang.code)}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors whitespace-nowrap"
            >
              {result.recommendedLevel} Seviyesinde Pratiğe Başla
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={resetTest}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              Başka Dil İçin Test Yap
            </button>
          </div>
        </div>
      </section>
    );
  }

  // Active placement question view
  if (questions.length > 0) {
    const q = questions[currentIndex];
    const progressPct = Math.round((currentIndex / questions.length) * 100);

    return (
      <section className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4 text-xs text-slate-500">
          <span>
            {selectedLang.nameTr} Seviye Testi · Ölçülen bant:{' '}
            <strong className="font-mono text-slate-900">{q.targetLevel}</strong>
          </span>
          <span className="font-mono tabular-nums">
            Soru {currentIndex + 1} / {questions.length}
          </span>
        </div>

        <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
          <div
            className="h-full bg-sky-700 transition-transform duration-300 origin-left"
            style={{ transform: `scaleX(${Math.max(0.08, progressPct / 100)})` }}
          />
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex items-start justify-between gap-4">
            <h2 className="font-display text-2xl font-semibold text-slate-900 leading-snug">
              {q.promptTr}
            </h2>
            {q.targetText && (
              <button
                type="button"
                onClick={() => speakText(q.targetText || '', selectedLang.speechLocale)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md whitespace-nowrap shrink-0"
              >
                <Volume2 className="w-3.5 h-3.5 text-sky-700" />
                Dinle
              </button>
            )}
          </div>

          {q.targetText && (
            <div className="p-5 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
              <p className="text-xl font-medium text-slate-900">{q.targetText}</p>
              {q.transliteration && (
                <p className="text-sm font-mono text-slate-500">{q.transliteration}</p>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {q.options.map((opt, idx) => (
              <button
                key={`${opt}-${idx}`}
                type="button"
                onClick={() => void handleSelectAnswer(opt)}
                className="text-left p-4 rounded-lg border border-slate-200 bg-white hover:border-sky-700 hover:bg-sky-50/50 transition-colors flex items-start gap-3"
              >
                <span className="font-mono text-xs text-slate-400 mt-0.5 shrink-0">{idx + 1}.</span>
                <span className="text-sm font-medium text-slate-900">{opt}</span>
              </button>
            ))}
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
            <p className="text-xs text-slate-500">
              Tahmin etmek zorunda değilsiniz; bilmediğiniz soruları geçerek doğru seviyeye
              yerleşebilirsiniz.
            </p>
            <button
              type="button"
              onClick={() => void handleSelectAnswer(null)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap shrink-0"
            >
              <SkipForward className="w-3.5 h-3.5" />
              Bilmiyorum / Geç
            </button>
          </div>
        </div>
      </section>
    );
  }

  // Placement Intro Screen
  return (
    <section className="max-w-4xl mx-auto space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-6">
        <div className="space-y-2 border-b border-slate-100 pb-6">
          <p className="text-xs text-slate-500">Opsiyonel Akıllı Ölçme · A0 — C1</p>
          <h1 className="font-display text-3xl font-semibold text-slate-900 tracking-tight">
            Dinamik Seviye Belirleme Testi
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
            Seçtiğiniz dil için A0&apos;dan C1&apos;e kademeli 6 özgün soru üretilir. Test sonunda
            CEFR seviyeniz otomatik hesaplanır ve tüm dinamik pratikleriniz bu seviyeye göre
            uyarlanır.
          </p>
        </div>

        <div className="space-y-3">
          <label htmlFor="placement-lang-select" className="block text-sm font-semibold text-slate-900">
            Test Edilecek Dili Seçin
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
            {allLanguages.slice(0, 10).map((lang) => {
              const active = lang.code === selectedLang.code;
              return (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => setTargetLangCode(lang.code)}
                  aria-pressed={active}
                  className={`text-left p-3.5 rounded-lg border transition-colors ${
                    active
                      ? 'border-sky-700 bg-sky-50/70 text-slate-900'
                      : 'border-slate-200 bg-white hover:border-slate-300 text-slate-700'
                  }`}
                >
                  <p className="text-sm font-semibold truncate">{lang.nameTr}</p>
                  <p className="text-xs text-slate-500 truncate mt-0.5">{lang.nativeName}</p>
                </button>
              );
            })}
          </div>

          {allLanguages.length > 10 && (
            <div className="pt-2">
              <select
                id="placement-lang-select"
                value={targetLangCode}
                onChange={(e) => setTargetLangCode(e.target.value)}
                className="h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-700"
              >
                {allLanguages.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.nameTr} ({lang.nativeName})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800"
          >
            {error}
          </div>
        )}

        <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
          <div className="text-xs text-slate-500">
            Tahmini süre: 2–3 dakika · 6 kademeli CEFR sorusu · Tamamen ücretsiz
          </div>
          <button
            type="button"
            onClick={() => void handleStartTest()}
            disabled={loading}
            className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Test Hazırlanıyor...
              </>
            ) : (
              <>
                <Compass className="w-4 h-4" />
                {selectedLang.nameTr} Seviye Testini Başlat
              </>
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
