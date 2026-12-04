'use client';

import React, { useEffect, useState } from 'react';
import { KeyRound, LogIn, LogOut, Loader2 } from 'lucide-react';
import { useLearner } from './LearnerProvider';
import { API_KEY_CHANGED_EVENT, hasGeminiApiKey } from '@/lib/gemini-client';
import type { AppView } from '@/lib/types';

interface TopNavProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onOpenApiKeyModal: () => void;
}

const NAV_ITEMS: Array<{ id: AppView; label: string }> = [
  { id: 'workspace', label: 'Çalışma Alanı' },
  { id: 'notebook', label: 'Sözlük' },
  { id: 'languages', label: 'Diller' },
  { id: 'placement', label: 'Seviye Testi' },
  { id: 'progress', label: 'İlerleme' },
];

export function TopNav({ activeView, onNavigate, onOpenApiKeyModal }: TopNavProps) {
  const { user, authReady, authLoading, signInWithGoogle, signOutUser } = useLearner();
  const [hasKey, setHasKey] = useState(false);

  useEffect(() => {
    const sync = () => setHasKey(hasGeminiApiKey());
    sync();
    window.addEventListener(API_KEY_CHANGED_EVENT, sync);
    return () => window.removeEventListener(API_KEY_CHANGED_EVENT, sync);
  }, []);

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('workspace')}
          className="font-display text-xl font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 rounded"
        >
          LinguaAtlas
        </button>

        {/* Zone 2: 4 clean single-line navigation links */}
        <nav
          aria-label="Ana gezinme"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative py-5 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 ${
                  active ? 'text-slate-900' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-sky-700"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: AI Key + Auth */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenApiKeyModal}
            title="Gemini API Anahtarını Yönet"
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              hasKey
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                : 'border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">{hasKey ? 'AI Bağlı' : 'AI Anahtarı'}</span>
          </button>

          {!authReady || authLoading ? (
            <button
              type="button"
              disabled
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-500 bg-slate-100 rounded-lg whitespace-nowrap shrink-0"
            >
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Bağlanıyor
            </button>
          ) : user ? (
            <button
              type="button"
              onClick={signOutUser}
              aria-label="Google hesabından çıkış yap"
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <span className="max-w-[140px] truncate">{user.displayName || 'Hesabım'}</span>
              <LogOut className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            </button>
          ) : (
            <button
              type="button"
              onClick={signInWithGoogle}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <LogIn className="w-3.5 h-3.5 shrink-0" />
              Google ile Giriş
            </button>
          )}
        </div>
      </div>

      {/* Mobile secondary nav row (compact, single-line scrolling, well under 15% mobile height cap) */}
      <nav
        aria-label="Mobil gezinme"
        className="flex md:hidden items-center justify-between gap-2 px-4 border-t border-slate-100 bg-white overflow-x-auto"
      >
        {NAV_ITEMS.map((item) => {
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`relative py-2.5 px-2 text-xs font-medium whitespace-nowrap shrink-0 ${
                active ? 'text-sky-700' : 'text-slate-600'
              }`}
            >
              {item.label}
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-1 bottom-0 h-0.5 bg-sky-700"
                />
              )}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
