import { useMemo } from 'react';
import { useOrganization } from '../context/OrganizationContext';
import { useModuleAccess } from './useModuleAccess';
import { storageManager } from '../storage';

export type ProFeatureKey =
  | 'reports_sales'
  | 'reports_apparel'
  | 'reports_inventory'
  | 'multi_warehouse'
  | 'stock_transfers'
  | 'warehouse_locations'
  | 'purchase_orders'
  | 'suppliers'
  | 'pos_shifts'
  | 'customer_analytics'
  | 'excel_import_export'
  | 'invoice_branding';

export interface ProFeatureDescriptor {
  key: ProFeatureKey;
  titleKey: string;
  subtitleKey: string;
  benefitKeys: [string, string, string];
  liveInsightKey: string;
  emptyInsightKey?: string;
}

export const PRO_FEATURES: Record<ProFeatureKey, ProFeatureDescriptor> = {
  reports_sales: {
    key: 'reports_sales',
    titleKey: 'proGate.features.reports_sales.title',
    subtitleKey: 'proGate.features.reports_sales.subtitle',
    benefitKeys: [
      'proGate.features.reports_sales.benefit1',
      'proGate.features.reports_sales.benefit2',
      'proGate.features.reports_sales.benefit3',
    ],
    liveInsightKey: 'proGate.features.reports_sales.liveInsight',
    emptyInsightKey: 'proGate.features.reports_sales.emptyInsight',
  },
  reports_apparel: {
    key: 'reports_apparel',
    titleKey: 'proGate.features.reports_apparel.title',
    subtitleKey: 'proGate.features.reports_apparel.subtitle',
    benefitKeys: [
      'proGate.features.reports_apparel.benefit1',
      'proGate.features.reports_apparel.benefit2',
      'proGate.features.reports_apparel.benefit3',
    ],
    liveInsightKey: 'proGate.features.reports_apparel.liveInsight',
    emptyInsightKey: 'proGate.features.reports_apparel.emptyInsight',
  },
  reports_inventory: {
    key: 'reports_inventory',
    titleKey: 'proGate.features.reports_inventory.title',
    subtitleKey: 'proGate.features.reports_inventory.subtitle',
    benefitKeys: [
      'proGate.features.reports_inventory.benefit1',
      'proGate.features.reports_inventory.benefit2',
      'proGate.features.reports_inventory.benefit3',
    ],
    liveInsightKey: 'proGate.features.reports_inventory.liveInsight',
    emptyInsightKey: 'proGate.features.reports_inventory.emptyInsight',
  },
  multi_warehouse: {
    key: 'multi_warehouse',
    titleKey: 'proGate.features.multi_warehouse.title',
    subtitleKey: 'proGate.features.multi_warehouse.subtitle',
    benefitKeys: [
      'proGate.features.multi_warehouse.benefit1',
      'proGate.features.multi_warehouse.benefit2',
      'proGate.features.multi_warehouse.benefit3',
    ],
    liveInsightKey: 'proGate.features.multi_warehouse.liveInsight',
  },
  stock_transfers: {
    key: 'stock_transfers',
    titleKey: 'proGate.features.stock_transfers.title',
    subtitleKey: 'proGate.features.stock_transfers.subtitle',
    benefitKeys: [
      'proGate.features.stock_transfers.benefit1',
      'proGate.features.stock_transfers.benefit2',
      'proGate.features.stock_transfers.benefit3',
    ],
    liveInsightKey: 'proGate.features.stock_transfers.liveInsight',
  },
  warehouse_locations: {
    key: 'warehouse_locations',
    titleKey: 'proGate.features.warehouse_locations.title',
    subtitleKey: 'proGate.features.warehouse_locations.subtitle',
    benefitKeys: [
      'proGate.features.warehouse_locations.benefit1',
      'proGate.features.warehouse_locations.benefit2',
      'proGate.features.warehouse_locations.benefit3',
    ],
    liveInsightKey: 'proGate.features.warehouse_locations.liveInsight',
  },
  purchase_orders: {
    key: 'purchase_orders',
    titleKey: 'proGate.features.purchase_orders.title',
    subtitleKey: 'proGate.features.purchase_orders.subtitle',
    benefitKeys: [
      'proGate.features.purchase_orders.benefit1',
      'proGate.features.purchase_orders.benefit2',
      'proGate.features.purchase_orders.benefit3',
    ],
    liveInsightKey: 'proGate.features.purchase_orders.liveInsight',
  },
  suppliers: {
    key: 'suppliers',
    titleKey: 'proGate.features.suppliers.title',
    subtitleKey: 'proGate.features.suppliers.subtitle',
    benefitKeys: [
      'proGate.features.suppliers.benefit1',
      'proGate.features.suppliers.benefit2',
      'proGate.features.suppliers.benefit3',
    ],
    liveInsightKey: 'proGate.features.suppliers.liveInsight',
  },
  pos_shifts: {
    key: 'pos_shifts',
    titleKey: 'proGate.features.pos_shifts.title',
    subtitleKey: 'proGate.features.pos_shifts.subtitle',
    benefitKeys: [
      'proGate.features.pos_shifts.benefit1',
      'proGate.features.pos_shifts.benefit2',
      'proGate.features.pos_shifts.benefit3',
    ],
    liveInsightKey: 'proGate.features.pos_shifts.liveInsight',
  },
  customer_analytics: {
    key: 'customer_analytics',
    titleKey: 'proGate.features.customer_analytics.title',
    subtitleKey: 'proGate.features.customer_analytics.subtitle',
    benefitKeys: [
      'proGate.features.customer_analytics.benefit1',
      'proGate.features.customer_analytics.benefit2',
      'proGate.features.customer_analytics.benefit3',
    ],
    liveInsightKey: 'proGate.features.customer_analytics.liveInsight',
  },
  excel_import_export: {
    key: 'excel_import_export',
    titleKey: 'proGate.features.excel_import_export.title',
    subtitleKey: 'proGate.features.excel_import_export.subtitle',
    benefitKeys: [
      'proGate.features.excel_import_export.benefit1',
      'proGate.features.excel_import_export.benefit2',
      'proGate.features.excel_import_export.benefit3',
    ],
    liveInsightKey: 'proGate.features.excel_import_export.liveInsight',
  },
  invoice_branding: {
    key: 'invoice_branding',
    titleKey: 'proGate.features.invoice_branding.title',
    subtitleKey: 'proGate.features.invoice_branding.subtitle',
    benefitKeys: [
      'proGate.features.invoice_branding.benefit1',
      'proGate.features.invoice_branding.benefit2',
      'proGate.features.invoice_branding.benefit3',
    ],
    liveInsightKey: 'proGate.features.invoice_branding.liveInsight',
  },
};

export function useProFeature() {
  const { activeOrganization, isLoading: isOrgLoading } = useOrganization();
  const { isPro: isProFromModules, loading: isModulesLoading } = useModuleAccess();

  const isPro = useMemo(() => {
    if (isProFromModules) return true;
    return storageManager.isOrganizationPro(activeOrganization);
  }, [isProFromModules, activeOrganization]);

  const isLoadingPlan = isOrgLoading || (!activeOrganization && isModulesLoading);

  const canUseProFeature = (_feature: ProFeatureKey): boolean => {
    return isPro;
  };

  return {
    isPro,
    isLoadingPlan,
    canUseProFeature,
    activeOrganization,
  };
}
