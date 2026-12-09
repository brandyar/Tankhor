import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useTranslation } from '../../i18n';
import { useOrganization } from '../../context/OrganizationContext';
import { useAuth } from '../../context/AuthContext';
import { storageManager } from '../../storage';
import {
  ProductVariant,
  Product,
  Customer,
  Warehouse,
  Order,
  OrderItem,
  OrderStatus,
  PaymentStatus,
  Category,
  InventoryItem,
  PosShift,
} from '../../types';
import { FinancialAccount } from '../../types/accounting';
import { useModuleAccess } from '../../hooks/useModuleAccess';
import { PosShiftModal } from '../../components/modals/PosShiftModal';
import { useProFeature } from '../../hooks/useProFeature';
import { ProFeatureModal } from '../../components/pro/ProFeatureModal';
import { confirmAction } from '../../utils/confirm';
import { toPersianDigits, matchesSearchQuery, formatCurrency } from '../../utils/formatters';
import { Button } from '../../components/ui/Button';
import { ShoppingCart, ChevronUp, X, PauseCircle } from 'lucide-react';

// Sub-components
import { CreateOrderHeader } from './components/CreateOrderHeader';
import { OrderQuickProductGrid } from './components/OrderQuickProductGrid';
import { OrderCartTable, CartLine } from './components/OrderCartTable';
import { OrderPaymentSection, POSPaymentType } from './components/OrderPaymentSection';
import { OrderReceiptModal, SavedOrderData } from './components/OrderReceiptModal';
import { QuickCustomerModal } from './components/QuickCustomerModal';
import { FullscreenPosTerminal } from './components/FullscreenPosTerminal';
import { HeldCartsModal } from './components/HeldCartsModal';
import { HeldCart, loadHeldCarts, saveHeldCarts, createHeldCartId } from './utils/heldCartsStorage';
import { WebcamBarcodeScannerModal, WebcamScanResult } from '../../components/modals/WebcamBarcodeScannerModal';

