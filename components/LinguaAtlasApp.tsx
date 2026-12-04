'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { TopNav } from './TopNav';
import { WorkspaceHero } from './WorkspaceHero';
import { PracticeLauncher } from './PracticeLauncher';
import { PracticeStage } from './PracticeStage';
import { PlacementTestView } from './PlacementTestView';
import { LanguagesDirectory } from './LanguagesDirectory';
import { ProgressDashboard } from './ProgressDashboard';
import { VocabNotebook } from './VocabNotebook';
import { ApiKeyModal } from './ApiKeyModal';
import { useLearner } from './LearnerProvider';
import { PRACTICE_TOPICS } from '@/lib/languages';
import {
  formatGeminiClientError,
  generatePracticeSessionClient,
  MissingApiKeyError,
} from '@/lib/gemini-client';
import type { AppView, PracticeExercise } from '@/lib/types';

export function LinguaAtlasApp() {
  const {
    activeLanguage,
    activeProgress,
    authError,
    cloudError,
    clearErrors,
    selectLanguage,
  } = useLearner();

  const [activeView, setActiveView] = useState<AppView>('workspace');
  const [apiKeyModalOpen, setApiKeyModalOpen] = useState(false);
  const [selectedTopicId, setSelectedTopicId] = useState<string>(PRACTICE_TOPICS[0].id);
  const [customFocus, setCustomFocus] = useState<string>('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);

  const [activeSession, setActiveSession] = useState<{
    sessionTitle: string;
    topicLabel: string;
    exercises: PracticeExercise[];
  } | null>(null);

  const selectedTopic =
    PRACTICE_TOPICS.find((t) => t.id === selectedTopicId) || PRACTICE_TOPICS[0];

  const handleGeneratePractice = useCallback(async () => {
    setIsGenerating(true);
    setGenerateError(null);

    const topicLabel = customFocus.trim() || selectedTopic.labelTr;

    try {
      const data = await generatePracticeSessionClient({
        languageCode: activeLanguage.code,
        languageName: activeLanguage.nameTr,
        nativeName: activeLanguage.nativeName,
        script: activeLanguage.script,
        level: activeProgress.level,
        topic: selectedTopic.labelTr,
        customFocus: customFocus.trim(),
        count: 5,
        weakTopics: activeProgress.weakTopics,
        recentPrompts: activeProgress.recentPrompts,
        sessionSeed: Math.floor(Math.random() * 1_000_000),
      });

      setActiveView('workspace');
      setActiveSession({
        sessionTitle:
          data.sessionTitleTr || `${activeLanguage.nameTr} · ${activeProgress.level}`,
        topicLabel,
        exercises: data.exercises,
      });
    } catch (err) {
      if (err instanceof MissingApiKeyError) {
        setApiKeyModalOpen(true);
      }
      setGenerateError(formatGeminiClientError(err));
    } finally {
      setIsGenerating(false);
    }
  }, [activeLanguage, activeProgress, customFocus, selectedTopic]);

  // Optional ?view= query support for direct navigation
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const v = params.get('view') as AppView | null;
    if (v && ['workspace', 'languages', 'placement', 'notebook', 'progress'].includes(v)) {
      queueMicrotask(() => setActiveView(v));
    }
  }, []);

  const handleNavigate = (view: AppView) => {
    setActiveView(view);
    if (view !== 'workspace') {
      setActiveSession(null);
    }
  };

  const handleSelectLanguageAndPractice = async (code: string) => {
    await selectLanguage(code);
    setActiveSession(null);
    setActiveView('workspace');
  };

  const handleSelectLanguageAndPlacement = async (code: string) => {
    await selectLanguage(code);
    setActiveSession(null);
    setActiveView('placement');
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopNav
        activeView={activeView}
        onNavigate={handleNavigate}
        onOpenApiKeyModal={() => setApiKeyModalOpen(true)}
      />

      <ApiKeyModal open={apiKeyModalOpen} onClose={() => setApiKeyModalOpen(false)} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        {(authError || cloudError) && (
          <div
            role="alert"
            className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-start justify-between gap-4 text-sm text-amber-950"
          >
            <span>{authError || cloudError}</span>
            <button
              type="button"
              aria-label="Uyarıyı kapat"
              onClick={clearErrors}
              className="p-1 text-amber-700 hover:text-amber-950 rounded shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <AnimatePresence mode="wait">
          <motion.div
            key={activeSession ? `session-${activeSession.sessionTitle}` : activeView}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            {activeView === 'workspace' && (
              <div className="space-y-8">
                {activeSession ? (
                  <PracticeStage
                    language={activeLanguage}
                    level={activeProgress.level}
                    topicLabel={activeSession.topicLabel}
                    sessionTitle={activeSession.sessionTitle}
                    exercises={activeSession.exercises}
                    onExit={() => setActiveSession(null)}
                    onGenerateAnother={() => {
                      setActiveSession(null);
                      void handleGeneratePractice();
                    }}
                    onOpenApiKeyModal={() => setApiKeyModalOpen(true)}
                  />
                ) : (
                  <>
                    <WorkspaceHero
                      onStartQuickPractice={() => void handleGeneratePractice()}
                      onOpenPlacement={() => handleNavigate('placement')}
                      isGenerating={isGenerating}
                    />
                    <PracticeLauncher
                      selectedTopicId={selectedTopicId}
                      onSelectTopic={setSelectedTopicId}
                      customFocus={customFocus}
                      onCustomFocusChange={setCustomFocus}
                      onStartPractice={() => void handleGeneratePractice()}
                      onOpenLanguages={() => handleNavigate('languages')}
                      onOpenPlacement={() => handleNavigate('placement')}
                      isGenerating={isGenerating}
                      errorMessage={generateError}
                    />
                  </>
                )}
              </div>
            )}

            {activeView === 'languages' && (
              <LanguagesDirectory
                onSelectAndGoWorkspace={(code) => void handleSelectLanguageAndPractice(code)}
                onSelectAndGoPlacement={(code) => void handleSelectLanguageAndPlacement(code)}
              />
            )}

            {activeView === 'notebook' && (
              <VocabNotebook onOpenApiKeyModal={() => setApiKeyModalOpen(true)} />
            )}

            {activeView === 'placement' && (
              <PlacementTestView
                onStartPracticeWithLevel={(code) => void handleSelectLanguageAndPractice(code)}
                onOpenApiKeyModal={() => setApiKeyModalOpen(true)}
              />
            )}

            {activeView === 'progress' && (
              <ProgressDashboard
                onPracticeLanguage={(code) => void handleSelectLanguageAndPractice(code)}
                onOpenNotebook={() => handleNavigate('notebook')}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <span className="font-display text-sm text-slate-800">LinguaAtlas</span>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => handleNavigate('notebook')}
              className="hover:text-slate-900 transition-colors"
            >
              Sözlük
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('languages')}
              className="hover:text-slate-900 transition-colors"
            >
              Diller
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('placement')}
              className="hover:text-slate-900 transition-colors"
            >
              Seviye Testi
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('progress')}
              className="hover:text-slate-900 transition-colors"
            >
              İlerleme ve Kelime Defteri
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
