import React, { useEffect, useState } from 'react';
import { SalesReportPage } from './SalesReportPage';
import { ApparelReportPage } from './ApparelReportPage';
import { InventoryPerformancePage } from './InventoryPerformancePage';
import { ProFeatureBlurGate } from '../../components/pro/ProFeatureBlurGate';
import { useProFeature, ProFeatureKey } from '../../hooks/useProFeature';
import { useOrganization } from '../../context/OrganizationContext';
import { useTranslation } from '../../i18n';
import { storageManager } from '../../storage';
import { formatCurrency, toPersianDigits } from '../../utils/formatters';

interface ReportsViewProps {
  activeSubRoute?: string;
  onNavigate?: (route: string) => void;
}

interface ReportLiveStats {
  orderCount: number;
  totalRevenue: number;
  variantCount: number;
  deadStockCount: number;
  loaded: boolean;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  activeSubRoute = 'reports/sales',
}) => {
  const { isPro, isLoadingPlan } = useProFeature();
  const { activeOrganization } = useOrganization();
  const { t, locale } = useTranslation();
  const isPersian = locale === 'fa';

  const [stats, setStats] = useState<ReportLiveStats>({
    orderCount: 0,
    totalRevenue: 0,
    variantCount: 0,
    deadStockCount: 0,
    loaded: false,
  });

  const activeFeature: ProFeatureKey =
    activeSubRoute.includes('apparel') || activeSubRoute.includes('product') || activeSubRoute.includes('catalog')
      ? 'reports_apparel'
      : activeSubRoute.includes('inventory') || activeSubRoute.includes('dead-stock')
      ? 'reports_inventory'
      : 'reports_sales';

  useEffect(() => {
    if (isPro || isLoadingPlan || !activeOrganization?.id) return;

    let cancelled = false;
    const loadLiveStats = async () => {
      try {
        const adapter = storageManager.getAdapter();
        const orgId = activeOrganization.id;
        const [orders, variants, inventoryItems, movements] = await Promise.all([
          adapter.getOrders({ organization_id: orgId }).catch(() => []),
          adapter.getVariants({ organization_id: orgId }).catch(() => []),
          adapter.getInventoryItems({ organization_id: orgId }).catch(() => []),
          adapter.getInventoryMovements({ organization_id: orgId }).catch(() => []),
        ]);

        if (cancelled) return;

        const validOrders = orders.filter((o) => o.status !== 'cancelled');
        const totalRevenue = validOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0);

        // Compute dead-stock count: variants with stock > 0 and no 'sale' movement in past 30 days
        const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
        const recentlySoldVariantIds = new Set<number>();
        for (const m of movements) {
          if (m.type === 'sale' && m.date_created) {
            const ts = new Date(m.date_created).getTime();
            if (!isNaN(ts) && ts >= thirtyDaysAgo) {
              const vId = typeof m.variant_id === 'object' ? (m.variant_id as any)?.id : m.variant_id;
              if (vId) recentlySoldVariantIds.add(Number(vId));
            }
          }
        }

        const stockedVariantIds = new Set<number>();
        for (const item of inventoryItems) {
          const qty = Number(item.quantity_on_hand ?? 0);
          if (qty > 0) {
            const vId = typeof item.variant_id === 'object' ? (item.variant_id as any)?.id : item.variant_id;
            if (vId) stockedVariantIds.add(Number(vId));
          }
        }

        let deadStockCount = 0;
        stockedVariantIds.forEach((vId) => {
          if (!recentlySoldVariantIds.has(vId)) {
            deadStockCount += 1;
          }
        });

        setStats({
          orderCount: validOrders.length,
          totalRevenue,
          variantCount: variants.length,
          deadStockCount,
          loaded: true,
        });
      } catch (err) {
        console.warn('[ReportsView] Failed to compute live Pro preview stats:', err);
      }
    };

    loadLiveStats();
    return () => {
      cancelled = true;
    };
  }, [isPro, isLoadingPlan, activeOrganization?.id]);

  const formatCount = (n: number) => (isPersian ? toPersianDigits(n.toLocaleString('fa-IR')) : n.toLocaleString('en-US'));

  let liveInsightText: string | null = null;
  let liveMetricBadge: { label: string; value: string } | null = null;

  if (!isPro && stats.loaded) {
    if (activeFeature === 'reports_sales') {
      if (stats.orderCount > 0) {
        liveInsightText = t('proGate.features.reports_sales.liveInsight', {
          orders: formatCount(stats.orderCount),
          revenue: formatCurrency(stats.totalRevenue, 'TOMAN', isPersian),
        });
        liveMetricBadge = {
          label: isPersian ? 'فروش ثبت‌شده' : 'Recorded Sales',
          value: formatCurrency(stats.totalRevenue, 'TOMAN', isPersian),
        };
      } else {
        liveInsightText = t('proGate.features.reports_sales.emptyInsight');
      }
    } else if (activeFeature === 'reports_apparel') {
      if (stats.variantCount > 0) {
        liveInsightText = t('proGate.features.reports_apparel.liveInsight', {
          variants: formatCount(stats.variantCount),
        });
        liveMetricBadge = {
          label: isPersian ? 'تنوع فعال' : 'Active Variants',
          value: formatCount(stats.variantCount),
        };
      } else {
        liveInsightText = t('proGate.features.reports_apparel.emptyInsight');
      }
    } else if (activeFeature === 'reports_inventory') {
      if (stats.deadStockCount > 0) {
        liveInsightText = t('proGate.features.reports_inventory.liveInsight', {
          deadCount: formatCount(stats.deadStockCount),
        });
        liveMetricBadge = {
          label: isPersian ? 'کالای راکد (+۳۰ روز)' : 'Dead Stock (30d+)',
          value: formatCount(stats.deadStockCount),
        };
      } else if (stats.variantCount > 0) {
        liveInsightText = t('proGate.features.reports_inventory.liveInsightZero', {
          variants: formatCount(stats.variantCount),
        });
        liveMetricBadge = {
          label: isPersian ? 'تنوع موجودی' : 'Stocked Variants',
          value: formatCount(stats.variantCount),
        };
      } else {
        liveInsightText = t('proGate.features.reports_inventory.emptyInsight');
      }
    }
  }

  const pageContent =
    activeFeature === 'reports_apparel' ? (
      <ApparelReportPage />
    ) : activeFeature === 'reports_inventory' ? (
      <InventoryPerformancePage />
    ) : (
      <SalesReportPage />
    );

  return (
    <ProFeatureBlurGate
      feature={activeFeature}
      liveInsightText={liveInsightText}
      liveMetricBadge={liveMetricBadge}
    >
      {pageContent}
    </ProFeatureBlurGate>
  );
};
