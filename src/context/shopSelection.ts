import type { FinanceShop } from '../components/shared/ShopSettings';

// Keep each tab's working shop independent, including during a financial review.
const selections = new Map<string, string>();

export function workingShop(shops: FinanceShop[], userId: number | undefined, orgId: number | undefined) {
 if (!userId || !orgId) return;
 const key = `ems.shop.${userId}.${orgId}`;
 let uuid = selections.get(key);
 try { uuid ??= sessionStorage.getItem(key) ?? undefined; } catch { /* Use the in-memory preference. */ }
 return shops.find(shop => shop.is_active && (!uuid || shop.uuid === uuid));
}

export function chooseShop(shop: FinanceShop, userId: number, orgId: number) {
 const key = `ems.shop.${userId}.${orgId}`;
 selections.set(key, shop.uuid);
 try { sessionStorage.setItem(key, shop.uuid); } catch { /* Navigation still uses the in-memory preference. */ }
}
