import React from 'react';
import { Sparkles } from 'lucide-react';
import { useTranslation } from '../../i18n';

interface ProTagProps {
  className?: string;
  showLock?: boolean;
  size?: 'xs' | 'sm';
}

export const ProTag: React.FC<ProTagProps> = ({
  className = '',
  showLock = false,
  size = 'xs',
}) => {
  const { t } = useTranslation();

  const sizeClasses =
    size === 'sm'
      ? 'px-2 py-0.5 text-[11px] gap-1'
      : 'px-1.5 py-0.5 text-[10px] gap-0.5';

  return (
    <span
      className={`inline-flex items-center font-medium tracking-tight rounded-md border border-neutral-200/90 dark:border-neutral-700/80 bg-neutral-100/80 dark:bg-white/[0.06] text-neutral-600 dark:text-neutral-300 whitespace-nowrap shrink-0 leading-none ${sizeClasses} ${className}`}
    >
      {showLock && <Sparkles className="w-2.5 h-2.5 text-amber-500 dark:text-amber-400 shrink-0" />}
      <span>{t('proGate.proBadge', 'Pro')}</span>
    </span>
  );
};
