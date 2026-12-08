import { FulfillmentStage, OrderStatus, Shop } from '../types';

export const TERMINAL_ORDER_STATUSES: ReadonlySet<string> = new Set([
  'delivered',
  'cancelled',
  'failed',
  'rejected',
]);

export function normalizeOrderStatus(status?: string | null): string {
  return String(status || 'pending').trim().toLowerCase();
}

export function isOrderTerminal(status?: string | null): boolean {
  return TERMINAL_ORDER_STATUSES.has(normalizeOrderStatus(status));
}

export function isOrderActive(status?: string | null): boolean {
  return !isOrderTerminal(status);
}

export interface OrderStageDisplay {
  title: string;
  shortLabel: string;
  subtitle: string;
  stepIndex: number; // 0..4
  isTerminal: boolean;
  isAttention: boolean;
}

export function getOrderStageDisplay(
  status?: OrderStatus | string | null,
  fulfillmentStage?: FulfillmentStage | string | null,
  cancelReason?: string,
  failureReason?: string
): OrderStageDisplay {
  const s = normalizeOrderStatus(status);
  const stage = String(fulfillmentStage || '').toUpperCase();

  if (s === 'delivered' || stage === 'DELIVERED') {
    return {
      title: 'Delivered Successfully',
      shortLabel: 'Delivered',
      subtitle: 'Enjoy your essentials from Gozi!',
      stepIndex: 4,
      isTerminal: true,
      isAttention: false,
    };
  }
  if (s === 'cancelled' || stage === 'CANCELLED') {
    return {
      title: 'Order Cancelled',
      shortLabel: 'Cancelled',
      subtitle: cancelReason || 'This order was cancelled',
      stepIndex: 0,
      isTerminal: true,
      isAttention: true,
    };
  }
  if (s === 'failed' || s === 'rejected' || stage === 'FAILED') {
    return {
      title: 'Order Could Not Be Fulfilled',
      shortLabel: 'Failed',
      subtitle: failureReason || 'This order could not be fulfilled right now',
      stepIndex: 0,
      isTerminal: true,
      isAttention: true,
    };
  }
  if (s === 'needs_admin_intervention') {
    return {
      title: 'Confirming Fulfillment',
      shortLabel: 'Processing',
      subtitle: 'Gozi Store team is confirming your order fulfillment',
      stepIndex: 0,
      isTerminal: false,
      isAttention: true,
    };
  }
  if (s === 'reached') {
    return {
      title: 'Rider Reached Your Doorstep',
      shortLabel: 'Arrived',
      subtitle: 'Please receive your order and pay cash (COD)',
      stepIndex: 3,
      isTerminal: false,
      isAttention: false,
    };
  }
  if (s === 'on_the_way' || s === 'out_for_delivery' || s === 'picked_up' || stage === 'PICKED_UP' || stage === 'ON_THE_WAY' || stage === 'DELIVERY_IN_PROGRESS') {
    return {
      title: s === 'picked_up' || stage === 'PICKED_UP' ? 'Picked Up by Rider' : 'On The Way',
      shortLabel: 'On the Way',
      subtitle: 'Your rider has picked up your package and is heading to you',
      stepIndex: 2,
      isTerminal: false,
      isAttention: false,
    };
  }
  if (s === 'handover' || s === 'rider_assigned' || stage === 'RIDER_ASSIGNED' || stage === 'RIDER_PICKING_UP') {
    return {
      title: stage === 'RIDER_PICKING_UP' ? 'Rider Picking Up' : 'Rider Assigned',
      shortLabel: 'Rider Assigned',
      subtitle: 'Rider is heading to the store to collect your order',
      stepIndex: 2,
      isTerminal: false,
      isAttention: false,
    };
  }
  if (s === 'ready_to_deliver' || s === 'packed' || s === 'queued_for_rider' || s === 'waiting_for_rider' || stage === 'PACKED' || stage === 'WAITING_FOR_RIDER') {
    return {
      title:
        s === 'queued_for_rider' || s === 'waiting_for_rider' || stage === 'WAITING_FOR_RIDER'
          ? 'Packed • Waiting for Rider'
          : 'Packed & Ready for Pickup',
      shortLabel: 'Packed',
      subtitle: 'Your order is packed and waiting for rider pickup',
      stepIndex: 1,
      isTerminal: false,
      isAttention: false,
    };
  }
  if (s === 'preparing' || s === 'packing' || stage === 'PREPARING') {
    return {
      title: 'Preparing Your Order',
      shortLabel: 'Preparing',
      subtitle: 'Gozi Store is carefully picking and packing your items',
      stepIndex: 1,
      isTerminal: false,
      isAttention: false,
    };
  }
  if (s === 'shop_accepted' || stage === 'SHOP_ACCEPTED') {
    return {
      title: 'Order Confirmed',
      shortLabel: 'Confirmed',
      subtitle: 'Gozi Store confirmed your order and will start packing soon',
      stepIndex: 1,
      isTerminal: false,
      isAttention: false,
    };
  }
  if (s === 'finding_shops' || stage === 'FINDING_SHOPS') {
    return {
      title: 'Processing Order',
      shortLabel: 'Processing',
      subtitle: 'Preparing your order at the nearest Gozi Store',
      stepIndex: 0,
      isTerminal: false,
      isAttention: false,
    };
  }
  if (s === 'pending_admin_approval' || stage === 'PENDING_ADMIN_APPROVAL') {
    return {
      title: 'Order Placed',
      shortLabel: 'Pending Review',
      subtitle: 'Order received and awaiting Gozi confirmation',
      stepIndex: 0,
      isTerminal: false,
      isAttention: false,
    };
  }
  if (s === 'pending_shop_acceptance' || s === 'pending_acceptance') {
    return {
      title: 'Confirming Your Order',
      shortLabel: 'Confirming',
      subtitle: 'Gozi Store is confirming item availability',
      stepIndex: 0,
      isTerminal: false,
      isAttention: false,
    };
  }
  return {
    title: 'Order Placed',
    shortLabel: 'Order Placed',
    subtitle: 'Your order has been received by Gozi Store',
    stepIndex: 0,
    isTerminal: false,
    isAttention: false,
  };
}

