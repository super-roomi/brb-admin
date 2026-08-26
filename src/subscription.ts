import type { Plan, ShopRow } from "./types";

// Subscription state, as the panel needs to act on it.
//
// The backend's own liveness rule (services/booking.ts, isShopLive) is
// `isVisible && subscription ACTIVE && currentPeriodEnd > now`. These states
// classify the subscription half of that rule, which is the half that lapses on
// its own while nobody is looking.
export type SubState = "active" | "expiring" | "lapsed" | "none";

// How far ahead the renewal queue looks.
export const EXPIRING_WITHIN_DAYS = 7;

const DAY_MS = 86_400_000;

// Whole days until the current period ends; negative once it has passed. Null
// when the shop has no subscription at all.
export function daysUntilExpiry(shop: ShopRow, now = Date.now()): number | null {
  if (!shop.subscription) return null;
  return Math.ceil((new Date(shop.subscription.currentPeriodEnd).getTime() - now) / DAY_MS);
}

// Derived from currentPeriodEnd rather than the response's `expired` flag: that
// flag is computed once when the request is served, and an admin panel left
// open across an expiry would keep reporting a dead subscription as live.
export function subscriptionState(shop: ShopRow, now = Date.now()): SubState {
  const sub = shop.subscription;
  if (!sub) return "none";
  if (sub.status === "CANCELLED") return "lapsed";
  const days = daysUntilExpiry(shop, now)!;
  if (days <= 0) return "lapsed";
  return days <= EXPIRING_WITHIN_DAYS ? "expiring" : "active";
}

// Shops that are earning right now — everything still inside its paid period,
// including the ones about to expire.
export function isPaying(state: SubState): boolean {
  return state === "active" || state === "expiring";
}

// Monthly recurring revenue across paying shops.
//
// A shop row carries its plan's id and name but not its price, so this joins
// against the plan list. Pass the FULL plan list, not just active plans: a plan
// can be deactivated to close it to new signups while existing shops keep
// paying for it, and dropping those would understate revenue.
export function monthlyRecurringRevenue(shops: ShopRow[], plans: Plan[]): number {
  const priceById = new Map(plans.map((p) => [p.id, p.monthlyPrice]));
  return shops.reduce((sum, shop) => {
    if (!isPaying(subscriptionState(shop))) return sum;
    return sum + (priceById.get(shop.subscription!.plan.id) ?? 0);
  }, 0);
}
