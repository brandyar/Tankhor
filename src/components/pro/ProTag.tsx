import React from 'react';
import { Lock } from 'lucide-react';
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
      : 'px-1.5 py-0.5 text-[10px] gap-1';

  return (
    <span
      className={`inline-flex items-center font-semibold tracking-tight rounded-md border border-indigo-200/80 dark:border-indigo-800/70 bg-indigo-50/90 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 whitespace-nowrap shrink-0 leading-none ${sizeClasses} ${className}`}
    >
      {showLock && <Lock className="w-2.5 h-2.5 shrink-0" />}
      <span>{t('proGate.proBadge', 'Pro')}</span>
    </span>
  );
};
