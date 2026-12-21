import React, { useState } from 'react';
import { Check, Crown, Sparkles, X, ArrowUpRight, ShieldCheck } from 'lucide-react';
import { useTranslation } from '../../i18n';
import { PRO_FEATURES, ProFeatureKey } from '../../hooks/useProFeature';
import { Button } from '../ui/Button';
import { UpgradeToProModal } from '../modals/UpgradeToProModal';

interface ProFeatureModalProps {
  isOpen: boolean;
  onClose: () => void;
  feature: ProFeatureKey;
  liveInsightText?: string | null;
}

export const ProFeatureModal: React.FC<ProFeatureModalProps> = ({
  isOpen,
  onClose,
  feature,
  liveInsightText,
}) => {
  const { t } = useTranslation();
  const [isUpgradeOpen, setIsUpgradeOpen] = useState(false);

  const descriptor = PRO_FEATURES[feature];

  if (!isOpen && !isUpgradeOpen) return null;

  return (
    <>
      {isOpen && (
        <div
          className="tankhor-modal-backdrop fixed inset-0 z-[1100] flex items-center justify-center p-4 bg-neutral-950/60 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg bg-white dark:bg-[#14171f] rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="px-6 pt-6 pb-4 flex items-start justify-between gap-4 border-b border-neutral-100 dark:border-neutral-800/80">
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 flex items-center justify-center shrink-0">
                  <Crown className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-amber-600 dark:text-amber-400">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{t('proGate.eyebrow')}</span>
                  </div>
                  <h2 className="text-base sm:text-lg font-bold text-neutral-900 dark:text-white leading-snug">
                    {t(descriptor.titleKey)}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer min-w-[40px] min-h-[40px] flex items-center justify-center"
                aria-label={t('common.close')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 space-y-5">
              <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
                {t(descriptor.subtitleKey)}
              </p>

              {liveInsightText && (
                <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-[#1a1e29] border border-neutral-200/80 dark:border-neutral-800 space-y-1">
                  <div className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
                    {t('proGate.liveInsightLabel')}
                  </div>
                  <p className="text-xs sm:text-sm font-medium text-neutral-900 dark:text-neutral-100 leading-relaxed tabular-nums">
                    {liveInsightText}
                  </p>
                </div>
              )}

              <ul className="space-y-2.5">
                {descriptor.benefitKeys.map((bKey) => (
                  <li key={bKey} className="flex items-start gap-2.5 text-xs sm:text-sm text-neutral-700 dark:text-neutral-200">
                    <span className="mt-0.5 w-5 h-5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/80 dark:border-emerald-800/70 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <Check className="w-3 h-3" />
                    </span>
                    <span className="leading-relaxed">{t(bKey)}</span>
                  </li>
                ))}
              </ul>

              <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <Button
                  type="button"
                  variant="primary"
                  onClick={() => {
                    onClose();
                    setIsUpgradeOpen(true);
                  }}
                  icon={<ArrowUpRight className="w-4 h-4" />}
                  className="flex-1 justify-center min-h-[44px] text-sm font-bold bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-100 text-white dark:text-neutral-900 cursor-pointer"
                >
                  {t('proGate.upgradeCta')}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={onClose}
                  className="min-h-[44px] justify-center text-xs sm:text-sm cursor-pointer"
                >
                  {t('proGate.laterBtn')}
                </Button>
              </div>

              <div className="flex items-center gap-2 text-[11px] text-neutral-500 dark:text-neutral-400 pt-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>{t('proGate.dataSafeNote')}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      <UpgradeToProModal
        isOpen={isUpgradeOpen}
        onClose={() => setIsUpgradeOpen(false)}
      />
    </>
  );
};
