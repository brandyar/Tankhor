import React, { useState, useEffect } from 'react';
import { Cloud, ArrowUpRight, X } from 'lucide-react';
import { useTranslation } from '../../i18n';
import { useProFeature } from '../../hooks/useProFeature';
import { toPersianDigits } from '../../utils/formatters';
import { Button } from '../ui/Button';
import { UpgradeToProModal } from '../modals/UpgradeToProModal';

interface DashboardCloudBackupNudgeProps {
  organizationId?: number;
  ordersCount: number;
  productsCount: number;
}

const DISMISS_DURATION_MS = 14 * 24 * 60 * 60 * 1000; // 14 days

export const DashboardCloudBackupNudge: React.FC<DashboardCloudBackupNudgeProps> = ({
  organizationId,
  ordersCount,
  productsCount,
}) => {
  const { t, locale } = useTranslation();
  const { isPro, isLoadingPlan } = useProFeature();
  const isPersian = locale === 'fa';

  const [isDismissed, setIsDismissed] = useState(true);
  const [isUpgradeOpen, setIsUpgradeOpen] = useState(false);

  const storageKey = `tankhor_cloud_nudge_dismissed_${organizationId || 'default'}`;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const until = Number(raw);
        if (!isNaN(until) && Date.now() < until) {
          setIsDismissed(true);
          return;
        }
      }
      setIsDismissed(false);
    } catch {
      setIsDismissed(false);
    }
  }, [storageKey]);

  const hasReachedActivityThreshold = ordersCount >= 20 || productsCount >= 30;

  if (isPro || isLoadingPlan || isDismissed || !hasReachedActivityThreshold) {
    return null;
  }

  const handleDismiss = () => {
    try {
      localStorage.setItem(storageKey, String(Date.now() + DISMISS_DURATION_MS));
    } catch {}
    setIsDismissed(true);
  };

  const fmt = (n: number) =>
    isPersian ? toPersianDigits(n.toLocaleString('fa-IR')) : n.toLocaleString('en-US');

  return (
    <>
      <div className="rounded-2xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-[#13151a] p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xs">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 flex items-center justify-center shrink-0">
            <Cloud className="w-5 h-5" />
          </div>
          <div className="space-y-1 min-w-0">
            <h3 className="text-sm font-bold text-neutral-900 dark:text-white leading-snug">
              {t('proGate.dashboardNudge.title')}
            </h3>
            <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed tabular-nums">
              {t('proGate.dashboardNudge.description', {
                orders: fmt(ordersCount),
                products: fmt(productsCount),
              })}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-stretch md:self-center">
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => setIsUpgradeOpen(true)}
            icon={<ArrowUpRight className="w-4 h-4" />}
            className="flex-1 md:flex-none justify-center min-h-[40px] px-4 text-xs font-bold bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-100 text-white dark:text-neutral-900 whitespace-nowrap cursor-pointer"
          >
            {t('proGate.dashboardNudge.cta')}
          </Button>
          <button
            type="button"
            onClick={handleDismiss}
            title={t('proGate.dashboardNudge.dismiss')}
            aria-label={t('proGate.dashboardNudge.dismiss')}
            className="min-w-[40px] min-h-[40px] rounded-xl text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <UpgradeToProModal
        isOpen={isUpgradeOpen}
        onClose={() => setIsUpgradeOpen(false)}
      />
    </>
  );
};