export const CreateOrderView: React.FC<{ onOrderCreated?: () => void }> = ({ onOrderCreated }) => {
  const { t, locale } = useTranslation();
  const { activeOrganization, organizationUsers } = useOrganization();
  const { user } = useAuth();
  const isPersian = locale === 'fa';

  const barcodeInputRef = useRef<HTMLInputElement>(null);

  // Fullscreen POS Mode State
  const [isFullscreenPos, setIsFullscreenPos] = useState(false);

  // Mobile Bottom Cart & Checkout Drawer State
  const [isMobileCartDrawerOpen, setIsMobileCartDrawerOpen] = useState(false);

  // User membership & branch lock resolution
  const currentUserMember = useMemo(() => {
    if (!user || !organizationUsers || organizationUsers.length === 0) return null;
    return organizationUsers.find((ou) => {
      const ouUserId = typeof ou.user_id === 'object' ? (ou.user_id as any)?.id : ou.user_id;
      const ouEmail = typeof ou.user_id === 'object' ? (ou.user_id as any)?.email : ou.email;
      if (user?.id && ouUserId && String(ouUserId) === String(user.id)) return true;
      if (user?.email && ouEmail && String(ouEmail).toLowerCase() === String(user.email).toLowerCase()) return true;
      if (user?.email && ou.email && String(ou.email).toLowerCase() === String(user.email).toLowerCase()) return true;
      return false;
    });
  }, [user, organizationUsers]);

  const isWarehouseLocked = Boolean(
    currentUserMember &&
    currentUserMember.can_change_warehouse === false &&
    currentUserMember.warehouse_id
  );

  const isAccountLocked = Boolean(
    currentUserMember &&
    currentUserMember.financial_account_id &&
    (currentUserMember.can_change_warehouse === false || currentUserMember.role === 'sales')
  );

  // POS Shift State (Pro feature)
  const { isPro } = useProFeature();
  const [activeShift, setActiveShift] = useState<PosShift | null>(null);
  const [isShiftModalOpen, setIsShiftModalOpen] = useState(false);
  const [isShiftProModalOpen, setIsShiftProModalOpen] = useState(false);

  const handleOpenShiftModal = () => {
    if (!isPro) {
      setIsShiftProModalOpen(true);
      return;
    }
    setIsShiftModalOpen(true);
  };

  // Core Data
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Active Selections
  const [selectedCustomerId, setSelectedCustomerId] = useState<number>(0);
  const [selectedWarehouseId, setSelectedWarehouseId] = useState<number>(0);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | 'all'>('all');
  const [orderStatus] = useState<OrderStatus>('completed');
  const [paymentStatus] = useState<PaymentStatus>('paid');
  const [paymentType, setPaymentType] = useState<POSPaymentType>('pos');
  const [orderNotes, setOrderNotes] = useState('');

  // Accounting Module Integration
  const { hasAccess } = useModuleAccess();
  const hasAccounting = hasAccess('accounting');
  const [financialAccounts, setFinancialAccounts] = useState<FinancialAccount[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState<number | ''>('');

  const resolveDefaultAccount = (
    accList: FinancialAccount[],
    pType: POSPaymentType,
    targetWhId?: number
  ): number | '' => {
    if (!accList || accList.length === 0) return '';

    // 0. User Dedicated Assigned Cashbox / POS account (Top Priority)
    if (currentUserMember?.financial_account_id) {
      const rawUserAccId = typeof currentUserMember.financial_account_id === 'object' && currentUserMember.financial_account_id
        ? (currentUserMember.financial_account_id as any).id
        : currentUserMember.financial_account_id;
      const userMatch = accList.find((a) => a.id === Number(rawUserAccId));
      if (userMatch) return userMatch.id;
    }

    const currentWhId = targetWhId !== undefined ? targetWhId : selectedWarehouseId;

    // 1. Check if there's an account matching the payment type and explicitly assigned to current warehouse
    if (currentWhId) {
      if (pType === 'cash') {
        const whCashMatch = accList.find((a) => {
          const aWhId = typeof a.warehouse_id === 'object' && a.warehouse_id ? (a.warehouse_id as any).id : a.warehouse_id;
          return (a.type === 'cashbox' || a.type === 'petty_cash') && Number(aWhId) === Number(currentWhId);
        });
        if (whCashMatch) return whCashMatch.id;
      } else if (pType === 'pos') {
        const whPosMatch = accList.find((a) => {
          const aWhId = typeof a.warehouse_id === 'object' && a.warehouse_id ? (a.warehouse_id as any).id : a.warehouse_id;
          return (a.type === 'pos' || a.type === 'bank' || a.pos_terminal_id) && Number(aWhId) === Number(currentWhId);
        });
        if (whPosMatch) return whPosMatch.id;
      } else if (pType === 'card_to_card') {
        const whBankMatch = accList.find((a) => {
          const aWhId = typeof a.warehouse_id === 'object' && a.warehouse_id ? (a.warehouse_id as any).id : a.warehouse_id;
          return (a.type === 'bank' || a.type === 'pos') && Number(aWhId) === Number(currentWhId);
        });
        if (whBankMatch) return whBankMatch.id;
      }
    }

    // 2. Second priority: Check if user has previously selected a preferred cashbox/account for this org
    if (typeof window !== 'undefined' && activeOrganization?.id) {
      const storedKey = `tankhor_pos_account_${activeOrganization.id}_${user?.id || 'default'}`;
      const storedId = localStorage.getItem(storedKey);
      if (storedId) {
        const found = accList.find((a) => String(a.id) === storedId);
        if (found) return found.id;
      }
    }

    // 3. Fallback: Type-based default match
    if (pType === 'cash') {
      const match =
        accList.find((a) => (a.type === 'cashbox' || a.type === 'petty_cash') && a.is_default) ||
        accList.find((a) => a.type === 'cashbox' || a.type === 'petty_cash') ||
        accList.find((a) => a.is_default) ||
        accList[0];
      return match ? match.id : '';
    } else if (pType === 'pos') {
      const match =
        accList.find((a) => (a.pos_terminal_id || a.type === 'pos') && a.is_default) ||
        accList.find((a) => a.pos_terminal_id || a.type === 'pos') ||
        accList.find((a) => a.type === 'bank' && a.is_default) ||
        accList.find((a) => a.type === 'bank') ||
        accList[0];
      return match ? match.id : '';
    } else if (pType === 'card_to_card') {
      const match =
        accList.find((a) => a.type === 'bank' && a.is_default) ||
        accList.find((a) => a.type === 'bank') ||
        accList[0];
      return match ? match.id : '';
    }
    return accList[0]?.id || '';
  };

  const loadFinancialAccounts = useCallback(async (forcedWhId?: number) => {
    try {
      const adapter = storageManager.getAdapter();
      const orgId = activeOrganization?.id ? Number(activeOrganization.id) : undefined;
      
      let accs: FinancialAccount[] = [];
      if (orgId) {
        accs = await adapter.getFinancialAccounts({ organization_id: orgId });
      }
      
      // Fallback: if empty, query without filter
      if (!accs || accs.length === 0) {
        accs = await adapter.getFinancialAccounts();
      }

      // Filter out only explicitly archived or inactive accounts
      const activeAccs = (accs || []).filter((a) => a.status !== 'archived' && a.status !== 'inactive');
      setFinancialAccounts(activeAccs);

      const targetWh = forcedWhId !== undefined ? forcedWhId : selectedWarehouseId;
      setSelectedAccountId((prev) => {
        if (prev && activeAccs.some((a) => a.id === prev)) {
          return prev;
        }
        return resolveDefaultAccount(activeAccs, paymentType, targetWh);
      });
    } catch (fErr) {
      console.warn('[CreateOrderView] Could not load financial accounts:', fErr);
    }
  }, [activeOrganization?.id, paymentType, selectedWarehouseId]);

  const handlePaymentTypeChange = (newType: POSPaymentType) => {
    setPaymentType(newType);
    if (financialAccounts.length > 0) {
      const defAccId = resolveDefaultAccount(financialAccounts, newType, selectedWarehouseId);
      setSelectedAccountId(defAccId);
    }
  };

  // Cart & Scanner
  const [cart, setCart] = useState<CartLine[]>([]);
  const cartRef = useRef<CartLine[]>([]);
  cartRef.current = cart;
  const [productSearch, setProductSearch] = useState('');
  const [barcodeQuery, setBarcodeQuery] = useState('');
  const [isWebcamScannerOpen, setIsWebcamScannerOpen] = useState(false);
  const [scannerToast, setScannerToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Financial Calculations
  const [hasTax, setHasTax] = useState<boolean>(false);
  const taxPercent = 9; // Standard 9% VAT in Iran
  const [extraDiscount, setExtraDiscount] = useState<number>(0);
  const [cashReceived, setCashReceived] = useState<number>(0);

  // Saving & Post-Order States
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastSavedOrder, setLastSavedOrder] = useState<SavedOrderData | null>(null);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [receiptType, setReceiptType] = useState<'standard' | 'thermal'>('standard');

  // Quick Customer Modal
  const [isAddCustomerModalOpen, setIsAddCustomerModalOpen] = useState(false);

  // Held / Parked Carts State
  const [heldCarts, setHeldCarts] = useState<HeldCart[]>([]);
  const [isHeldCartsModalOpen, setIsHeldCartsModalOpen] = useState(false);
  const [heldCartsModalMode, setHeldCartsModalMode] = useState<'hold' | 'list'>('list');

  useEffect(() => {
    setHeldCarts(loadHeldCarts(activeOrganization?.id, user?.id));
  }, [activeOrganization?.id, user?.id]);

  const persistHeldCarts = useCallback(
    (nextCarts: HeldCart[]) => {
      setHeldCarts(nextCarts);
      saveHeldCarts(activeOrganization?.id, user?.id, nextCarts);
    },
    [activeOrganization?.id, user?.id]
  );

  // Stock Calculation Helper for Selected Warehouse
  const getVariantAvailableStock = (variantId: number, warehouseId = selectedWarehouseId): number => {
    if (!warehouseId) return 0;
    const item = inventoryItems.find((inv) => {
      const vId = typeof inv.variant_id === 'object' ? (inv.variant_id as any)?.id : inv.variant_id;
      const wId = typeof inv.warehouse_id === 'object' ? (inv.warehouse_id as any)?.id : inv.warehouse_id;
      return Number(vId) === Number(variantId) && Number(wId) === Number(warehouseId);
    });
    if (!item) return 0;
    const total = Number(item.quantity) || 0;
    const reserved = Number(item.reserved_quantity) || 0;
    const damaged = Number(item.damaged_quantity) || 0;
    return Math.max(0, total - reserved - damaged);
  };

  const loadData = async () => {
    const orgId = activeOrganization?.id;
    const cacheKey = `tankhor_pos_data_${orgId || 'default'}`;

    // 1. Instant Cache Hydration (SWR)
    try {
      const cachedRaw = sessionStorage.getItem(cacheKey);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw);
        if (cached && Array.isArray(cached.products) && cached.products.length > 0) {
          setCustomers(cached.customers || []);
          setWarehouses(cached.warehouses || []);
          setCategories(cached.categories || []);
          setVariants(cached.variants || []);
          setProducts(cached.products || []);
          setInventoryItems(cached.inventoryItems || []);
          if (cached.warehouses && cached.warehouses.length > 0 && !selectedWarehouseId) {
            setSelectedWarehouseId(cached.warehouses[0].id);
          }
          setIsLoading(false);
        }
      }
    } catch {}

    // 2. Fetch fresh data in background using optimized composite endpoint
    try {
      const adapter = storageManager.getAdapter();
      let posData: any = null;

      if (adapter.getPosInitData && orgId) {
        posData = await adapter.getPosInitData(Number(orgId));
      }

      const custList = posData?.customers || (await adapter.getCustomers({ organization_id: orgId }));
      const whList = posData?.warehouses || (await adapter.getWarehouses({ organization_id: orgId }));
      const catList = posData?.categories || (await adapter.getCategories({ organization_id: orgId }));
      const varList = posData?.variants || (await adapter.getVariants({ organization_id: orgId }));
      const prodList = posData?.products || (await adapter.getProducts({ organization_id: orgId }));
      const invList = posData?.inventoryItems || (await adapter.getInventoryItems({ organization_id: orgId }));

      setCustomers(custList);
      setWarehouses(whList);
      setCategories(catList);
      setVariants(varList);
      setProducts(prodList);
      setInventoryItems(invList || []);

      // Persist to session storage for instant subsequent navigation
      try {
        sessionStorage.setItem(
          cacheKey,
          JSON.stringify({
            customers: custList,
            warehouses: whList,
            categories: catList,
            variants: varList,
            products: prodList,
            inventoryItems: invList,
          })
        );
      } catch {}

      let activeWhId = selectedWarehouseId;
      if (currentUserMember?.warehouse_id) {
        const rawAssignedWh = typeof currentUserMember.warehouse_id === 'object' && currentUserMember.warehouse_id
          ? (currentUserMember.warehouse_id as any).id
          : currentUserMember.warehouse_id;
        if (whList.some((w: any) => w.id === Number(rawAssignedWh))) {
          activeWhId = Number(rawAssignedWh);
        }
      } else if (whList.length > 0) {
        activeWhId = activeWhId && whList.some((w: any) => w.id === activeWhId) ? activeWhId : whList[0].id;
      }
      setSelectedWarehouseId(activeWhId);

      // Load active POS shift for current cashier & selected branch
      const activeUserId = user?.id || user?.email;
      if (storageManager.getActivePosShift) {
        const openShift = await storageManager.getActivePosShift(activeUserId, activeWhId);
        setActiveShift(openShift || null);
      }

      // Fast-path Financial Accounts if delivered in composite response
      if (posData?.financialAccounts && Array.isArray(posData.financialAccounts) && posData.financialAccounts.length > 0) {
        const activeAccs = posData.financialAccounts.filter((a: any) => a.status !== 'archived' && a.status !== 'inactive');
        setFinancialAccounts(activeAccs);
        setSelectedAccountId((prev) => {
          if (prev && activeAccs.some((a: any) => a.id === prev)) return prev;
          return resolveDefaultAccount(activeAccs, paymentType, activeWhId);
        });
      } else {
        await loadFinancialAccounts(activeWhId);
      }
    } catch (err) {
      console.error('[CreateOrderView] Error loading order form data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [activeOrganization?.id, hasAccounting]);

  // Re-check active POS shift when selected warehouse changes
  useEffect(() => {
    const checkWarehouseShift = async () => {
      const activeUserId = user?.id || user?.email;
      if (storageManager.getActivePosShift && selectedWarehouseId) {
        try {
          const shift = await storageManager.getActivePosShift(activeUserId, selectedWarehouseId);
          setActiveShift(shift || null);
        } catch {
          // ignore
        }
      }
    };
    if (selectedWarehouseId) {
      checkWarehouseShift();
    }
  }, [selectedWarehouseId, user?.id, user?.email]);

  // Reactive synchronization when user's assigned warehouse or cashbox is resolved
  useEffect(() => {
    if (currentUserMember?.warehouse_id) {
      const rawAssignedWh = typeof currentUserMember.warehouse_id === 'object' && currentUserMember.warehouse_id
        ? (currentUserMember.warehouse_id as any).id
        : currentUserMember.warehouse_id;
      const numWh = Number(rawAssignedWh);
      if (numWh && (isWarehouseLocked || !selectedWarehouseId)) {
        setSelectedWarehouseId(numWh);
      }
    }
  }, [currentUserMember, isWarehouseLocked]);

  useEffect(() => {
    if (currentUserMember?.financial_account_id) {
      const rawAssignedAcc = typeof currentUserMember.financial_account_id === 'object' && currentUserMember.financial_account_id
        ? (currentUserMember.financial_account_id as any).id
        : currentUserMember.financial_account_id;
      const numAcc = Number(rawAssignedAcc);
      if (numAcc && (isAccountLocked || !selectedAccountId)) {
        setSelectedAccountId(numAcc);
      }
    }
  }, [currentUserMember, isAccountLocked]);

  // Re-evaluate account when warehouse, accounts, or user membership change
  useEffect(() => {
    if (financialAccounts.length > 0) {
      const bestAccId = resolveDefaultAccount(financialAccounts, paymentType, selectedWarehouseId);
      if (bestAccId) {
        setSelectedAccountId(bestAccId);
      }
    }
  }, [selectedWarehouseId, financialAccounts.length, paymentType, currentUserMember]);

  // Focus barcode input on load
  useEffect(() => {
    if (barcodeInputRef.current) {
      barcodeInputRef.current.focus();
    }
  }, [isLoading]);

  const showToast = (type: 'success' | 'error', message: string) => {
    setScannerToast({ type, message });
    setTimeout(() => {
      setScannerToast(null);
    }, 3000);
  };

  // Add Variant to Cart with warehouse stock validation (uses cartRef for safe rapid/continuous scanning)
  const addVariantToCartSafe = (variant: ProductVariant): { ok: boolean; message?: string } => {
    const prod = products.find(
      (p) => p.id === (variant.product_id && typeof variant.product_id === 'object' ? (variant.product_id as any).id : variant.product_id)
    );
    const title = prod ? prod.title : t('orders.untitledProduct');
    const price = variant.price || 0;

    const available = getVariantAvailableStock(variant.id, selectedWarehouseId);
    if (available <= 0) {
      const msg = t('orders.outOfStockInSelectedWarehouse');
      showToast('error', msg);
      return { ok: false, message: msg };
    }

    const currentCart = cartRef.current;
    const existingIdx = currentCart.findIndex((c) => c.variant.id === variant.id);
    if (existingIdx !== -1) {
      const currentQty = currentCart[existingIdx].quantity;
      if (currentQty + 1 > available) {
        const msg = t('orders.maxStockReached', { max: available });
        showToast('error', msg);
        return { ok: false, message: msg };
      }
      const nextCart = currentCart.map((c, idx) =>
        idx === existingIdx ? { ...c, quantity: c.quantity + 1 } : c
      );
      cartRef.current = nextCart;
      setCart(nextCart);
    } else {
      const nextCart = [
        ...currentCart,
        {
          variant,
          productTitle: title,
          quantity: 1,
          unitPrice: price,
          discount: 0,
        },
      ];
      cartRef.current = nextCart;
      setCart(nextCart);
    }
    return { ok: true, message: t('orders.itemAddedToCart', { title }) };
  };

  const handleAddToCart = (variant: ProductVariant) => {
    addVariantToCartSafe(variant);
  };

  // Process a scanned barcode string (from webcam or physical scanner)
  const processScannedBarcode = (rawCode: string, allowSingleFilteredFallback = false): WebcamScanResult => {
    const query = rawCode.trim().toLowerCase();
    if (!query) {
      return { success: false };
    }

    let matched = variants.find((v) => {
      const sku = (v.sku || '').trim().toLowerCase();
      const barcode = (v.barcode || '').trim().toLowerCase();
      return sku === query || barcode === query;
    });

    if (!matched && allowSingleFilteredFallback && filteredVariants.length === 1) {
      matched = filteredVariants[0];
    }

    if (matched) {
      const res = addVariantToCartSafe(matched);
      if (res.ok && res.message) {
        showToast('success', res.message);
      }
      return { success: res.ok, message: res.message };
    }

    const notFoundMsg = t('orders.itemNotFoundWithBarcode', { barcode: rawCode.trim() });
    showToast('error', notFoundMsg);
    return { success: false, message: notFoundMsg };
  };

  // Handle Unified Search / Barcode Scan Quick Add (Standard & Fullscreen POS)
  const handleBarcodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const activeRaw = barcodeQuery.trim() || productSearch.trim();
    if (!activeRaw) return;

    const usedBarcodeBox = Boolean(barcodeQuery.trim());
    const result = processScannedBarcode(activeRaw, !usedBarcodeBox);
    if (result.success) {
      if (usedBarcodeBox) {
        setBarcodeQuery('');
      } else {
        setProductSearch('');
      }
    }
  };

  const handleUpdateQty = (variantId: number, qty: number) => {
    if (qty <= 0) {
      handleRemoveLine(variantId);
      return;
    }
    const available = getVariantAvailableStock(variantId, selectedWarehouseId);
    if (qty > available) {
      showToast('error', t('orders.maxStockReached', { max: available }));
      setCart(cart.map((c) => (c.variant.id === variantId ? { ...c, quantity: available } : c)));
      return;
    }
    setCart(cart.map((c) => (c.variant.id === variantId ? { ...c, quantity: qty } : c)));
  };

  const handleUpdatePrice = (variantId: number, newPrice: number) => {
    const validPrice = Math.max(0, isNaN(newPrice) ? 0 : newPrice);
    setCart((prev) =>
      prev.map((c) => (c.variant.id === variantId ? { ...c, unitPrice: validPrice } : c))
    );
  };

  const handleRemoveLine = (variantId: number) => {
    setCart(cart.filter((c) => c.variant.id !== variantId));
  };

  const handleClearCart = async () => {
    if (cart.length === 0) return;
    if (await confirmAction(t('orders.confirmClearCart'))) {
      setCart([]);
      setExtraDiscount(0);
      setOrderNotes('');
      setCashReceived(0);
    }
  };

  // Cart Financial Calculations
  const subtotal = cart.reduce((sum, c) => sum + c.quantity * c.unitPrice, 0);
  const itemsDiscount = cart.reduce((sum, c) => sum + c.quantity * c.discount, 0);
  const totalDiscount = itemsDiscount + extraDiscount;
  const taxableSubtotal = Math.max(0, subtotal - totalDiscount);
  const taxAmount = hasTax ? (taxableSubtotal * taxPercent) / 100 : 0;
  const grandTotal = Math.max(0, taxableSubtotal + taxAmount);
  const cashChange = Math.max(0, cashReceived - grandTotal);

  const selectedCustomerObj = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId),
    [customers, selectedCustomerId]
  );

  // Build snapshot of the current active cart for holding
  const buildHeldCartSnapshot = (customLabel?: string, sequenceOffset = 1): HeldCart => {
    const selectedCust = customers.find((c) => c.id === selectedCustomerId);
    const selectedWh = warehouses.find((w) => w.id === selectedWarehouseId);
    const nextNum = heldCarts.length + sequenceOffset;
    const fallbackLabel =
      selectedCust?.name ||
      t('orders.defaultHeldLabel', {
        number: isPersian ? toPersianDigits(nextNum) : nextNum,
      });

    return {
      id: createHeldCartId(),
      label: (customLabel || '').trim() || fallbackLabel,
      createdAt: new Date().toISOString(),
      customerId: selectedCustomerId,
      customerName: selectedCust?.name,
      warehouseId: selectedWarehouseId,
      warehouseName: selectedWh?.name,
      items: cart.map((line) => ({ ...line })),
      extraDiscount,
      hasTax,
      paymentType,
      orderNotes,
      totalAmount: grandTotal,
      totalQty: cart.reduce((sum, line) => sum + line.quantity, 0),
    };
  };

  const resetActiveCartForNextCustomer = () => {
    cartRef.current = [];
    setCart([]);
    setSelectedCustomerId(0);
    setExtraDiscount(0);
    setHasTax(false);
    setOrderNotes('');
    setCashReceived(0);
    setErrorMsg(null);
  };

  const handleOpenHoldCartModal = () => {
    if (cart.length === 0) {
      setHeldCartsModalMode('list');
      setIsHeldCartsModalOpen(true);
      return;
    }
    setHeldCartsModalMode('hold');
    setIsHeldCartsModalOpen(true);
  };

  const handleOpenHeldCartsListModal = () => {
    setHeldCartsModalMode('list');
    setIsHeldCartsModalOpen(true);
  };

  const handleConfirmHoldCart = (labelInput: string) => {
    if (cart.length === 0) return;
    const snapshot = buildHeldCartSnapshot(labelInput);
    persistHeldCarts([snapshot, ...heldCarts]);
    resetActiveCartForNextCustomer();
    setIsHeldCartsModalOpen(false);
    setIsMobileCartDrawerOpen(false);
    showToast('success', t('orders.cartHeldSuccess', { label: snapshot.label }));
  };

  const handleResumeHeldCart = (held: HeldCart) => {
    // Resolve target warehouse (respect locked warehouse rules)
    const canRestoreWh =
      !isWarehouseLocked &&
      held.warehouseId > 0 &&
      warehouses.some((w) => w.id === held.warehouseId);
    const targetWhId = canRestoreWh ? held.warehouseId : selectedWarehouseId;

    // Rehydrate variants from latest catalog and validate live warehouse stock
    let adjustedCount = 0;
    const restoredLines: CartLine[] = [];

    for (const line of held.items) {
      const latestVariant = variants.find((v) => v.id === line.variant.id) || line.variant;
      const available = getVariantAvailableStock(latestVariant.id, targetWhId);
      if (available <= 0) {
        adjustedCount += 1;
        continue;
      }
      const safeQty = Math.min(line.quantity, available);
      if (safeQty < line.quantity) {
        adjustedCount += 1;
      }
      restoredLines.push({
        ...line,
        variant: latestVariant,
        quantity: safeQty,
      });
    }

    if (restoredLines.length === 0) {
      showToast('error', t('orders.cartResumedAllOutOfStock'));
      return;
    }

    // Remove resumed cart from queue; auto-park active cart if non-empty so nothing is lost
    const remaining = heldCarts.filter((c) => c.id !== held.id);
    const hadActiveCart = cart.length > 0;
    let nextHeldList = remaining;
    if (hadActiveCart) {
      const autoLabel = selectedCustomerObj?.name || t('orders.autoHeldLabel');
      const autoSnapshot = buildHeldCartSnapshot(autoLabel, 0);
      nextHeldList = [autoSnapshot, ...remaining];
    }

    persistHeldCarts(nextHeldList);

    if (canRestoreWh) {
      setSelectedWarehouseId(held.warehouseId);
    }
    const customerStillExists =
      held.customerId > 0 && customers.some((c) => c.id === held.customerId);
    setSelectedCustomerId(customerStillExists ? held.customerId : 0);
    cartRef.current = restoredLines;
    setCart(restoredLines);
    setExtraDiscount(held.extraDiscount || 0);
    setHasTax(Boolean(held.hasTax));
    setOrderNotes(held.orderNotes || '');
    setCashReceived(0);
    setErrorMsg(null);
    if (held.paymentType) {
      handlePaymentTypeChange(held.paymentType);
    }

    setIsHeldCartsModalOpen(false);

    if (adjustedCount > 0) {
      showToast(
        'error',
        t('orders.cartResumedStockAdjusted', {
          label: held.label,
          count: isPersian ? toPersianDigits(adjustedCount) : adjustedCount,
        })
      );
    } else if (hadActiveCart) {
      showToast('success', t('orders.cartSwappedSuccess', { label: held.label }));
    } else {
      showToast('success', t('orders.cartResumedSuccess', { label: held.label }));
    }
  };

  const handleDeleteHeldCart = async (heldId: string) => {
    if (await confirmAction(t('orders.confirmDeleteHeldCart'))) {
      persistHeldCarts(heldCarts.filter((c) => c.id !== heldId));
    }
  };

  const handleClearAllHeldCarts = async () => {
    if (heldCarts.length === 0) return;
    if (await confirmAction(t('orders.confirmClearAllHeld'))) {
      persistHeldCarts([]);
    }
  };

  const handlePreviewPrint = () => {
    if (cart.length === 0) return;
    const selectedCust = customers.find((c) => c.id === selectedCustomerId);
    const customerName = selectedCust ? selectedCust.name : t('orders.generalCustomer');
    const selectedWh = warehouses.find((w) => w.id === selectedWarehouseId);
    const warehouseName = selectedWh ? selectedWh.name : t('orders.defaultWarehouse');

    setLastSavedOrder({
      order: {
        id: 0,
        organization_id: activeOrganization?.id || 1,
        warehouse_id: selectedWarehouseId,
        order_number: `ORD-DRAFT`,
        status: orderStatus,
        payment_status: paymentStatus,
        currency: 'TOMAN',
        subtotal,
        discount: totalDiscount,
        tax: taxAmount,
        total: grandTotal,
        notes: orderNotes,
        date_created: new Date().toISOString(),
      },
      customerName,
      warehouseName,
      items: [...cart],
    });
    setIsReceiptModalOpen(true);
  };

  // Submit Order
  const handleSubmitOrder = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMsg(null);

    if (cart.length === 0) {
      setErrorMsg(t('orders.emptyCartError'));
      return;
    }
    if (!selectedWarehouseId) {
      setErrorMsg(t('orders.selectWarehouseError'));
      return;
    }

    // Strict validation: Ensure all cart items have enough stock in selected warehouse
    for (const item of cart) {
      const available = getVariantAvailableStock(item.variant.id, selectedWarehouseId);
      if (item.quantity > available) {
        setErrorMsg(
          t('orders.insufficientStockNotice', {
            title: item.productTitle,
            available: isPersian ? toPersianDigits(available) : available,
            requested: isPersian ? toPersianDigits(item.quantity) : item.quantity,
          }) || `موجودی کالای «${item.productTitle}» در انبار انتخابی کافی نیست (موجودی: ${available}، درخواستی: ${item.quantity}).`
        );
        return;
      }
    }

    setIsSaving(true);
    try {
      const adapter = storageManager.getAdapter();
      const orgId = activeOrganization?.id || 1;
      const orderNumber = `ORD-${Math.floor(100000 + Math.random() * 900000)}`;

      const selectedCust = customers.find((c) => c.id === selectedCustomerId);
      const customerName = selectedCust ? selectedCust.name : t('orders.generalCustomer');

      const selectedWh = warehouses.find((w) => w.id === selectedWarehouseId);
      const warehouseName = selectedWh ? selectedWh.name : t('orders.defaultWarehouse');

      // Determine payment status according to method
      let actualPaymentStatus: PaymentStatus = paymentStatus;
      if (paymentType === 'credit') {
        actualPaymentStatus = 'pending';
      } else if (paymentType === 'cash' || paymentType === 'pos' || paymentType === 'card_to_card') {
        actualPaymentStatus = 'paid';
      }

      // Ensure we resolve the active shift for this cashier / warehouse if not yet in state
      let currentShift = activeShift;
      if (!currentShift && storageManager.getActivePosShift) {
        try {
          currentShift = await storageManager.getActivePosShift(user?.id || user?.email, selectedWarehouseId);
          if (currentShift) {
            setActiveShift(currentShift);
          }
        } catch {
          // ignore
        }
      }

      const orderData: Partial<Order> = {
        organization_id: orgId,
        customer_id: selectedCustomerId || undefined,
        warehouse_id: selectedWarehouseId,
        order_number: orderNumber,
        status: orderStatus,
        payment_status: actualPaymentStatus,
        currency: 'TOMAN',
        subtotal,
        discount: totalDiscount,
        tax: taxAmount,
        total: grandTotal,
        payment_method: paymentType,
        user_created: user?.id || user?.email,
        pos_shift_id: currentShift?.id || undefined,
        notes: `[${t('orders.paymentMethod')}: ${
          paymentType === 'pos'
            ? t('orders.posTerminal')
            : paymentType === 'cash'
            ? t('orders.cash')
            : paymentType === 'card_to_card'
            ? t('orders.cardToCard')
            : t('orders.storeCredit')
        }]${currentShift ? ` [${isPersian ? `شیفت #${currentShift.id}` : `Shift #${currentShift.id}`}]` : ''} ${orderNotes}`.trim(),
      };

      const orderItems: Partial<OrderItem>[] = cart.map((c) => ({
        organization_id: orgId,
        variant_id: c.variant.id,
        quantity: c.quantity,
        unit_price: c.unitPrice,
        unit_cost: c.variant.cost !== undefined ? Number(c.variant.cost) : undefined,
        discount: c.discount,
        total: c.quantity * c.unitPrice - c.discount * c.quantity,
      }));

      const savedOrder = await adapter.saveOrder(orderData, orderItems);

      // Record inventory SALE movement to decrease stock for completed/confirmed
      if (orderStatus === 'confirmed' || orderStatus === 'completed') {
        for (const item of cart) {
          await adapter.recordMovement({
            organization_id: orgId,
            variant_id: item.variant.id,
            warehouse_id: selectedWarehouseId,
            type: 'sale',
            quantity: item.quantity,
            reference_type: 'order',
            reference_id: String(savedOrder.id),
            note: `POS #${orderNumber}`,
          });
        }
      }

      // Triangle Synchronization: Always record treasury and customer ledger transactions
      const orgNumId = activeOrganization?.id ? Number(activeOrganization.id) : 1;
      const isCashOrElectronic = paymentType === 'cash' || paymentType === 'pos' || paymentType === 'card_to_card';

      // 1. If paid via cash, pos terminal, or bank card, deposit to treasury account
      if (isCashOrElectronic) {
        try {
          let targetAccId: number | undefined = selectedAccountId ? Number(selectedAccountId) : undefined;
          const accs = await adapter.getFinancialAccounts({ organization_id: orgNumId });
          if (!targetAccId) {
            const resolved = resolveDefaultAccount(accs || [], paymentType, selectedWarehouseId);
            if (resolved) {
              targetAccId = Number(resolved);
            } else if (accs && accs.length > 0) {
              targetAccId = accs[0].id;
            }
          }

          if (targetAccId) {
            await adapter.saveTreasuryTransaction({
              organization_id: orgNumId,
              destination_account_id: Number(targetAccId),
              type: 'deposit',
              amount: grandTotal,
              tracking_code: `ORD-${orderNumber}`,
              description: `دریافت وجه فاکتور فروش #${orderNumber} (${customerName !== t('orders.generalCustomer') ? customerName : 'مشتری حضوری'})`,
              transaction_date: new Date().toISOString(),
            });
          }
        } catch (trErr) {
          console.warn('[CreateOrderView] Could not record treasury transaction for order:', trErr);
        }
      }

      // 2. Keep Customer Ledger (معین اشخاص) synchronized
      if (selectedCustomerId) {
        try {
          if (paymentType === 'credit') {
            await adapter.savePersonTransaction({
              organization_id: orgNumId,
              customer_id: selectedCustomerId,
              party_type: 'customer',
              party_name: customerName,
              type: 'debtor',
              transaction_type: 'sale_invoice',
              amount: grandTotal,
              debit_amount: grandTotal,
              status: 'pending',
              reference_number: orderNumber,
              order_id: savedOrder.id,
              description: `فاکتور فروش نسیه #${orderNumber}`,
              transaction_date: new Date().toISOString(),
            });
          } else if (isCashOrElectronic) {
            await adapter.savePersonTransaction({
              organization_id: orgNumId,
              customer_id: selectedCustomerId,
              financial_account_id: selectedAccountId ? Number(selectedAccountId) : undefined,
              party_type: 'customer',
              party_name: customerName,
              type: 'debtor',
              transaction_type: 'sale_invoice',
              amount: grandTotal,
              debit_amount: grandTotal,
              status: 'completed',
              reference_number: orderNumber,
              order_id: savedOrder.id,
              description: `فاکتور فروش #${orderNumber} (تسویه نقدی/کارتخوان)`,
              transaction_date: new Date().toISOString(),
            });

            await adapter.savePersonTransaction({
              organization_id: orgNumId,
              customer_id: selectedCustomerId,
              financial_account_id: selectedAccountId ? Number(selectedAccountId) : undefined,
              party_type: 'customer',
              party_name: customerName,
              type: 'creditor',
              transaction_type: 'receipt',
              amount: grandTotal,
              credit_amount: grandTotal,
              status: 'completed',
              reference_number: `REC-${orderNumber}`,
              order_id: savedOrder.id,
              description: `دریافت وجه فاکتور فروش #${orderNumber}`,
              transaction_date: new Date().toISOString(),
            });
          }
        } catch (ptErr) {
          console.warn('[CreateOrderView] Could not record person transactions for order:', ptErr);
        }
      }

      // Auto-reconcile with accounting module
      try {
        if (adapter.reconcileOrdersWithTreasury) {
          await adapter.reconcileOrdersWithTreasury(orgNumId);
        }
      } catch (recErr) {
        console.warn('[CreateOrderView] Auto-reconcile warning:', recErr);
      }

      // Refresh inventory items to update stock in UI immediately
      try {
        const refreshedInv = await adapter.getInventoryItems({ organization_id: orgId });
        setInventoryItems(refreshedInv || []);
      } catch (invErr) {
        console.warn('[CreateOrderView] Could not refresh inventory items:', invErr);
      }

      setLastSavedOrder({
        order: savedOrder,
        customerName,
        warehouseName,
        items: [...cart],
      });

      // Refresh active shift stats immediately so live session totals and drawer balance update
      if (storageManager.getActivePosShift) {
        try {
          const refreshedShift = await storageManager.getActivePosShift(user?.id || user?.email, selectedWarehouseId);
          if (refreshedShift) {
            setActiveShift(refreshedShift);
          }
        } catch {
          // ignore
        }
      }

      setIsReceiptModalOpen(true);
      setIsMobileCartDrawerOpen(false);
      setCart([]);
      setOrderNotes('');
      setExtraDiscount(0);
      setCashReceived(0);

      // We do NOT redirect to 'orders/all' here, allowing the cashier to print or close the receipt
      // and remain right inside the POS terminal (including Fullscreen POS mode) seamlessly.
    } catch (err) {
      console.error('[CreateOrderView] Error saving POS order:', err);
      setErrorMsg(t('orders.orderSaveError'));
    } finally {
      setIsSaving(false);
    }
  };

  // Filter Catalog Variants
  const filteredVariants = variants.filter((v) => {
    const prod = products.find((p) => p.id === (v.product_id && typeof v.product_id === 'object' ? (v.product_id as any).id : v.product_id));
    if (!prod) return false;

    if (selectedCategoryId !== 'all') {
      const prodCatId = typeof prod.category_id === 'object' ? prod.category_id?.id : prod.category_id;
      if (prodCatId !== selectedCategoryId) return false;
    }

    if (!productSearch.trim()) return true;
    return matchesSearchQuery(
      productSearch,
      prod.title,
      prod.slug,
      (prod as any).sku,
      (prod as any).barcode,
      (prod as any).code,
      v.sku,
      v.barcode,
      v.color_name,
      v.size_name
    );
  });

  return (
    <div className="space-y-5 font-sans">
      {/* Fullscreen Dedicated POS Terminal (Overlay Mode with Generous Negative Space) */}
      {isFullscreenPos && (
        <FullscreenPosTerminal
          onClose={() => setIsFullscreenPos(false)}
          activeShift={activeShift}
          onOpenShiftModal={handleOpenShiftModal}
          onOpenCustomerModal={() => setIsAddCustomerModalOpen(true)}
          customers={customers}
          selectedCustomerId={selectedCustomerId}
          setSelectedCustomerId={setSelectedCustomerId}
          warehouses={warehouses}
          selectedWarehouseId={selectedWarehouseId}
          setSelectedWarehouseId={(newWhId) => {
            setSelectedWarehouseId(newWhId);
            if (cart.length > 0) {
              const exceeding = cart.filter((c) => c.quantity > getVariantAvailableStock(c.variant.id, newWhId));
              if (exceeding.length > 0) {
                showToast(
                  'error',
                  `توجه: موجودی ${exceeding.length} قلم از کالاهای سبد خرید در انبار انتخابی کافی نیست.`
                );
              }
            }
          }}
          isWarehouseLocked={isWarehouseLocked}
          categories={categories}
          selectedCategoryId={selectedCategoryId}
          setSelectedCategoryId={setSelectedCategoryId}
          filteredVariants={filteredVariants}
          products={products}
          getVariantAvailableStock={getVariantAvailableStock}
          cart={cart}
          onAddToCart={handleAddToCart}
          onUpdateQty={handleUpdateQty}
          onUpdatePrice={handleUpdatePrice}
          onRemoveLine={handleRemoveLine}
          onClearCart={handleClearCart}
          barcodeQuery={barcodeQuery}
          setBarcodeQuery={setBarcodeQuery}
          onBarcodeSubmit={handleBarcodeSubmit}
          productSearch={productSearch}
          setProductSearch={setProductSearch}
          subtotal={subtotal}
          extraDiscount={extraDiscount}
          setExtraDiscount={setExtraDiscount}
          totalDiscount={totalDiscount}
          hasTax={hasTax}
          setHasTax={setHasTax}
          taxAmount={taxAmount}
          grandTotal={grandTotal}
          paymentType={paymentType}
          onPaymentTypeChange={handlePaymentTypeChange}
          cashReceived={cashReceived}
          setCashReceived={setCashReceived}
          cashChange={cashChange}
          financialAccounts={financialAccounts}
          selectedAccountId={selectedAccountId}
          setSelectedAccountId={setSelectedAccountId}
          isAccountLocked={isAccountLocked}
          hasAccounting={hasAccounting}
          isSaving={isSaving}
          onSubmitOrder={handleSubmitOrder}
          onPreviewPrint={handlePreviewPrint}
          organizationName={activeOrganization?.name}
          userName={
            user?.first_name || user?.last_name
              ? `${user.first_name || ''} ${user.last_name || ''}`.trim()
              : user?.email
          }
          scannerToast={scannerToast}
          errorMsg={errorMsg}
          onOpenWebcamScanner={() => setIsWebcamScannerOpen(true)}
          heldCartsCount={heldCarts.length}
          onOpenHoldCart={handleOpenHoldCartModal}
          onOpenHeldCartsList={handleOpenHeldCartsListModal}
        />
      )}

      {/* Standard POS View (Hidden when in Fullscreen POS mode to eliminate background scrolling) */}
      <div className={isFullscreenPos ? 'hidden' : 'space-y-5'}>
        {/* Top Action Header Bar */}
        <CreateOrderHeader
          activeShift={activeShift}
          onOpenShiftModal={handleOpenShiftModal}
          onPreviewPrint={handlePreviewPrint}
          onOpenCustomerModal={() => setIsAddCustomerModalOpen(true)}
          onClearCart={handleClearCart}
          cartLength={cart.length}
          heldCartsCount={heldCarts.length}
          onOpenHoldCart={handleOpenHoldCartModal}
          onOpenHeldCartsList={handleOpenHeldCartsListModal}
          scannerToast={scannerToast}
          errorMsg={errorMsg}
          onToggleFullscreenPos={() => setIsFullscreenPos(true)}
        />

        {/* Main POS Interface Split (7 Columns Catalog | 5 Columns Invoice Terminal) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Side: Product Catalog & Smart Unified Search (7 cols) */}
        <OrderQuickProductGrid
          barcodeInputRef={barcodeInputRef}
          productSearch={productSearch}
          setProductSearch={setProductSearch}
          onBarcodeSubmit={handleBarcodeSubmit}
          onOpenWebcamScanner={() => setIsWebcamScannerOpen(true)}
          categories={categories}
          selectedCategoryId={selectedCategoryId}
          setSelectedCategoryId={setSelectedCategoryId}
          filteredVariants={filteredVariants}
          products={products}
          selectedWarehouseId={selectedWarehouseId}
          getVariantAvailableStock={getVariantAvailableStock}
          cart={cart}
          onAddToCart={handleAddToCart}
          isLoading={isLoading}
        />

        {/* Right Side: Digital Receipt & POS Checkout Terminal (5 cols) - Desktop View */}
        <div className="hidden lg:block lg:col-span-5 space-y-4 sticky top-6">
          <form onSubmit={handleSubmitOrder} className="bg-white dark:bg-[#13151a] border border-[#ebebeb] dark:border-neutral-800 rounded-2xl p-4 shadow-sm space-y-4">
            <OrderCartTable
              cart={cart}
              onUpdateQty={handleUpdateQty}
              onUpdatePrice={handleUpdatePrice}
              onRemoveLine={handleRemoveLine}
              extraDiscount={extraDiscount}
              setExtraDiscount={setExtraDiscount}
              hasTax={hasTax}
              setHasTax={setHasTax}
              taxAmount={taxAmount}
              onHoldCart={handleOpenHoldCartModal}
            />

            <OrderPaymentSection
              customers={customers}
              selectedCustomerId={selectedCustomerId}
              setSelectedCustomerId={setSelectedCustomerId}
              warehouses={warehouses}
              selectedWarehouseId={selectedWarehouseId}
              onWarehouseChange={(newWhId) => {
                setSelectedWarehouseId(newWhId);
                if (cart.length > 0) {
                  const exceeding = cart.filter((c) => c.quantity > getVariantAvailableStock(c.variant.id, newWhId));
                  if (exceeding.length > 0) {
                    showToast(
                      'error',
                      `توجه: موجودی ${exceeding.length} قلم از کالاهای سبد خرید در انبار انتخابی کافی نیست.`
                    );
                  }
                }
              }}
              isWarehouseLocked={isWarehouseLocked}
              paymentType={paymentType}
              onPaymentTypeChange={handlePaymentTypeChange}
              hasAccounting={hasAccounting}
              financialAccounts={financialAccounts}
              selectedAccountId={selectedAccountId}
              setSelectedAccountId={setSelectedAccountId}
              isAccountLocked={isAccountLocked}
              onRefreshAccounts={() => loadFinancialAccounts()}
              cashReceived={cashReceived}
              setCashReceived={setCashReceived}
              cashChange={cashChange}
              subtotal={subtotal}
              totalDiscount={totalDiscount}
              hasTax={hasTax}
              taxAmount={taxAmount}
              grandTotal={grandTotal}
              isSaving={isSaving}
              cartLength={cart.length}
              onPreviewPrint={handlePreviewPrint}
              activeOrgId={activeOrganization?.id}
              userId={user?.id}
            />
          </form>
        </div>
      </div>
      </div>

      {/* Mobile Sticky Bottom Floating Summary Bar */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-[#13151a]/95 backdrop-blur-md border-t border-neutral-200/90 dark:border-neutral-800 shadow-[0_-4px_25px_rgba(0,0,0,0.12)] px-3 py-2.5 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] transition-transform">
        <div className="flex items-center justify-between gap-3 max-w-lg mx-auto">
          <div
            onClick={() => setIsMobileCartDrawerOpen(true)}
            role="button"
            tabIndex={0}
            className="flex items-center gap-2.5 cursor-pointer select-none flex-1 min-w-0"
          >
            <div className="relative w-10 h-10 rounded-xl bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 flex items-center justify-center shrink-0 shadow-xs">
              <ShoppingCart className="w-5 h-5" />
              {cart.length > 0 && (
                <span className="absolute -top-1.5 -end-1.5 bg-emerald-500 text-white text-[10px] font-bold font-mono w-5 h-5 rounded-full flex items-center justify-center ring-2 ring-white dark:ring-neutral-900 animate-scale-in">
                  {isPersian ? toPersianDigits(cart.length) : cart.length}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <div className="text-[11px] text-neutral-500 dark:text-neutral-400 font-medium">
                {cart.length > 0 ? (
                  <span>{t('orders.itemsCount', { count: isPersian ? toPersianDigits(cart.length) : cart.length })}</span>
                ) : (
                  <span>{t('orders.cart')} ({isPersian ? 'خالی' : 'Empty'})</span>
                )}
              </div>
              <div className="text-sm font-bold text-neutral-900 dark:text-neutral-100 font-mono truncate">
                {formatCurrency(grandTotal, 'TOMAN', isPersian)}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {heldCarts.length > 0 && (
              <button
                type="button"
                onClick={handleOpenHeldCartsListModal}
                className="h-10 px-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 flex items-center gap-1.5 text-xs font-bold shrink-0"
                title={t('orders.heldCarts')}
              >
                <PauseCircle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <span className="font-mono">{isPersian ? toPersianDigits(heldCarts.length) : heldCarts.length}</span>
              </button>
            )}
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() => setIsMobileCartDrawerOpen(true)}
              className="px-3.5 py-2.5 font-bold shadow-xs flex items-center gap-1.5 text-xs rounded-xl"
            >
              <span>{cart.length > 0 ? t('orders.viewCartAndCheckout') : t('orders.viewCart')}</span>
              <ChevronUp className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Mobile Slide-Up Order Finalization Drawer */}
      {isMobileCartDrawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end animate-fade-in">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
            onClick={() => setIsMobileCartDrawerOpen(false)}
          />

          {/* Drawer Sheet */}
          <div className="relative w-full max-h-[92vh] bg-white dark:bg-[#181a20] rounded-t-3xl shadow-2xl flex flex-col z-10 animate-slide-up border-t border-neutral-200 dark:border-neutral-700">
            {/* Drawer Drag Indicator & Header */}
            <div className="pt-3 pb-2.5 px-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 flex items-center justify-center">
                  <ShoppingCart className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                    {t('orders.invoiceItems')}
                  </h3>
                  <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    {t('orders.itemsCount', { count: isPersian ? toPersianDigits(cart.length) : cart.length })}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {cart.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearCart}
                    className="text-xs text-red-600 hover:text-red-700 dark:text-red-400 font-medium px-2 py-1 rounded-md hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                  >
                    {t('orders.clearInvoice')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsMobileCartDrawerOpen(false)}
                  className="p-1.5 rounded-full bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-600 dark:text-neutral-300 transition-colors"
                  aria-label="بستن"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Drawer Body (Scrollable POS form) */}
            <div className="overflow-y-auto flex-1 p-4 space-y-4 custom-scrollbar pb-10">
              <form onSubmit={handleSubmitOrder} className="space-y-4">
                <OrderCartTable
                  cart={cart}
                  onUpdateQty={handleUpdateQty}
                  onUpdatePrice={handleUpdatePrice}
                  onRemoveLine={handleRemoveLine}
                  extraDiscount={extraDiscount}
                  setExtraDiscount={setExtraDiscount}
                  hasTax={hasTax}
                  setHasTax={setHasTax}
                  taxAmount={taxAmount}
                  onHoldCart={handleOpenHoldCartModal}
                />

                <OrderPaymentSection
                  customers={customers}
                  selectedCustomerId={selectedCustomerId}
                  setSelectedCustomerId={setSelectedCustomerId}
                  warehouses={warehouses}
                  selectedWarehouseId={selectedWarehouseId}
                  onWarehouseChange={(newWhId) => {
                    setSelectedWarehouseId(newWhId);
                    if (cart.length > 0) {
                      const exceeding = cart.filter((c) => c.quantity > getVariantAvailableStock(c.variant.id, newWhId));
                      if (exceeding.length > 0) {
                        showToast(
                          'error',
                          `توجه: موجودی ${exceeding.length} قلم از کالاهای سبد خرید در انبار انتخابی کافی نیست.`
                        );
                      }
                    }
                  }}
                  isWarehouseLocked={isWarehouseLocked}
                  paymentType={paymentType}
                  onPaymentTypeChange={handlePaymentTypeChange}
                  hasAccounting={hasAccounting}
                  financialAccounts={financialAccounts}
                  selectedAccountId={selectedAccountId}
                  setSelectedAccountId={setSelectedAccountId}
                  isAccountLocked={isAccountLocked}
                  onRefreshAccounts={() => loadFinancialAccounts()}
                  cashReceived={cashReceived}
                  setCashReceived={setCashReceived}
                  cashChange={cashChange}
                  subtotal={subtotal}
                  totalDiscount={totalDiscount}
                  hasTax={hasTax}
                  taxAmount={taxAmount}
                  grandTotal={grandTotal}
                  isSaving={isSaving}
                  cartLength={cart.length}
                  onPreviewPrint={handlePreviewPrint}
                  activeOrgId={activeOrganization?.id}
                  userId={user?.id}
                />
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Quick Customer Creation Modal */}
      <QuickCustomerModal
        isOpen={isAddCustomerModalOpen}
        onClose={() => setIsAddCustomerModalOpen(false)}
        organizationId={activeOrganization?.id ? Number(activeOrganization.id) : 1}
        onCustomerCreated={(newCust) => {
          setCustomers([newCust, ...customers]);
          setSelectedCustomerId(newCust.id);
        }}
        showToast={showToast}
      />

      {/* Post-Order Receipt & Print Modal */}
      <OrderReceiptModal
        isOpen={isReceiptModalOpen}
        onClose={() => setIsReceiptModalOpen(false)}
        lastSavedOrder={lastSavedOrder}
        receiptType={receiptType}
        setReceiptType={setReceiptType}
        organizationName={activeOrganization?.name}
      />

      {/* POS Shift Management Modal (Pro) */}
      <PosShiftModal
        isOpen={isShiftModalOpen}
        onClose={() => setIsShiftModalOpen(false)}
        onShiftChanged={(newShift) => setActiveShift(newShift)}
      />

      <ProFeatureModal
        isOpen={isShiftProModalOpen}
        onClose={() => setIsShiftProModalOpen(false)}
        feature="pos_shifts"
        liveInsightText={t('proGate.features.pos_shifts.liveInsight')}
      />

      {/* Webcam Barcode Scanner Modal (Standard & Fullscreen POS) */}
      <WebcamBarcodeScannerModal
        isOpen={isWebcamScannerOpen}
        onClose={() => setIsWebcamScannerOpen(false)}
        onScan={(code) => processScannedBarcode(code, false)}
        allowContinuous
        defaultContinuous
      />

      {/* Held / Parked Carts Modal (Standard & Fullscreen POS) */}
      <HeldCartsModal
        isOpen={isHeldCartsModalOpen}
        initialMode={heldCartsModalMode}
        onClose={() => setIsHeldCartsModalOpen(false)}
        heldCarts={heldCarts}
        currentCartCount={cart.length}
        currentCartTotal={grandTotal}
        currentCustomerName={selectedCustomerObj?.name}
        onConfirmHold={handleConfirmHoldCart}
        onResumeCart={handleResumeHeldCart}
        onDeleteCart={handleDeleteHeldCart}
        onClearAllHeld={handleClearAllHeldCarts}
      />
    </div>
  );
};
