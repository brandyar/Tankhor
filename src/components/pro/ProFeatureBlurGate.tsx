import React, { useState } from 'react';
import { Check, Crown, Sparkles, ArrowUpRight, ShieldCheck } from 'lucide-react';
import { useTranslation } from '../../i18n';
import { PRO_FEATURES, ProFeatureKey, useProFeature } from '../../hooks/useProFeature';
import { Button } from '../ui/Button';
import { UpgradeToProModal } from '../modals/UpgradeToProModal';

interface ProFeatureBlurGateProps {
  feature: ProFeatureKey;
  liveInsightText?: string | null;
  liveMetricBadge?: {
    label: string;
    value: string;
  } | null;
  children: React.ReactNode;
}

export const ProFeatureBlurGate: React.FC<ProFeatureBlurGateProps> = ({
  feature,
  liveInsightText,
  liveMetricBadge,
  children,
}) => {
  const { t } = useTranslation();
  const { isPro, isLoadingPlan } = useProFeature();
  const [isUpgradeOpen, setIsUpgradeOpen] = useState(false);

  // Never flash gate for Pro users or while active organization plan is still hydrating
  if (isPro || isLoadingPlan) {
    return <>{children}</>;
  }

  const descriptor = PRO_FEATURES[feature];

  return (
    <div className="relative min-h-[70vh] w-full">
      {/* Real underlying page rendered live in blurred preview state */}
      <div
        aria-hidden="true"
        className="select-none pointer-events-none blur-[6px] opacity-55 max-h-[78vh] overflow-hidden transition-opacity"
      >
        {children}
      </div>

      {/* Subtle gradient scrim to preserve contrast across both light & dark themes */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/35 via-white/60 to-white/95 dark:from-[#0b0d12]/40 dark:via-[#0b0d12]/70 dark:to-[#0b0d12]/95"
      />

      {/* Centered Floating Pro Conversion Card */}
      <div className="absolute inset-0 z-20 flex items-start sm:items-center justify-center p-4 sm:p-6 pt-8 sm:pt-6 overflow-y-auto">
        <div className="w-full max-w-xl bg-white dark:bg-[#14171f] rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-[0_2px_4px_rgba(0,0,0,0.04),0_16px_32px_-8px_rgba(0,0,0,0.12)] dark:shadow-[0_16px_40px_rgba(0,0,0,0.45)] p-6 sm:p-8 space-y-6">
          {/* Header Row */}
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 flex items-center justify-center shrink-0">
                <Crown className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-medium text-amber-600 dark:text-amber-400">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{t('proGate.eyebrow')}</span>
                </div>
                <h2 className="text-lg sm:text-xl font-bold text-neutral-900 dark:text-white tracking-tight leading-snug">
                  {t(descriptor.titleKey)}
                </h2>
              </div>
            </div>

            {liveMetricBadge && (
              <div className="hidden sm:flex flex-col items-end shrink-0 px-3 py-1.5 rounded-xl bg-neutral-50 dark:bg-[#1c202c] border border-neutral-200/80 dark:border-neutral-800">
                <span className="text-[11px] text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
                  {liveMetricBadge.label}
                </span>
                <span className="text-sm font-bold text-neutral-900 dark:text-white tabular-nums whitespace-nowrap">
                  {liveMetricBadge.value}
                </span>
              </div>
            )}
          </div>

          {/* Description */}
          <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
            {t(descriptor.subtitleKey)}
          </p>

          {/* Real Live Store Insight Callout */}
          {liveInsightText && (
            <div className="p-4 rounded-xl bg-neutral-50 dark:bg-[#1a1e29] border border-neutral-200/90 dark:border-neutral-800 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
                <span>{t('proGate.liveInsightLabel')}</span>
                {liveMetricBadge && (
                  <span className="sm:hidden font-bold text-neutral-900 dark:text-white tabular-nums">
                    {liveMetricBadge.value}
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm font-medium text-neutral-900 dark:text-neutral-100 leading-relaxed tabular-nums">
                {liveInsightText}
              </p>
            </div>
          )}

          {/* Concrete Value Benefits */}
          <ul className="space-y-2.5">
            {descriptor.benefitKeys.map((bKey) => (
              <li
                key={bKey}
                className="flex items-start gap-2.5 text-xs sm:text-sm text-neutral-700 dark:text-neutral-200"
              >
                <span className="mt-0.5 w-5 h-5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/80 dark:border-emerald-800/70 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Check className="w-3 h-3" />
                </span>
                <span className="leading-relaxed">{t(bKey)}</span>
              </li>
            ))}
          </ul>

          {/* Primary CTA */}
          <div className="pt-1 space-y-3">
            <Button
              type="button"
              variant="primary"
              onClick={() => setIsUpgradeOpen(true)}
              icon={<ArrowUpRight className="w-4 h-4" />}
              className="w-full justify-center min-h-[46px] text-sm font-bold bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-100 text-white dark:text-neutral-900 cursor-pointer"
            >
              {t('proGate.upgradeCta')}
            </Button>

            <div className="flex items-center justify-center gap-2 text-[11px] text-neutral-500 dark:text-neutral-400 text-center">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{t('proGate.dataSafeNote')}</span>
            </div>
          </div>
        </div>
      </div>

      <UpgradeToProModal
        isOpen={isUpgradeOpen}
        onClose={() => setIsUpgradeOpen(false)}
      />
    </div>
  );
};
