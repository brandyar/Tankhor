import { CartLine } from '../components/OrderCartTable';
import { POSPaymentType } from '../components/OrderPaymentSection';

export interface HeldCart {
  id: string;
  label: string;
  createdAt: string;
  customerId: number;
  customerName?: string;
  warehouseId: number;
  warehouseName?: string;
  items: CartLine[];
  extraDiscount: number;
  hasTax: boolean;
  paymentType: POSPaymentType;
  orderNotes: string;
  totalAmount: number;
  totalQty: number;
}

const MAX_HELD_CARTS = 20;

const getStorageKey = (orgId?: number | string, userId?: number | string): string => {
  return `tankhor_held_carts_${orgId || 'default'}_${userId || 'default'}`;
};

export function loadHeldCarts(orgId?: number | string, userId?: number | string): HeldCart[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(getStorageKey(orgId, userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is HeldCart =>
        Boolean(entry && typeof entry.id === 'string' && Array.isArray(entry.items) && entry.items.length > 0)
    );
  } catch (err) {
    console.warn('[HeldCarts] Failed to read held carts from localStorage:', err);
    return [];
  }
}

export function saveHeldCarts(
  orgId: number | string | undefined,
  userId: number | string | undefined,
  carts: HeldCart[]
): void {
  if (typeof window === 'undefined') return;
  try {
    const trimmed = carts.slice(0, MAX_HELD_CARTS);
    localStorage.setItem(getStorageKey(orgId, userId), JSON.stringify(trimmed));
  } catch (err) {
    console.warn('[HeldCarts] Failed to save held carts to localStorage:', err);
  }
}

export function createHeldCartId(): string {
  return `held_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}
