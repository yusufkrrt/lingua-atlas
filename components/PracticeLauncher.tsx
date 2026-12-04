'use client';

import React from 'react';
import { ArrowRight, Compass, Globe2, Loader2, SlidersHorizontal } from 'lucide-react';
import { useLearner } from './LearnerProvider';
import { CEFR_LEVELS, CORE_LANGUAGES, PRACTICE_TOPICS } from '@/lib/languages';
import type { CEFRLevel } from '@/lib/types';

interface PracticeLauncherProps {
  selectedTopicId: string;
  onSelectTopic: (topicId: string) => void;
  customFocus: string;
  onCustomFocusChange: (val: string) => void;
  onStartPractice: () => void;
  onOpenLanguages: () => void;
  onOpenPlacement: () => void;
  isGenerating: boolean;
  errorMessage: string | null;
}

export function PracticeLauncher({
  selectedTopicId,
  onSelectTopic,
  customFocus,
  onCustomFocusChange,
  onStartPractice,
  onOpenLanguages,
  onOpenPlacement,
  isGenerating,
  errorMessage,
}: PracticeLauncherProps) {
  const { activeLanguage, activeProgress, languages, selectLanguage, setLanguageLevel } =
    useLearner();

  const quickLanguages = CORE_LANGUAGES.some((l) => l.code === activeLanguage.code)
    ? CORE_LANGUAGES
    : [...CORE_LANGUAGES, activeLanguage];

  return (
    <section
      aria-labelledby="launcher-heading"
      className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-8"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-100 pb-6">
        <div className="space-y-1">
          <h2
            id="launcher-heading"
            className="font-display text-2xl font-semibold text-slate-900 tracking-tight"
          >
            Dinamik Pratik Oluşturucu
          </h2>
          <p className="text-sm text-slate-600">
            5 başlangıç dili veya dilediğiniz dünya dili için seviyenize özel benzersiz oturum
            hazırlayın.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenLanguages}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-sky-700 hover:text-sky-800 whitespace-nowrap shrink-0"
        >
          <Globe2 className="w-4 h-4 shrink-0" />
          Tüm Dilleri Gör (15+ Dil)
        </button>
      </div>

      {/* Step 1: Language selection */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <span className="text-sm font-semibold text-slate-900">1. Öğrenilecek Dil</span>
          <span className="text-xs text-slate-500">
            Aktif: {activeLanguage.nameTr} · {activeLanguage.script}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {quickLanguages.map((lang) => {
            const isSelected = lang.code === activeLanguage.code;
            const prog = languages[lang.code];
            return (
              <button
                key={lang.code}
                type="button"
                onClick={() => void selectLanguage(lang.code)}
                aria-pressed={isSelected}
                className={`text-left p-4 rounded-lg border transition-colors ${
                  isSelected
                    ? 'border-sky-700 bg-sky-50/70 text-slate-900'
                    : 'border-slate-200 bg-white hover:border-slate-300 text-slate-800'
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-semibold truncate">{lang.nameTr}</span>
                  <span className="font-mono text-xs tabular-nums text-sky-700 shrink-0">
                    {prog?.level || 'A0'}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1 truncate">{lang.nativeName}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 2: Level selection OR placement shortcut */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold text-slate-900">
            2. Seviye Seçimi ({activeLanguage.nameTr})
          </span>
          <button
            type="button"
            onClick={onOpenPlacement}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-700 hover:text-sky-800 whitespace-nowrap"
          >
            <Compass className="w-3.5 h-3.5 shrink-0" />
            Seviyemden emin değilim — Seviye testi yap
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {CEFR_LEVELS.map((item) => {
            const active = activeProgress.level === item.level;
            return (
              <button
                key={item.level}
                type="button"
                onClick={() =>
                  void setLanguageLevel(activeLanguage.code, item.level as CEFRLevel, false)
                }
                aria-pressed={active}
                className={`text-left p-3 rounded-lg border transition-colors ${
                  active
                    ? 'border-sky-700 bg-sky-700 text-white'
                    : 'border-slate-200 bg-slate-50/60 hover:bg-slate-100 text-slate-800'
                }`}
              >
                <div className="font-mono text-sm font-semibold tabular-nums">{item.level}</div>
                <div
                  className={`text-xs mt-0.5 truncate ${
                    active ? 'text-sky-100' : 'text-slate-500'
                  }`}
                >
                  {item.titleTr}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 3: Topic & Custom Focus */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <span className="text-sm font-semibold text-slate-900">3. Odak Konusu ve Senaryo</span>
          <span className="text-xs text-slate-500">
            Çoktan seçmeli · Cümle kurma · Boşluk doldurma · Çeviri
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {PRACTICE_TOPICS.map((topic) => {
            const active = selectedTopicId === topic.id;
            return (
              <button
                key={topic.id}
                type="button"
                onClick={() => onSelectTopic(topic.id)}
                aria-pressed={active}
                className={`text-left p-3.5 rounded-lg border transition-colors ${
                  active
                    ? 'border-sky-700 bg-sky-50/70'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="text-sm font-medium text-slate-900">{topic.labelTr}</div>
                <p className="text-xs text-slate-500 mt-1 line-clamp-1">{topic.focusTr}</p>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-4 pt-2">
          <div className="flex-1">
            <label
              htmlFor="custom-focus-input"
              className="flex items-center gap-1.5 text-xs font-medium text-slate-700 mb-1.5"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400" />
              Opsiyonel özel senaryo (isteğe bağlı)
            </label>
            <input
              id="custom-focus-input"
              type="text"
              value={customFocus}
              onChange={(e) => onCustomFocusChange(e.target.value)}
              maxLength={80}
              placeholder="Örn: Moskova'da kafede sipariş verme, iş mülakatı veya geçmiş zaman"
              className="w-full h-11 px-3.5 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-700 focus:bg-white placeholder:text-slate-400"
            />
          </div>

          <button
            type="button"
            onClick={onStartPractice}
            disabled={isGenerating}
            className="h-11 inline-flex items-center justify-center gap-2 px-6 text-sm font-medium text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                Üretiliyor...
              </>
            ) : (
              <>
                Dinamik Pratik Başlat
                <ArrowRight className="w-4 h-4 shrink-0" />
              </>
            )}
          </button>
        </div>

        {activeProgress.weakTopics.length > 0 && (
          <p className="text-xs text-slate-500 pt-1">
            Önceki pratiklerden pekiştirilecek alanlar:{' '}
            <span className="text-slate-700 font-medium">
              {activeProgress.weakTopics.slice(0, 4).join(' · ')}
            </span>
          </p>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800"
          >
            {errorMessage}
          </div>
        )}
      </div>
    </section>
  );
}
