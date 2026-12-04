'use client';

import React from 'react';
import Image from 'next/image';
import { ArrowRight, Compass, Cloud, HardDrive } from 'lucide-react';
import heroAtlasImg from '../src/assets/images/hero_language_atlas_1796289868846.jpg';
import { useLearner } from './LearnerProvider';
import { getCEFRDescriptor } from '@/lib/languages';

interface WorkspaceHeroProps {
  onStartQuickPractice: () => void;
  onOpenPlacement: () => void;
  isGenerating: boolean;
}

export function WorkspaceHero({
  onStartQuickPractice,
  onOpenPlacement,
  isGenerating,
}: WorkspaceHeroProps) {
  const { user, profile, activeLanguage, activeProgress } = useLearner();
  const levelInfo = getCEFRDescriptor(activeProgress.level);

  const accuracyPercent =
    activeProgress.totalAnswers > 0
      ? Math.round((activeProgress.correctCount / activeProgress.totalAnswers) * 100)
      : null;

  return (
    <section className="space-y-8">
      {/* Split Hero: Balanced 2-column stretch */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between bg-white border border-slate-200 rounded-xl p-8 lg:p-10">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
              <span>{activeLanguage.nameTr}</span>
              <span aria-hidden="true">·</span>
              <span>{activeLanguage.nativeName}</span>
              <span aria-hidden="true">·</span>
              <span>{activeLanguage.script}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-slate-600">
                {user ? (
                  <>
                    <Cloud className="w-3.5 h-3.5 text-sky-700" />
                    Bulut kaydı aktif
                  </>
                ) : (
                  <>
                    <HardDrive className="w-3.5 h-3.5 text-slate-400" />
                    Yerel mod (Google girişi ile buluta taşı)
                  </>
                )}
              </span>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.65rem] font-semibold tracking-tight text-slate-900 leading-[1.15] text-balance max-w-2xl">
              Sıfırdan akıcılığa, size özel dinamik dil pratiği.
            </h1>

            <p className="text-base text-slate-600 leading-relaxed max-w-xl">
              Her oturumda seviyenize ve zayıf noktalarınıza göre sıfırdan üretilen benzersiz
              alıştırmalarla pratik yapın. İsterseniz{' '}
              <span className="font-medium text-slate-800">{activeProgress.level}</span> seviyesinden
              hemen başlayın, isterseniz 6 soruluk seviye testiyle yerinizi ölçün.
            </p>
          </div>

          <div className="pt-8 mt-8 border-t border-slate-100 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onStartQuickPractice}
              disabled={isGenerating}
              className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {isGenerating ? 'Pratik Hazırlanıyor...' : `${activeLanguage.nameTr} Pratiğine Başla`}
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>

            <button
              type="button"
              onClick={onOpenPlacement}
              className="inline-flex items-center gap-2 px-4 py-3 text-sm font-medium text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Compass className="w-4 h-4 text-sky-700 shrink-0" />
              Seviye Testi Yap
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 relative min-h-[260px] lg:min-h-[340px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
          <Image
            src={heroAtlasImg}
            alt="Kiril, Latin ve Almanca dil not defterleri ile çalışma masası"
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 42vw"
            referrerPolicy="no-referrer"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/25 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-6 text-white">
            <p className="text-xs text-slate-200 mb-1">
              Örnek başlangıç ifadesi · {activeLanguage.nameTr}
            </p>
            <p className="font-display text-xl font-medium tracking-tight">
              {activeLanguage.starterGreeting}
            </p>
            <p className="text-sm text-slate-200 mt-1">{activeLanguage.starterGreetingTr}</p>
          </div>
        </div>
      </div>

      {/* Full-width 4-column tabular metric strip below hero split */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 bg-white border border-slate-200 rounded-xl p-6">
        <div className="space-y-1">
          <p className="text-xs text-slate-500">Aktif Seviye ({activeLanguage.nameTr})</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900">
            {activeProgress.level}
          </p>
          <p className="text-xs text-slate-600 truncate">
            {levelInfo.titleTr}
            {activeProgress.placementTaken ? ' · Testle doğrulandı' : ' · Manuel seçim'}
          </p>
        </div>

        <div className="space-y-1 lg:border-l lg:border-slate-100 lg:pl-6">
          <p className="text-xs text-slate-500">Toplam XP</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900">
            {profile.totalXp.toLocaleString('tr-TR')}
          </p>
          <p className="text-xs text-slate-600 tabular-nums">
            Bu dilde {activeProgress.xp.toLocaleString('tr-TR')} XP
          </p>
        </div>

        <div className="space-y-1 lg:border-l lg:border-slate-100 lg:pl-6">
          <p className="text-xs text-slate-500">Günlük Seri</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900">
            {profile.streakDays} gün
          </p>
          <p className="text-xs text-slate-600 tabular-nums">
            {profile.sessionsCompleted} tamamlanan oturum
          </p>
        </div>

        <div className="space-y-1 lg:border-l lg:border-slate-100 lg:pl-6">
          <p className="text-xs text-slate-500">Doğruluk Oranı</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900">
            {accuracyPercent !== null ? `%${accuracyPercent}` : '—'}
          </p>
          <p className="text-xs text-slate-600 tabular-nums">
            {activeProgress.totalAnswers > 0
              ? `${activeProgress.correctCount}/${activeProgress.totalAnswers} doğru yanıt`
              : 'İlk pratikten sonra hesaplanır'}
          </p>
        </div>
      </div>
    </section>
  );
}
