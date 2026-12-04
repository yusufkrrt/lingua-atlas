'use client';

import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Loader2,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { useLearner } from './LearnerProvider';
import { ALL_PRESET_LANGUAGES, getLanguageByCode } from '@/lib/languages';
import {
  enrichVocabWordClient,
  formatGeminiClientError,
  MissingApiKeyError,
} from '@/lib/gemini-client';
import { speakText } from '@/lib/speech';
import type { CEFRLevel, VocabCard, VocabMastery } from '@/lib/types';

interface VocabNotebookProps {
  onOpenApiKeyModal: () => void;
}

const MASTERY_LABELS: Record<VocabMastery, string> = {
  learning: 'Öğreniliyor',
  review: 'Tekrar Et',
  mastered: 'Öğrenildi',
};

const LEVELS: CEFRLevel[] = ['A0', 'A1', 'A2', 'B1', 'B2', 'C1'];

function hasRealTranslation(translation: string): boolean {
  const t = translation.trim();
  return Boolean(t && t !== '—' && t !== '-');
}

export function VocabNotebook({ onOpenApiKeyModal }: VocabNotebookProps) {
  const {
    vocab,
    activeLanguage,
    activeProgress,
    customLanguages,
    saveVocabHighlight,
    updateVocabEntry,
    toggleVocabMastery,
    removeVocabCard,
  } = useLearner();

  const allLanguages = useMemo(
    () => [...ALL_PRESET_LANGUAGES, ...customLanguages],
    [customLanguages]
  );

  // Filters
  const [selectedLangFilter, setSelectedLangFilter] = useState<string>('all');
  const [masteryFilter, setMasteryFilter] = useState<'all' | VocabMastery>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Quick Add Form
  const [formLangCode, setFormLangCode] = useState<string>(activeLanguage.code);
  const [termInput, setTermInput] = useState('');
  const [translationInput, setTranslationInput] = useState('');
  const [isAddingWithAi, setIsAddingWithAi] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formNotice, setFormNotice] = useState<string | null>(null);

  // Per-card AI enrichment & inline editing state
  const [enrichingIds, setEnrichingIds] = useState<Record<string, boolean>>({});
  const [cardErrors, setCardErrors] = useState<Record<string, string>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    term: string;
    translation: string;
    transliteration: string;
    example: string;
    level: CEFRLevel;
  } | null>(null);

  const effectiveFormLangCode =
    selectedLangFilter !== 'all' ? selectedLangFilter : formLangCode;
  const effectiveFormLang = getLanguageByCode(effectiveFormLangCode, customLanguages);

  const vocabCountsByLang = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const card of vocab) {
      counts[card.languageCode] = (counts[card.languageCode] || 0) + 1;
    }
    return counts;
  }, [vocab]);

  const languagesWithWords = useMemo(() => {
    return Object.keys(vocabCountsByLang).sort(
      (a, b) => (vocabCountsByLang[b] || 0) - (vocabCountsByLang[a] || 0)
    );
  }, [vocabCountsByLang]);

  const filteredVocab = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return vocab.filter((card) => {
      if (selectedLangFilter !== 'all' && card.languageCode !== selectedLangFilter) {
        return false;
      }
      if (masteryFilter !== 'all' && card.mastery !== masteryFilter) {
        return false;
      }
      if (q) {
        const hay = `${card.term} ${card.translation} ${card.transliteration} ${card.example}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [vocab, selectedLangFilter, masteryFilter, searchQuery]);

  const handleQuickSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTerm = termInput.trim();
    if (!cleanTerm) {
      setFormError('Lütfen kaydetmek istediğiniz kelime veya ifadeyi yazın.');
      return;
    }
    setFormError(null);
    setFormNotice(null);

    const duplicate = vocab.some(
      (v) =>
        v.languageCode === effectiveFormLang.code &&
        v.term.toLowerCase() === cleanTerm.toLowerCase()
    );
    if (duplicate) {
      setFormError(`"${cleanTerm}" zaten ${effectiveFormLang.nameTr} sözlüğünüzde kayıtlı.`);
      return;
    }

    await saveVocabHighlight(effectiveFormLang.code, activeProgress.level, {
      term: cleanTerm,
      translation: translationInput.trim() || '—',
      transliteration: '',
      example: '',
    });

    setTermInput('');
    setTranslationInput('');
    setFormNotice(`"${cleanTerm}" ${effectiveFormLang.nameTr} sözlüğüne eklendi.`);
  };

  const handleAddWithAi = async () => {
    const cleanTerm = termInput.trim();
    if (!cleanTerm) {
      setFormError('AI ile detaylandırmak için önce bir kelime veya ifade yazın.');
      return;
    }

    const duplicate = vocab.some(
      (v) =>
        v.languageCode === effectiveFormLang.code &&
        v.term.toLowerCase() === cleanTerm.toLowerCase()
    );
    if (duplicate) {
      setFormError(`"${cleanTerm}" zaten ${effectiveFormLang.nameTr} sözlüğünüzde kayıtlı.`);
      return;
    }

    setFormError(null);
    setFormNotice(null);
    setIsAddingWithAi(true);

    try {
      const enriched = await enrichVocabWordClient({
        term: cleanTerm,
        languageName: effectiveFormLang.nameTr,
        nativeName: effectiveFormLang.nativeName,
        script: effectiveFormLang.script,
        existingTranslation: translationInput.trim(),
      });

      await saveVocabHighlight(effectiveFormLang.code, enriched.level, {
        term: cleanTerm,
        translation: enriched.translation,
        transliteration: enriched.transliteration,
        example: enriched.example,
      });

      setTermInput('');
      setTranslationInput('');
      setFormNotice(
        `"${cleanTerm}" AI analiziyle (anlam, telaffuz ve örnek cümle) sözlüğe eklendi.`
      );
    } catch (err) {
      if (err instanceof MissingApiKeyError) {
        onOpenApiKeyModal();
      }
      setFormError(formatGeminiClientError(err));
    } finally {
      setIsAddingWithAi(false);
    }
  };

  const handleEnrichCard = async (card: VocabCard) => {
    const lang = getLanguageByCode(card.languageCode, customLanguages);
    setEnrichingIds((prev) => ({ ...prev, [card.id]: true }));
    setCardErrors((prev) => {
      const next = { ...prev };
      delete next[card.id];
      return next;
    });

    try {
      const enriched = await enrichVocabWordClient({
        term: card.term,
        languageName: lang.nameTr,
        nativeName: lang.nativeName,
        script: lang.script,
        existingTranslation: hasRealTranslation(card.translation) ? card.translation : '',
      });

      await updateVocabEntry(card.id, {
        term: card.term,
        translation: enriched.translation,
        transliteration: enriched.transliteration,
        example: enriched.example,
        level: enriched.level,
      });
    } catch (err) {
      if (err instanceof MissingApiKeyError) {
        onOpenApiKeyModal();
      }
      setCardErrors((prev) => ({ ...prev, [card.id]: formatGeminiClientError(err) }));
    } finally {
      setEnrichingIds((prev) => ({ ...prev, [card.id]: false }));
    }
  };

  const startEditing = (card: VocabCard) => {
    setEditingId(card.id);
    setEditDraft({
      term: card.term,
      translation: hasRealTranslation(card.translation) ? card.translation : '',
      transliteration: card.transliteration || '',
      example: card.example || '',
      level: card.level,
    });
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditDraft(null);
  };

  const saveEdit = async (cardId: string) => {
    if (!editDraft || !editDraft.term.trim()) return;
    await updateVocabEntry(cardId, {
      term: editDraft.term.trim(),
      translation: editDraft.translation.trim() || '—',
      transliteration: editDraft.transliteration.trim(),
      example: editDraft.example.trim(),
      level: editDraft.level,
    });
    setEditingId(null);
    setEditDraft(null);
  };

  return (
    <section className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <BookOpen className="w-4 h-4 text-sky-700" />
            <span>Kişisel Çok Dilli Sözlük</span>
          </div>
          <h1 className="font-display text-3xl font-semibold text-slate-900 tracking-tight">
            Kelime Defteri ve AI Sözlük
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Öğrendiğiniz kelimeleri dil bazlı filtreleyerek ister anlamıyla ister sade şekilde
            kaydedin. İstediğiniz zaman <strong className="font-medium text-slate-800">AI ile Detaylandır</strong>{' '}
            butonuna basarak anlamını, telaffuzunu ve cümle içi kullanımını getirin.
          </p>
        </div>

        <div className="flex items-center gap-4 shrink-0 font-mono tabular-nums">
          <div className="px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-center">
            <p className="text-xl font-semibold text-slate-900">{vocab.length}</p>
            <p className="text-[11px] text-slate-500">Toplam Kelime</p>
          </div>
          <div className="px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-center">
            <p className="text-xl font-semibold text-sky-700">{languagesWithWords.length}</p>
            <p className="text-[11px] text-slate-500">Aktif Dil</p>
          </div>
        </div>
      </div>

      {/* Add Word Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Yeni Kelime Kaydet
          </h2>
          <span className="text-xs text-slate-500">
            Anlam alanı isteğe bağlıdır — boş bırakıp sonra AI ile doldurabilirsiniz.
          </span>
        </div>

        <form onSubmit={(e) => void handleQuickSave(e)} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            {/* Language Picker */}
            <div className="md:col-span-3 space-y-1">
              <label htmlFor="vocab-add-lang" className="block text-xs font-medium text-slate-700">
                Hedef Dil
              </label>
              <select
                id="vocab-add-lang"
                value={effectiveFormLang.code}
                onChange={(e) => {
                  setFormLangCode(e.target.value);
                  if (selectedLangFilter !== 'all') {
                    setSelectedLangFilter(e.target.value);
                  }
                }}
                className="w-full h-11 px-3 text-sm bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-700"
              >
                {allLanguages.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.nameTr} ({lang.nativeName})
                  </option>
                ))}
              </select>
            </div>

            {/* Word / Phrase */}
            <div className="md:col-span-4 space-y-1">
              <label htmlFor="vocab-add-term" className="block text-xs font-medium text-slate-700">
                Kelime veya İfade <span className="text-red-600">*</span>
              </label>
              <input
                id="vocab-add-term"
                type="text"
                value={termInput}
                onChange={(e) => setTermInput(e.target.value)}
                placeholder={`Örn. ${effectiveFormLang.starterGreeting}`}
                disabled={isAddingWithAi}
                className="w-full h-11 px-3.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-700 disabled:bg-slate-50"
              />
            </div>

            {/* Optional Meaning */}
            <div className="md:col-span-5 space-y-1">
              <label
                htmlFor="vocab-add-translation"
                className="block text-xs font-medium text-slate-700"
              >
                Anlamı <span className="text-slate-400 font-normal">(İsteğe bağlı)</span>
              </label>
              <input
                id="vocab-add-translation"
                type="text"
                value={translationInput}
                onChange={(e) => setTranslationInput(e.target.value)}
                placeholder="Boş bırakabilir veya Türkçe anlamını yazabilirsiniz..."
                disabled={isAddingWithAi}
                className="w-full h-11 px-3.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-700 disabled:bg-slate-50"
              />
            </div>
          </div>

          {formError && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800"
            >
              {formError}
            </div>
          )}

          {formNotice && (
            <div
              role="status"
              className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800"
            >
              {formNotice}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2.5">
            <button
              type="submit"
              disabled={isAddingWithAi}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-60 rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" />
              Sade Kaydet
            </button>

            <button
              type="button"
              onClick={() => void handleAddWithAi()}
              disabled={isAddingWithAi}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-60 rounded-lg transition-colors"
            >
              {isAddingWithAi ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  AI Analiz Ediyor...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  AI ile Detaylandır &amp; Kaydet
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Language Filter Bar + Search */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Language Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedLangFilter('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                selectedLangFilter === 'all'
                  ? 'border-sky-700 bg-sky-700 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              Tüm Diller ({vocab.length})
            </button>

            {languagesWithWords.map((code) => {
              const lang = getLanguageByCode(code, customLanguages);
              const active = selectedLangFilter === code;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => {
                    setSelectedLangFilter(code);
                    setFormLangCode(code);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                    active
                      ? 'border-sky-700 bg-sky-700 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                  }`}
                >
                  {lang.nameTr} ({vocabCountsByLang[code] || 0})
                </button>
              );
            })}

            {/* Jump to any other language */}
            <select
              aria-label="Başka dile filtrele"
              value={selectedLangFilter}
              onChange={(e) => {
                const val = e.target.value;
                setSelectedLangFilter(val);
                if (val !== 'all') setFormLangCode(val);
              }}
              className="h-8 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-700"
            >
              <option value="all">Dil Seç...</option>
              {allLanguages.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.nameTr} {vocabCountsByLang[lang.code] ? `(${vocabCountsByLang[lang.code]})` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Search & Mastery Filter */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Kelime veya anlam ara..."
                className="w-full h-9 pl-8 pr-3 text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-700"
              />
            </div>

            <select
              aria-label="Ustalık durumuna göre filtrele"
              value={masteryFilter}
              onChange={(e) => setMasteryFilter(e.target.value as 'all' | VocabMastery)}
              className="h-9 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-700"
            >
              <option value="all">Tüm Durumlar</option>
              <option value="learning">Öğreniliyor</option>
              <option value="review">Tekrar Et</option>
              <option value="mastered">Öğrenildi</option>
            </select>
          </div>
        </div>

        {/* Vocabulary List */}
        {filteredVocab.length === 0 ? (
          <div className="p-8 bg-slate-50 border border-slate-100 rounded-xl text-center space-y-2">
            <p className="text-sm font-medium text-slate-800">
              {selectedLangFilter === 'all'
                ? 'Sözlüğünüzde henüz kayıtlı kelime yok.'
                : `${getLanguageByCode(selectedLangFilter, customLanguages).nameTr} sözlüğünüzde bu filtreye uyan kelime yok.`}
            </p>
            <p className="text-xs text-slate-500">
              Yukarıdaki formdan yeni öğrendiğiniz bir kelimeyi hemen ekleyebilir veya AI ile
              detaylandırabilirsiniz.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredVocab.map((card) => {
              const lang = getLanguageByCode(card.languageCode, customLanguages);
              const isEnriching = Boolean(enrichingIds[card.id]);
              const cardErr = cardErrors[card.id];
              const isEditing = editingId === card.id && editDraft !== null;
              const meaningAvailable = hasRealTranslation(card.translation);

              return (
                <div key={card.id} className="py-5 space-y-3">
                  {isEditing ? (
                    <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="text-[11px] font-medium text-slate-600">Kelime</label>
                          <input
                            type="text"
                            value={editDraft.term}
                            onChange={(e) =>
                              setEditDraft({ ...editDraft, term: e.target.value })
                            }
                            className="w-full h-9 px-3 text-sm bg-white border border-slate-300 rounded-lg"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-medium text-slate-600">Anlamı</label>
                          <input
                            type="text"
                            value={editDraft.translation}
                            onChange={(e) =>
                              setEditDraft({ ...editDraft, translation: e.target.value })
                            }
                            placeholder="Türkçe anlamı..."
                            className="w-full h-9 px-3 text-sm bg-white border border-slate-300 rounded-lg"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-medium text-slate-600">
                            Telaffuz / Okunuş
                          </label>
                          <input
                            type="text"
                            value={editDraft.transliteration}
                            onChange={(e) =>
                              setEditDraft({ ...editDraft, transliteration: e.target.value })
                            }
                            placeholder="Okunuş kılavuzu..."
                            className="w-full h-9 px-3 text-sm bg-white border border-slate-300 rounded-lg"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-medium text-slate-600">Seviye</label>
                          <select
                            value={editDraft.level}
                            onChange={(e) =>
                              setEditDraft({
                                ...editDraft,
                                level: e.target.value as CEFRLevel,
                              })
                            }
                            className="w-full h-9 px-3 text-sm bg-white border border-slate-300 rounded-lg"
                          >
                            {LEVELS.map((lvl) => (
                              <option key={lvl} value={lvl}>
                                {lvl}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-slate-600">
                          Cümle İçi Kullanım
                        </label>
                        <input
                          type="text"
                          value={editDraft.example}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, example: e.target.value })
                          }
                          placeholder="Örnek cümle..."
                          className="w-full h-9 px-3 text-sm bg-white border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={cancelEditing}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg"
                        >
                          <X className="w-3.5 h-3.5" />
                          İptal
                        </button>
                        <button
                          type="button"
                          onClick={() => void saveEdit(card.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-sky-700 hover:bg-sky-800 rounded-lg"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Kaydet
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <span className="text-lg font-semibold text-slate-900">
                            {card.term}
                          </span>
                          {card.transliteration && (
                            <span className="px-2 py-0.5 text-xs font-mono text-sky-800 bg-sky-50 border border-sky-100 rounded">
                              {card.transliteration}
                            </span>
                          )}
                          <span className="text-[11px] font-mono text-slate-500">
                            {lang.nameTr} · {card.level}
                          </span>
                        </div>

                        {meaningAvailable ? (
                          <p className="text-sm text-slate-800 font-medium">{card.translation}</p>
                        ) : (
                          <p className="text-xs text-amber-700 italic">
                            Henüz anlam eklenmedi — &quot;AI ile Detaylandır&quot; butonuna basarak
                            anlam, telaffuz ve örnek cümle getirebilirsiniz.
                          </p>
                        )}

                        {card.example && (
                          <div className="flex items-start gap-2 pt-1">
                            <p className="text-xs text-slate-600 bg-slate-50 border border-slate-100 rounded-md px-3 py-2 leading-relaxed">
                              {card.example}
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Actions */}
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleEnrichCard(card)}
                          disabled={isEnriching}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-sky-800 bg-sky-50 hover:bg-sky-100 border border-sky-200 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
                        >
                          {isEnriching ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              Analiz...
                            </>
                          ) : (
                            <>
                              <Sparkles className="w-3.5 h-3.5" />
                              AI ile Detaylandır
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          aria-label={`${card.term} telaffuzunu dinle`}
                          title="Telaffuzu dinle"
                          onClick={() => speakText(card.term, lang.speechLocale)}
                          className="p-2 text-slate-500 hover:text-sky-700 rounded-lg hover:bg-slate-100"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          aria-label={`${card.term} kelimesini düzenle`}
                          title="Düzenle"
                          onClick={() => startEditing(card)}
                          className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => void toggleVocabMastery(card.id)}
                          className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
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
                          title="Sil"
                          onClick={() => void removeVocabCard(card.id)}
                          className="p-2 text-slate-400 hover:text-red-700 rounded-lg hover:bg-red-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}

                  {cardErr && (
                    <div
                      role="alert"
                      className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800"
                    >
                      {cardErr}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