export function getNepalMinutesNow(now = new Date()): number {
  const utcMinutes = now.getUTCHours() * 60 + now.getUTCMinutes();
  return (utcMinutes + 5 * 60 + 45) % (24 * 60);
}

export function parseTimeToMinutes(hhmm?: string): number | null {
  if (!hhmm || typeof hhmm !== 'string') return null;
  const m = hhmm.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (!Number.isInteger(h) || !Number.isInteger(min) || h < 0 || h > 23 || min < 0 || min > 59) {
    return null;
  }
  return h * 60 + min;
}

export function isWithinOperatingHours(
  openTime?: string,
  closeTime?: string,
  now = new Date()
): boolean {
  const openMin = parseTimeToMinutes(openTime);
  const closeMin = parseTimeToMinutes(closeTime);
  if (openMin === null || closeMin === null) return true;
  if (openMin === closeMin) return true;

  const currentMin = getNepalMinutesNow(now);
  if (openMin < closeMin) {
    return currentMin >= openMin && currentMin < closeMin;
  }
  return currentMin >= openMin || currentMin < closeMin;
}

export function evaluateShopAvailability(
  shop: Partial<Shop> | null | undefined,
  now = new Date()
): { eligible: boolean; reason?: string } {
  if (!shop) {
    return { eligible: false, reason: 'Shop record missing.' };
  }
  if (shop.isActive !== true) {
    return { eligible: false, reason: 'Shop account is suspended or inactive.' };
  }
  if (shop.isOpen !== true) {
    return { eligible: false, reason: 'Shop is marked closed.' };
  }
  if (shop.isTemporarilyClosed === true) {
    if (!shop.temporaryClosedUntil || new Date(shop.temporaryClosedUntil).getTime() > now.getTime()) {
      return { eligible: false, reason: 'Shop is temporarily closed.' };
    }
  }
  if (shop.isAcceptingOrders === false || String(shop.isAcceptingOrders) === 'false') {
    return { eligible: false, reason: 'Shop is not accepting orders.' };
  }
  if (shop.operatingHoursEnabled === true && !isWithinOperatingHours(shop.openTime, shop.closeTime, now)) {
    return { eligible: false, reason: 'Shop is outside operating hours.' };
  }
  const lat = Number(shop.latitude);
  const lng = Number(shop.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) {
    return { eligible: false, reason: 'Shop coordinates are invalid.' };
  }
  return { eligible: true };
}

export function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value as Record<string, any>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}
