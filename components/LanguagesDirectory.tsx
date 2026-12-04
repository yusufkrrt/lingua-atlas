'use client';

import React, { useMemo, useState } from 'react';
import Image from 'next/image';
import { ArrowRight, Plus, Search, Volume2 } from 'lucide-react';
import studyDeskImg from '../src/assets/images/study_studio_desk_1796289871976.jpg';
import { useLearner } from './LearnerProvider';
import { CORE_LANGUAGES, EXPANDED_LANGUAGES } from '@/lib/languages';
import { speakText } from '@/lib/speech';
import type { LanguageOption } from '@/lib/types';

interface LanguagesDirectoryProps {
  onSelectAndGoWorkspace: (languageCode: string) => void;
  onSelectAndGoPlacement: (languageCode: string) => void;
}

export function LanguagesDirectory({
  onSelectAndGoWorkspace,
  onSelectAndGoPlacement,
}: LanguagesDirectoryProps) {
  const { activeLanguage, languages, customLanguages, addCustomLanguage } = useLearner();

  const [query, setQuery] = useState('');
  const [customName, setCustomName] = useState('');
  const [customNative, setCustomNative] = useState('');
  const [customScript, setCustomScript] = useState('Latin Alfabesi');
  const [customError, setCustomError] = useState<string | null>(null);
  const [addingCustom, setAddingCustom] = useState(false);

  const { filteredCore, filteredExpanded } = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr-TR');
    const match = (l: LanguageOption) =>
      !q ||
      l.nameTr.toLocaleLowerCase('tr-TR').includes(q) ||
      l.nativeName.toLocaleLowerCase('tr-TR').includes(q) ||
      l.family.toLocaleLowerCase('tr-TR').includes(q);
    return {
      filteredCore: CORE_LANGUAGES.filter(match),
      filteredExpanded: [...EXPANDED_LANGUAGES, ...customLanguages].filter(match),
    };
  }, [query, customLanguages]);

  const handleCreateCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = customName.trim();
    if (cleanName.length < 2) {
      setCustomError('Lütfen en az 2 harfli geçerli bir dil adı girin (örn. Fince, Çekçe).');
      return;
    }
    setCustomError(null);
    setAddingCustom(true);
    try {
      const created = await addCustomLanguage(cleanName, customNative, customScript);
      setCustomName('');
      setCustomNative('');
      onSelectAndGoWorkspace(created.code);
    } finally {
      setAddingCustom(false);
    }
  };

  const renderLanguageRow = (lang: LanguageOption) => {
    const prog = languages[lang.code];
    const isActive = activeLanguage.code === lang.code;

    return (
      <div
        key={lang.code}
        className={`p-5 rounded-xl border transition-colors flex flex-col justify-between gap-4 ${
          isActive
            ? 'border-sky-700 bg-sky-50/40'
            : 'border-slate-200 bg-white hover:border-slate-300'
        }`}
      >
        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-base font-semibold text-slate-900">{lang.nameTr}</h3>
            <span className="font-mono text-xs tabular-nums text-sky-700">
              {prog?.level || 'A0'}
            </span>
          </div>
          <p className="text-xs text-slate-500">
            {lang.nativeName} · {lang.script} · {lang.family}
          </p>

          <div className="pt-2 flex items-center justify-between gap-2 border-t border-slate-100">
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-800 truncate">{lang.starterGreeting}</p>
              <p className="text-xs text-slate-500 truncate">{lang.starterGreetingTr}</p>
            </div>
            <button
              type="button"
              aria-label={`${lang.nameTr} örnek telaffuzunu dinle`}
              onClick={() => speakText(lang.starterGreeting, lang.speechLocale)}
              className="p-2 text-slate-500 hover:text-sky-700 rounded-md hover:bg-slate-100 shrink-0"
            >
              <Volume2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-2">
          <button
            type="button"
            onClick={() => onSelectAndGoWorkspace(lang.code)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors whitespace-nowrap"
          >
            {isActive ? 'Çalışmaya Devam Et' : 'Dili Seç'}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onSelectAndGoPlacement(lang.code)}
            className="text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
          >
            Seviye Testi
          </button>
        </div>
      </div>
    );
  };

  return (
    <section className="space-y-10">
      {/* Intro Split Banner */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="lg:col-span-7 p-8 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <p className="text-xs text-slate-500">
              5 Çekirdek Başlangıç Dili · 10+ Ek Dünya Dili · Sınırsız Özel Dil
            </p>
            <h1 className="font-display text-3xl font-semibold text-slate-900 tracking-tight text-balance">
              Tek ücretsiz altyapı ile tüm dünya dillerinde anında pratik.
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
              Rusça, İngilizce, Almanca, İspanyolca ve Fransızca ile başlayabilir veya yapay zeka
              destekli çok dilli motorumuz sayesinde Japonca&apos;dan Arapça&apos;ya, hatta kendi
              eklediğiniz herhangi bir dile anında geçiş yapabilirsiniz.
            </p>
          </div>

          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Dil ara"
              placeholder="Dil veya dil ailesi ara (örn. Rusça, Japonca, Slav)..."
              className="w-full h-11 pl-10 pr-4 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-700 focus:bg-white"
            />
          </div>
        </div>

        <div className="lg:col-span-5 relative min-h-[260px] bg-slate-100">
          <Image
            src={studyDeskImg}
            alt="Çok dilli kelime kartları ve dil öğrenme çalışma masası"
            fill
            priority
            loading="eager"
            sizes="(max-width: 1024px) 100vw, 40vw"
            referrerPolicy="no-referrer"
            className="object-cover"
          />
        </div>
      </div>

      {/* 5 Core Starter Languages */}
      <div className="space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-2xl font-semibold text-slate-900">
            5 Başlangıç Dili
          </h2>
          <span className="text-xs text-slate-500">
            Rusça · İngilizce · Almanca · İspanyolca · Fransızca
          </span>
        </div>

        {filteredCore.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredCore.map(renderLanguageRow)}
          </div>
        ) : (
          <p className="text-sm text-slate-500">Aramanızla eşleşen başlangıç dili bulunamadı.</p>
        )}
      </div>

      {/* Expanded Global Languages */}
      <div className="space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-2xl font-semibold text-slate-900">
            Hazır Dünya Dilleri
          </h2>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {filteredExpanded.length} dil
          </span>
        </div>

        {filteredExpanded.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredExpanded.map(renderLanguageRow)}
          </div>
        ) : (
          <p className="text-sm text-slate-500">
            Aramanızla eşleşen hazır dil bulunamadı. Aşağıdan kendi dilinizi ekleyebilirsiniz.
          </p>
        )}
      </div>

      {/* Add ANY custom world language */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
        <div className="space-y-1">
          <h2 className="font-display text-xl font-semibold text-slate-900">
            Listede olmayan bir dil mi öğrenmek istiyorsunuz?
          </h2>
          <p className="text-sm text-slate-600">
            Dinamik altyapımız tüm dilleri destekler. İstediğiniz dili ekleyin, A0&apos;dan
            C1&apos;e müfredat ve seviye testi anında hazırlansın.
          </p>
        </div>

        <form onSubmit={handleCreateCustom} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div>
            <label htmlFor="custom-lang-name" className="block text-xs font-medium text-slate-700 mb-1.5">
              Dil Adı (Türkçe)
            </label>
            <input
              id="custom-lang-name"
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              maxLength={40}
              placeholder="Örn: Fince, Çekçe, Norveççe"
              className="w-full h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-700 focus:bg-white"
            />
          </div>

          <div>
            <label htmlFor="custom-lang-native" className="block text-xs font-medium text-slate-700 mb-1.5">
              Yerel Adı (Opsiyonel)
            </label>
            <input
              id="custom-lang-native"
              type="text"
              value={customNative}
              onChange={(e) => setCustomNative(e.target.value)}
              maxLength={40}
              placeholder="Örn: Suomi, Čeština"
              className="w-full h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-700 focus:bg-white"
            />
          </div>

          <div>
            <label htmlFor="custom-lang-script" className="block text-xs font-medium text-slate-700 mb-1.5">
              Alfabe
            </label>
            <select
              id="custom-lang-script"
              value={customScript}
              onChange={(e) => setCustomScript(e.target.value)}
              className="w-full h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-700"
            >
              <option value="Latin Alfabesi">Latin Alfabesi</option>
              <option value="Kiril Alfabesi">Kiril Alfabesi</option>
              <option value="Arap / Fars Alfabesi">Arap / Fars Alfabesi</option>
              <option value="Doğu Asya Yazısı">Doğu Asya Yazısı</option>
              <option value="Diğer Alfabe (Okunuş Kılavuzlu)">Diğer (Okunuş Kılavuzlu)</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={addingCustom}
            className="h-10 inline-flex items-center justify-center gap-1.5 px-4 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Ekle ve Başla
          </button>
        </form>

        {customError && (
          <p role="alert" className="text-xs text-red-700">
            {customError}
          </p>
        )}
      </div>
    </section>
  );
}
