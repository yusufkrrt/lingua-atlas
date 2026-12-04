'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Cloud,
  LogIn,
  Trash2,
  Volume2,
  BookOpen,
} from 'lucide-react';
import { useLearner } from './LearnerProvider';
import { getCEFRDescriptor, getLanguageByCode } from '@/lib/languages';
import { speakText } from '@/lib/speech';
import type { VocabMastery } from '@/lib/types';

interface ProgressDashboardProps {
  onPracticeLanguage: (languageCode: string) => void;
  onOpenNotebook: () => void;
}

const MASTERY_LABELS: Record<VocabMastery, string> = {
  learning: 'Öğreniliyor',
  review: 'Tekrar Et',
  mastered: 'Öğrenildi',
};

export function ProgressDashboard({
  onPracticeLanguage,
  onOpenNotebook,
}: ProgressDashboardProps) {
  const {
    user,
    profile,
    languages,
    sessions,
    vocab,
    customLanguages,
    signInWithGoogle,
    toggleVocabMastery,
    removeVocabCard,
  } = useLearner();

  const [vocabFilter, setVocabFilter] = useState<string>('all');

  const trackedLanguages = useMemo(() => {
    return Object.values(languages).sort((a, b) => b.xp - a.xp);
  }, [languages]);

  const filteredVocab = useMemo(() => {
    if (vocabFilter === 'all') return vocab;
    return vocab.filter((v) => v.languageCode === vocabFilter);
  }, [vocab, vocabFilter]);

  const vocabLanguageCodes = useMemo(() => {
    return Array.from(new Set(vocab.map((v) => v.languageCode)));
  }, [vocab]);

  return (
    <section className="space-y-8">
      {/* Cloud Sync Banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Cloud className="w-4 h-4 text-sky-700" />
            <span>
              {user
                ? `Google hesabı bağlı · ${user.email || user.displayName}`
                : 'Misafir yerel depolama modu'}
            </span>
          </div>
          <h1 className="font-display text-3xl font-semibold text-slate-900 tracking-tight">
            İlerleme ve Kelime Defteri
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            {user
              ? 'Tüm dil seviyeleriniz, pratik geçmişiniz ve kelime kartlarınız Firestore bulut veritabanında güvenle senkronize ediliyor.'
              : 'İlerlemeniz şu an bu tarayıcıda tutuluyor. Google ile giriş yaparak verilerinizi buluta taşıyabilir ve her cihazdan devam edebilirsiniz.'}
          </p>
        </div>

        {!user && (
          <button
            type="button"
            onClick={signInWithGoogle}
            className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <LogIn className="w-4 h-4" />
            Google ile Buluta Kaydet
          </button>
        )}
      </div>

      {/* Overall KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 bg-white border border-slate-200 rounded-xl p-6">
        <div className="space-y-1">
          <p className="text-xs text-slate-500">Toplam XP</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900">
            {profile.totalXp.toLocaleString('tr-TR')}
          </p>
        </div>
        <div className="space-y-1 lg:border-l lg:border-slate-100 lg:pl-6">
          <p className="text-xs text-slate-500">Günlük Seri</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900">
            {profile.streakDays} gün
          </p>
        </div>
        <div className="space-y-1 lg:border-l lg:border-slate-100 lg:pl-6">
          <p className="text-xs text-slate-500">Tamamlanan Oturum</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900">
            {profile.sessionsCompleted}
          </p>
        </div>
        <div className="space-y-1 lg:border-l lg:border-slate-100 lg:pl-6">
          <p className="text-xs text-slate-500">Kayıtlı Kelime</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900">
            {vocab.length}
          </p>
        </div>
      </div>

      {/* Per-Language Progress Table */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-xl font-semibold text-slate-900">
            Dil Bazlı Seviye ve Ustalık
          </h2>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {trackedLanguages.length} dil takip ediliyor
          </span>
        </div>

        {trackedLanguages.length === 0 ? (
          <p className="text-sm text-slate-500">
            Henüz kayıtlı dil ilerlemeniz yok. İlk pratiğinizi başlattığınızda burada görünecektir.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {trackedLanguages.map((item) => {
              const descriptor = getCEFRDescriptor(item.level);
              const accuracy =
                item.totalAnswers > 0
                  ? Math.round((item.correctCount / item.totalAnswers) * 100)
                  : null;
              const progressPct = Math.min(
                100,
                Math.round((item.xp / Math.max(1, descriptor.xpTarget)) * 100)
              );

              return (
                <div
                  key={item.languageCode}
                  className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-semibold text-slate-900">
                        {item.languageName}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="font-mono text-xs font-semibold text-sky-700">
                        {item.level} ({descriptor.titleTr})
                      </span>
                      {item.placementTaken && (
                        <>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span className="text-xs text-emerald-700">Testle doğrulandı</span>
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-3 max-w-md pt-1">
                      <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-sky-700 rounded-full"
                          style={{ width: `${Math.max(4, progressPct)}%` }}
                        />
                      </div>
                      <span className="font-mono text-xs tabular-nums text-slate-500 shrink-0">
                        {item.xp} / {descriptor.xpTarget} XP
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-6 shrink-0">
                    <div className="text-right font-mono tabular-nums">
                      <p className="text-sm font-medium text-slate-900">
                        {accuracy !== null ? `%${accuracy}` : '—'}
                      </p>
                      <p className="text-xs text-slate-500">{item.sessionsCount} oturum</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onPracticeLanguage(item.languageCode)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                    >
                      Pratik Yap
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Vocabulary Notebook + Recent Sessions Two-Column Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Vocabulary Notebook */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-sky-700" />
                <h2 className="font-display text-xl font-semibold text-slate-900">
                  Kelime Defteri
                </h2>
              </div>
              <button
                type="button"
                onClick={onOpenNotebook}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-md transition-colors whitespace-nowrap"
              >
                Sözlüğü Aç / Kelime Ekle
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            {vocabLanguageCodes.length > 1 && (
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setVocabFilter('all')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    vocabFilter === 'all'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Tümü
                </button>
                {vocabLanguageCodes.map((code) => {
                  const lang = getLanguageByCode(code, customLanguages);
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setVocabFilter(code)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        vocabFilter === code
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {lang.nameTr}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {filteredVocab.length === 0 ? (
            <div className="p-6 bg-slate-50 border border-slate-100 rounded-lg text-sm text-slate-600">
              Henüz kayıtlı kelimeniz yok. Dinamik pratik sırasında beğendiğiniz ifadelerin altındaki{' '}
              <strong className="font-medium text-slate-800">Deftere Kaydet</strong> düğmesine
              tıklayarak kişisel sözlüğünüzü oluşturabilirsiniz.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredVocab.map((card) => {
                const lang = getLanguageByCode(card.languageCode, customLanguages);
                return (
                  <div
                    key={card.id}
                    className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="text-base font-semibold text-slate-900">{card.term}</span>
                        {card.transliteration && (
                          <span className="text-xs font-mono text-slate-500">
                            ({card.transliteration})
                          </span>
                        )}
                        <span aria-hidden="true" className="text-slate-300">
                          —
                        </span>
                        <span className="text-sm text-slate-700">{card.translation}</span>
                      </div>
                      <p className="text-xs text-slate-500">
                        {lang.nameTr} · {card.level}
                        {card.example ? ` · "${card.example}"` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        aria-label={`${card.term} telaffuzunu dinle`}
                        onClick={() => speakText(card.term, lang.speechLocale)}
                        className="p-2 text-slate-500 hover:text-sky-700 rounded-md hover:bg-slate-100"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => void toggleVocabMastery(card.id)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                          card.mastery === 'mastered'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : card.mastery === 'review'
                              ? 'border-amber-200 bg-amber-50 text-amber-800'
                              : 'border-slate-200 bg-slate-50 text-slate-700'
                        }`}
                      >
                        {MASTERY_LABELS[card.mastery]}
                      </button>

                      <button
                        type="button"
                        aria-label={`${card.term} kelimesini sil`}
                        onClick={() => void removeVocabCard(card.id)}
                        className="p-2 text-slate-400 hover:text-red-700 rounded-md hover:bg-red-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Recent Practice Sessions */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-display text-xl font-semibold text-slate-900">Son Oturumlar</h2>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {sessions.length} kayıt
            </span>
          </div>

          {sessions.length === 0 ? (
            <div className="p-6 bg-slate-50 border border-slate-100 rounded-lg text-sm text-slate-600">
              Tamamlanan pratik ve seviye testi oturumlarınız tarih ve başarı oranlarıyla burada
              listelenecektir.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {sessions.slice(0, 10).map((s) => (
                <div key={s.id} className="py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {s.languageName} · {s.topic}
                    </p>
                    <p className="text-xs text-slate-500">
                      {s.mode === 'placement' ? 'Seviye Testi' : 'Dinamik Pratik'} · {s.level} ·{' '}
                      {new Date(s.createdAt).toLocaleDateString('tr-TR')}
                    </p>
                  </div>
                  <div className="text-right font-mono tabular-nums shrink-0">
                    <p className="text-sm font-semibold text-slate-900">%{s.scorePercent}</p>
                    <p className="text-xs text-sky-700">+{s.xpEarned} XP</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
