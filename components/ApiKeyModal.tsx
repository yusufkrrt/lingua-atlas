'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, KeyRound, ShieldCheck, Trash2, X } from 'lucide-react';
import {
  GEMINI_LITE_MODEL,
  getStoredGeminiApiKey,
  setStoredGeminiApiKey,
} from '@/lib/gemini-client';

interface ApiKeyModalProps {
  open: boolean;
  onClose: () => void;
}

export function ApiKeyModal({ open, onClose }: ApiKeyModalProps) {
  const [inputKey, setInputKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (open) {
      setInputKey(getStoredGeminiApiKey());
      setSavedNotice(false);
      setShowKey(false);
    }
  }, [open]);

  if (!open) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setStoredGeminiApiKey(inputKey);
    setSavedNotice(true);
    setTimeout(() => {
      onClose();
    }, 500);
  };

  const handleClear = () => {
    setInputKey('');
    setStoredGeminiApiKey('');
    setSavedNotice(false);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="api-key-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
    >
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-sky-50 border border-sky-100 flex items-center justify-center text-sky-700">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h2
                id="api-key-modal-title"
                className="font-display text-lg font-semibold text-slate-900"
              >
                Gemini API Anahtarı
              </h2>
              <p className="text-xs text-slate-500">
                Aktif model: <span className="font-mono text-slate-700">{GEMINI_LITE_MODEL}</span>{' '}
                (en düşük token tüketimi)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-5">
          <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-start gap-2.5 text-xs text-emerald-950 leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <span>
              <strong>Gizlilik garantisi:</strong> API anahtarınız GitHub kodunda veya sunucuda
              tutulmaz. Yalnızca sizin tarayıcınızdaki{' '}
              <code className="font-mono">localStorage</code> alanında saklanır ve istekler doğrudan
              Google Gemini API&apos;ye gider.
            </span>
          </div>

          <div className="space-y-2">
            <label htmlFor="gemini-api-key-input" className="block text-xs font-medium text-slate-700">
              Google AI Studio API Anahtarınız
            </label>
            <div className="relative">
              <input
                id="gemini-api-key-input"
                type={showKey ? 'text' : 'password'}
                value={inputKey}
                onChange={(e) => setInputKey(e.target.value)}
                placeholder="AQ... veya AIza..."
                autoComplete="off"
                spellCheck={false}
                className="w-full h-11 pl-3.5 pr-10 text-sm font-mono text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-700"
              />
              <button
                type="button"
                onClick={() => setShowKey((s) => !s)}
                aria-label={showKey ? 'Anahtarı gizle' : 'Anahtarı göster'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
              >
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Ücretsiz anahtar almak için:{' '}
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="text-sky-700 hover:underline font-medium"
              >
                aistudio.google.com/apikey
              </a>
            </p>
          </div>

          {savedNotice && (
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-700">
              <CheckCircle2 className="w-4 h-4" />
              Anahtar bu tarayıcıya güvenle kaydedildi!
            </div>
          )}

          <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100">
            {inputKey ? (
              <button
                type="button"
                onClick={handleClear}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Anahtarı Sil
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors"
              >
                Tarayıcıya Kaydet
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
