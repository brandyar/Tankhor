import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from '../../../i18n';
import { HeldCart } from '../utils/heldCartsStorage';
import { formatCurrency, toPersianDigits } from '../../../utils/formatters';
import { Button } from '../../../components/ui/Button';
import {
  PauseCircle,
  Play,
  Trash2,
  X,
  Clock,
  User,
  Warehouse,
  ShoppingBag,
  ArrowLeftRight,
  Tag,
} from 'lucide-react';

interface HeldCartsModalProps {
  isOpen: boolean;
  initialMode: 'hold' | 'list';
  onClose: () => void;
  heldCarts: HeldCart[];
  currentCartCount: number;
  currentCartTotal: number;
  currentCustomerName?: string;
  onConfirmHold: (label: string) => void;
  onResumeCart: (heldCart: HeldCart) => void;
  onDeleteCart: (heldCartId: string) => void;
  onClearAllHeld: () => void;
}

export const HeldCartsModal: React.FC<HeldCartsModalProps> = ({
  isOpen,
  initialMode,
  onClose,
  heldCarts,
  currentCartCount,
  currentCartTotal,
  currentCustomerName,
  onConfirmHold,
  onResumeCart,
  onDeleteCart,
  onClearAllHeld,
}) => {
  const { t, locale } = useTranslation();
  const isPersian = locale === 'fa';
  const [label, setLabel] = useState('');
  const [showHoldPanel, setShowHoldPanel] = useState(initialMode === 'hold');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setShowHoldPanel(initialMode === 'hold' && currentCartCount > 0);
      setLabel(currentCustomerName || '');
      if (initialMode === 'hold' && currentCartCount > 0) {
        const timer = setTimeout(() => {
          inputRef.current?.focus();
          inputRef.current?.select();
        }, 60);
        return () => clearTimeout(timer);
      }
    }
  }, [isOpen, initialMode, currentCartCount, currentCustomerName]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const quickPresets = [
    t('orders.holdQuickPreset1'),
    t('orders.holdQuickPreset2'),
    t('orders.holdQuickPreset3'),
    t('orders.holdQuickPreset4'),
  ];

  const handleHoldSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (currentCartCount === 0) return;
    onConfirmHold(label.trim());
    setLabel('');
  };

  const formatTimeShort = (iso: string): string => {
    try {
      const date = new Date(iso);
      const hh = String(date.getHours()).padStart(2, '0');
      const mm = String(date.getMinutes()).padStart(2, '0');
      const timeStr = `${hh}:${mm}`;
      return isPersian ? toPersianDigits(timeStr, true) : timeStr;
    } catch {
      return '';
    }
  };

  const modalContent = (
    <div
      className="tankhor-modal-backdrop fixed inset-0 z-[1100] flex items-center justify-center p-3 sm:p-4 bg-black/55 backdrop-blur-xs animate-fade-in"
      dir={isPersian ? 'rtl' : 'ltr'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl max-h-[88vh] bg-white dark:bg-[#13151a] border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-neutral-200/80 dark:border-neutral-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/60 flex items-center justify-center shrink-0">
              <PauseCircle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-bold text-neutral-900 dark:text-neutral-100 truncate">
                  {showHoldPanel && heldCarts.length === 0
                    ? t('orders.holdCurrentCartTitle')
                    : t('orders.heldCartsTitle')}
                </h2>
                {heldCarts.length > 0 && (
                  <span className="px-2 py-0.5 text-[11px] font-mono font-bold rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
                    {isPersian ? toPersianDigits(heldCarts.length) : heldCarts.length}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate mt-0.5">
                {t('orders.heldCartsSubtitle')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl flex items-center justify-center text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors shrink-0"
            aria-label={t('orders.close')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-5 space-y-5">
          {/* Park Active Cart Form Section */}
          {currentCartCount > 0 && (
            <div className="rounded-xl border border-amber-200/90 dark:border-amber-900/60 bg-amber-50/60 dark:bg-amber-950/20 p-3.5 sm:p-4 space-y-3">
              {!showHoldPanel ? (
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-neutral-900 dark:text-neutral-100">
                      {t('orders.holdCurrentCartTitle')}
                    </div>
                    <div className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-0.5 font-mono">
                      {t('orders.itemsCount', {
                        count: isPersian ? toPersianDigits(currentCartCount) : currentCartCount,
                      })}{' '}
                      · {formatCurrency(currentCartTotal, 'TOMAN', isPersian)}
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => setShowHoldPanel(true)}
                    icon={<PauseCircle className="w-3.5 h-3.5" />}
                    className="shrink-0 h-9 text-xs"
                  >
                    {t('orders.holdCart')}
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleHoldSubmit} className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-xs sm:text-sm font-bold text-neutral-900 dark:text-neutral-100">
                        {t('orders.holdCurrentCartTitle')}
                      </h3>
                      <p className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-0.5">
                        {t('orders.holdCurrentCartDesc')}
                      </p>
                    </div>
                    <span className="text-xs font-mono font-bold text-amber-800 dark:text-amber-300 bg-white dark:bg-[#181a20] px-2 py-1 rounded-lg border border-amber-200 dark:border-amber-800/60 shrink-0">
                      {formatCurrency(currentCartTotal, 'TOMAN', isPersian)}
                    </span>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-neutral-700 dark:text-neutral-300 mb-1.5">
                      {t('orders.holdLabelInput')}
                    </label>
                    <input
                      ref={inputRef}
                      type="text"
                      value={label}
                      onChange={(e) => setLabel(e.target.value)}
                      placeholder={t('orders.holdLabelPlaceholder')}
                      maxLength={60}
                      className="w-full px-3 py-2.5 bg-white dark:bg-[#181a20] border border-neutral-300 dark:border-neutral-700 focus:border-neutral-900 dark:focus:border-neutral-300 rounded-xl text-xs text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none transition-colors"
                    />
                  </div>

                  {/* Quick Boutique Preset Chips */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {quickPresets.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setLabel(preset)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                          label === preset
                            ? 'bg-neutral-900 text-white border-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 dark:border-neutral-100'
                            : 'bg-white dark:bg-[#181a20] text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-neutral-700 hover:border-neutral-400'
                        }`}
                      >
                        <Tag className="w-3 h-3 opacity-60" />
                        <span>{preset}</span>
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-1">
                    {heldCarts.length > 0 && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setShowHoldPanel(false)}
                        className="h-9 text-xs"
                      >
                        {t('orders.cancel')}
                      </Button>
                    )}
                    <Button
                      type="submit"
                      variant="primary"
                      size="sm"
                      icon={<PauseCircle className="w-4 h-4" />}
                      className="h-10 px-4 text-xs font-bold"
                    >
                      {t('orders.confirmHoldCart')}
                    </Button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* Held Carts List */}
          {heldCarts.length === 0 ? (
            <div className="py-8 px-4 text-center border border-dashed border-neutral-200 dark:border-neutral-800 rounded-2xl bg-neutral-50/50 dark:bg-[#171920]/40 space-y-2">
              <div className="w-11 h-11 rounded-2xl bg-neutral-100 dark:bg-neutral-800 text-neutral-400 flex items-center justify-center mx-auto">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <h3 className="text-xs sm:text-sm font-bold text-neutral-800 dark:text-neutral-200">
                {t('orders.noHeldCartsTitle')}
              </h3>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 max-w-sm mx-auto leading-relaxed">
                {t('orders.noHeldCartsDesc')}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-neutral-600 dark:text-neutral-400">
                  {t('orders.heldCarts')} ({isPersian ? toPersianDigits(heldCarts.length) : heldCarts.length})
                </span>
                {heldCarts.length > 1 && (
                  <button
                    type="button"
                    onClick={onClearAllHeld}
                    className="text-[11px] font-medium text-red-600 dark:text-red-400 hover:underline"
                  >
                    {t('orders.clearAllHeldCarts')}
                  </button>
                )}
              </div>

              {heldCarts.map((held) => {
                const previewItems = held.items.slice(0, 3);
                const remainingCount = Math.max(0, held.items.length - previewItems.length);

                return (
                  <div
                    key={held.id}
                    className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-[#fafafa] dark:bg-[#171920] p-3.5 space-y-3 hover:border-neutral-300 dark:hover:border-neutral-700 transition-colors"
                  >
                    {/* Card Top Row */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs sm:text-sm font-bold text-neutral-900 dark:text-neutral-100 truncate">
                            {held.label}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[10px] font-mono text-neutral-500 dark:text-neutral-400 bg-white dark:bg-[#121418] px-1.5 py-0.5 rounded border border-neutral-200 dark:border-neutral-800">
                            <Clock className="w-3 h-3" />
                            {t('orders.heldAtTime', { time: formatTimeShort(held.createdAt) })}
                          </span>
                        </div>

                        <div className="flex items-center gap-3 flex-wrap mt-1 text-[11px] text-neutral-500 dark:text-neutral-400">
                          {held.customerName && (
                            <span className="inline-flex items-center gap-1">
                              <User className="w-3 h-3 text-neutral-400" />
                              <span className="truncate max-w-[140px]">{held.customerName}</span>
                            </span>
                          )}
                          {held.warehouseName && (
                            <span className="inline-flex items-center gap-1">
                              <Warehouse className="w-3 h-3 text-neutral-400" />
                              <span className="truncate max-w-[140px]">{held.warehouseName}</span>
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="text-end shrink-0">
                        <div className="text-sm font-black font-mono text-neutral-900 dark:text-neutral-100">
                          {formatCurrency(held.totalAmount, 'TOMAN', isPersian)}
                        </div>
                        <div className="text-[10px] text-neutral-500 dark:text-neutral-400 font-mono mt-0.5">
                          {t('orders.totalQtyPcs', {
                            count: isPersian ? toPersianDigits(held.totalQty) : held.totalQty,
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Items Compact Preview */}
                    <div className="border-t border-neutral-200/70 dark:border-neutral-800 pt-2 space-y-1">
                      {previewItems.map((line, idx) => (
                        <div
                          key={`${held.id}_item_${line.variant.id}_${idx}`}
                          className="flex items-center justify-between gap-2 text-[11px]"
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="font-mono font-bold text-neutral-700 dark:text-neutral-300 shrink-0">
                              {isPersian ? toPersianDigits(line.quantity) : line.quantity}×
                            </span>
                            <span className="text-neutral-800 dark:text-neutral-200 truncate">
                              {line.productTitle}
                            </span>
                            {(line.variant.size_name || line.variant.color_name) && (
                              <span className="text-[10px] text-neutral-400 shrink-0">
                                ({[line.variant.color_name, line.variant.size_name].filter(Boolean).join(' / ')})
                              </span>
                            )}
                          </div>
                          <span className="font-mono text-neutral-600 dark:text-neutral-400 shrink-0">
                            {formatCurrency(line.quantity * line.unitPrice, 'TOMAN', isPersian)}
                          </span>
                        </div>
                      ))}
                      {remainingCount > 0 && (
                        <div className="text-[10px] text-neutral-500 dark:text-neutral-400 font-medium pt-0.5">
                          {t('orders.moreItemsCount', {
                            count: isPersian ? toPersianDigits(remainingCount) : remainingCount,
                          })}
                        </div>
                      )}
                    </div>

                    {/* Card Actions */}
                    <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-neutral-200/70 dark:border-neutral-800">
                      <button
                        type="button"
                        onClick={() => onDeleteCart(held.id)}
                        className="inline-flex items-center gap-1.5 h-9 px-2.5 rounded-lg text-xs font-medium text-neutral-500 hover:text-red-600 dark:text-neutral-400 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                        title={t('orders.deleteHeldCart')}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{t('common.delete')}</span>
                      </button>

                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={() => onResumeCart(held)}
                        icon={
                          currentCartCount > 0 ? (
                            <ArrowLeftRight className="w-3.5 h-3.5" />
                          ) : (
                            <Play className="w-3.5 h-3.5" />
                          )
                        }
                        className="h-9 px-3.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600"
                      >
                        {currentCartCount > 0 ? t('orders.swapWithCurrentCart') : t('orders.resumeCart')}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
