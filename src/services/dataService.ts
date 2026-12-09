import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  collection,
  doc,
  onSnapshot,
  query,
  where,
  getDocs,
  runTransaction,
} from 'firebase/firestore';
import { db, isFirebaseConnected } from './firebase';
import { calculateDistanceKm, DARK_STORE_COORDS } from '../utils/geo';
import { toSafeNumber, toSafePositiveInt } from '../utils/numberUtils';
import {
  evaluateShopAvailability,
  isOrderActive,
  stripUndefinedDeep,
} from '../utils/orderStateMachine';
import {
  INITIAL_APP_CONFIG,
  INITIAL_CATEGORIES,
  INITIAL_PRODUCTS,
} from '../mock/mockData';
import {
  Category,
  Product,
  AppConfig,
  Order,
  OrderStatus,
  DepartmentName,
  Shop,
  PickupStop,
  StoreSection,
} from '../types';

const STORAGE_KEY_CATEGORIES = '@gozii_catalog_categories';
const STORAGE_KEY_PRODUCTS = '@gozii_catalog_products';
const STORAGE_KEY_CATALOG_VER = '@gozii_catalog_ver';
const STORAGE_KEY_ORDERS_PREFIX = '@gozii_user_orders_';

export interface UserOrdersState {
  orders: Order[];
  loading: boolean;
  error: string | null;
  fromCache: boolean;
}

// In-Memory state for instant UI delivery
let inMemoryCategories = [...INITIAL_CATEGORIES];
let inMemoryProducts = [...INITIAL_PRODUCTS];
let inMemoryConfig = { ...INITIAL_APP_CONFIG };
let inMemoryOrders: Order[] = [];

const listeners = {
  categories: new Set<(data: Category[]) => void>(),
  products: new Set<(data: Product[]) => void>(),
  config: new Set<(data: AppConfig) => void>(),
  orders: new Map<string, Set<(data: Order | null) => void>>(),
  userOrders: new Set<(data: Order[]) => void>(),
};

/**
 * Initialize Cache-First Catalog from AsyncStorage
 */
async function loadCachedCatalog() {
  try {
    const [cachedCats, cachedProds] = await Promise.all([
      AsyncStorage.getItem(STORAGE_KEY_CATEGORIES),
      AsyncStorage.getItem(STORAGE_KEY_PRODUCTS),
    ]);
    if (cachedCats) {
      inMemoryCategories = JSON.parse(cachedCats);
    }
    if (cachedProds) {
      inMemoryProducts = JSON.parse(cachedProds);
    }
  } catch (e) {
    console.warn('[Gozii DataService] Error loading cached catalog:', e);
  }
}
loadCachedCatalog();

/**
 * Subscribe to App Settings & Catalog Version Check (1 tiny doc read)
 */
export function subscribeAppConfig(callback: (config: AppConfig) => void): () => void {
  if (isFirebaseConnected && db) {
    try {
      const docRef = doc(db, 'settings', 'appConfig');
      const unsubscribe = onSnapshot(docRef, async (snapshot) => {
        if (snapshot.exists()) {
          const cfg = snapshot.data() as AppConfig;
          callback(cfg);
          inMemoryConfig = cfg;

          // Check if remote catalogVersion changed
          try {
            const localVer = await AsyncStorage.getItem(STORAGE_KEY_CATALOG_VER);
            const remoteVer = cfg.catalogVersion?.toString() || '1';
            if (localVer !== remoteVer) {
              await refreshCatalogFromFirestore(remoteVer);
            }
          } catch (e) {
            console.warn('[Gozii DataService] Catalog version sync check error:', e);
          }
        } else {
          callback(INITIAL_APP_CONFIG);
        }
      }, (err) => {
        console.warn('[Gozii DataService] Firestore config listen error, using fallback:', err);
        callback(inMemoryConfig);
      });
      return unsubscribe;
    } catch (e) {
      console.warn('[Gozii DataService] Exception setting up config listener:', e);
    }
  }

  callback(inMemoryConfig);
  listeners.config.add(callback);
  return () => {
    listeners.config.delete(callback);
  };
}

/**
 * Refresh Catalog docs from Firestore when catalogVersion changes
 */
async function refreshCatalogFromFirestore(newVersion: string) {
  if (!isFirebaseConnected || !db) return;
  try {
    const catsSnap = await getDocs(collection(db, 'categories'));
    if (!catsSnap.empty) {
      const freshCats = catsSnap.docs
        .map((d) => {
          const raw = d.data();
          return {
            id: d.id,
            ...raw,
            department: (raw.department || raw.sectionName || 'Grocery & Kitchen') as DepartmentName,
            sectionName: raw.sectionName || raw.department || 'Grocery & Kitchen',
            displayOrder: raw.displayOrder || raw.priorityOrder || 0,
          } as unknown as Category;
        })
        .filter((c) => c.isActive !== false);
      freshCats.sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));
      inMemoryCategories = freshCats;
      await AsyncStorage.setItem(STORAGE_KEY_CATEGORIES, JSON.stringify(freshCats));
      listeners.categories.forEach((cb) => cb(freshCats));
    }

    const prodsSnap = await getDocs(collection(db, 'products'));
    if (!prodsSnap.empty) {
      const freshProds = prodsSnap.docs
        .map((d) => {
          const raw = d.data();
          return {
            id: d.id,
            ...raw,
            department: (raw.department || raw.sectionName || 'Grocery & Kitchen') as DepartmentName,
            sectionName: raw.sectionName || raw.department || 'Grocery & Kitchen',
            images: Array.isArray(raw.images) && raw.images.length > 0 ? raw.images : (raw.imageUrl ? [raw.imageUrl] : []),
          } as unknown as Product;
        })
        .filter((p) => !p.isHidden);
      inMemoryProducts = freshProds;
      await AsyncStorage.setItem(STORAGE_KEY_PRODUCTS, JSON.stringify(freshProds));
      listeners.products.forEach((cb) => cb(freshProds));
    }

    await AsyncStorage.setItem(STORAGE_KEY_CATALOG_VER, newVersion);
  } catch (e) {
    console.warn('[Gozii DataService] Error refreshing catalog from Firestore:', e);
  }
}

/**
 * Subscribe to Store Sections (Admin-controlled displayOrder)
 */
export function subscribeSections(callback: (sections: StoreSection[]) => void): () => void {
  const defaultSections: StoreSection[] = [
    { id: 'sec-grocery', name: 'Grocery & Kitchen', displayOrder: 1, isActive: true },
    { id: 'sec-snacks', name: 'Snacks & Drinks', displayOrder: 2, isActive: true },
    { id: 'sec-beauty', name: 'Beauty & Personal Care', displayOrder: 3, isActive: true },
    { id: 'sec-household', name: 'Household Essentials & Stationery', displayOrder: 4, isActive: true },
    { id: 'sec-liquors', name: 'Liquors & Smokes', displayOrder: 5, isActive: true },
  ];

  callback(defaultSections);

  if (isFirebaseConnected && db) {
    try {
      const colRef = collection(db, 'sections');
      const unsubscribe = onSnapshot(
        colRef,
        (snapshot) => {
          if (!snapshot.empty) {
            const items = snapshot.docs
              .map((d) => ({
                id: d.id,
                ...(d.data() as Omit<StoreSection, 'id'>),
              }))
              .filter((s) => s.isActive !== false);
            items.sort((a, b) => (a.displayOrder ?? 999) - (b.displayOrder ?? 999));
            callback(items);
          } else {
            callback(defaultSections);
          }
        },
        () => {
          callback(defaultSections);
        }
      );
      return unsubscribe;
    } catch {
      // Fallback
    }
  }
  return () => {};
}

/**
 * Subscribe to Categories (Cache-First Instant Load)
 */
export function subscribeCategories(callback: (categories: Category[]) => void): () => void {
  // 1. Immediately fire in-memory / cached categories (< 10ms)
  callback(inMemoryCategories);

  if (isFirebaseConnected && db) {
    try {
      const colRef = collection(db, 'categories');
      const unsubscribe = onSnapshot(colRef, (snapshot) => {
        if (!snapshot.empty) {
          const items = snapshot.docs
            .map((d) => {
              const raw = d.data();
              return {
                id: d.id,
                ...raw,
                department: (raw.department || raw.sectionName || 'Grocery & Kitchen') as DepartmentName,
                sectionName: raw.sectionName || raw.department || 'Grocery & Kitchen',
                displayOrder: raw.displayOrder || raw.priorityOrder || 0,
              } as unknown as Category;
            })
            .filter((c) => c.isActive !== false);
          items.sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));
          inMemoryCategories = items;
          AsyncStorage.setItem(STORAGE_KEY_CATEGORIES, JSON.stringify(items)).catch(() => {});
          callback(items);
        } else {
          callback(inMemoryCategories);
        }
      }, (err) => {
        console.warn('[Gozii DataService] Firestore categories listen error:', err);
        callback(inMemoryCategories);
      });
      return unsubscribe;
    } catch (e) {
      console.warn('[Gozii DataService] Category setup error:', e);
    }
  }

  listeners.categories.add(callback);
  return () => {
    listeners.categories.delete(callback);
  };
}

/**
 * Subscribe to Products (Cache-First with targeted filtering)
 */
export function subscribeProducts(
  categoryId: string | null,
  callback: (products: Product[]) => void
): () => void {
  const getFiltered = (source: Product[]) => {
    return categoryId 
      ? source.filter(p => p.categoryId === categoryId && !p.isHidden)
      : source.filter(p => !p.isHidden);
  };

  // 1. Immediately fire in-memory / cached products (< 10ms)
  callback(getFiltered(inMemoryProducts));

  if (isFirebaseConnected && db) {
    try {
      const colRef = collection(db, 'products');
      const q = categoryId 
        ? query(colRef, where('categoryId', '==', categoryId))
        : colRef;

      const unsubscribe = onSnapshot(q, (snapshot) => {
        const items = snapshot.docs
          .map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              ...raw,
              department: (raw.department || raw.sectionName || 'Grocery & Kitchen') as DepartmentName,
              sectionName: raw.sectionName || raw.department || 'Grocery & Kitchen',
              images: Array.isArray(raw.images) && raw.images.length > 0 ? raw.images : (raw.imageUrl ? [raw.imageUrl] : []),
            } as unknown as Product;
          })
          .filter(p => !p.isHidden);

        if (!categoryId) {
          inMemoryProducts = items;
          AsyncStorage.setItem(STORAGE_KEY_PRODUCTS, JSON.stringify(items)).catch(() => {});
          callback(items);
        } else {
          // Update in-memory items belonging to this category
          const remaining = inMemoryProducts.filter(p => p.categoryId !== categoryId);
          inMemoryProducts = [...remaining, ...items];
          callback(items);
        }
      }, (err) => {
        console.warn('[Gozii DataService] Firestore products listen error:', err);
        callback(getFiltered(inMemoryProducts));
      });
      return unsubscribe;
    } catch (e) {
      console.warn('[Gozii DataService] Products setup error:', e);
    }
  }

  const listener = () => callback(getFiltered(inMemoryProducts));
  listeners.products.add(listener);
  return () => {
    listeners.products.delete(listener);
  };
}

/**
 * Place a new Order using Firestore runTransaction:
 * 1. Idempotent via idempotencyKey (prevents duplicate orders/subOrders on double-taps/retries)
 * 2. Checks store open status & generates sequential G-xxxx orderNumber atomically
 * 3. Live-reads master products & partner shops inside runTransaction
 * 4. Strictly enforces shop availability (isActive, isOpen, isAcceptingOrders, operating hours, temp closure)
 * 5. Reserves shop stock atomically & writes subOrders + stockLogs + parent Order
 */
export async function placeOrder(
  orderData: Omit<Order, 'id' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const cleanKey = orderData.idempotencyKey
    ? orderData.idempotencyKey.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48)
    : '';
  const orderId = cleanKey ? `ORD-${cleanKey}` : 'ORD-' + Math.floor(100000 + Math.random() * 900000);
  const now = new Date().toISOString();
  const nowDate = new Date();

  if (isFirebaseConnected && db) {
    const custLat = toSafeNumber(orderData.deliveryAddress?.lat, DARK_STORE_COORDS.lat);
    const custLng = toSafeNumber(orderData.deliveryAddress?.lng, DARK_STORE_COORDS.lng);

    // Pre-fetch shop and rider candidate IDs so we can tx.get() them inside runTransaction
    const [shopsListSnap, ridersListSnap] = await Promise.all([
      getDocs(collection(db, 'shops')),
      getDocs(collection(db, 'riders')),
    ]);

    const candidateShopIds = shopsListSnap.docs.map((d) => d.id);
    const candidateRiderIds = ridersListSnap.docs
      .filter((d) => {
        const r = d.data();
        return r.isActive === true && r.status === 'online' && !r.currentOrderId;
      })
      .map((d) => d.id);

    let createdOrderForCache: Order | null = null;

    await runTransaction(db, async (tx) => {
      const orderRef = doc(db!, 'orders', orderId);
      const existingOrderSnap = await tx.get(orderRef);
      if (existingOrderSnap.exists()) {
        // Idempotent retry: order already created
        createdOrderForCache = {
          id: existingOrderSnap.id,
          ...(existingOrderSnap.data() as Omit<Order, 'id'>),
        } as Order;
        return;
      }

      const appConfigRef = doc(db!, 'settings', 'appConfig');
      const countersRef = doc(db!, 'settings', 'counters');
      const [appConfigSnap, countersSnap] = await Promise.all([
        tx.get(appConfigRef),
        tx.get(countersRef),
      ]);

      const appConfigData = appConfigSnap.exists() ? (appConfigSnap.data() as AppConfig) : null;
      if (appConfigData && appConfigData.isStoreOpen === false) {
        throw new Error('Gozi store is currently closed and not accepting new orders.');
      }

      const routingCfg = {
        maxShopClusterDistanceKm: toSafeNumber(appConfigData?.routingConfig?.maxShopClusterDistanceKm, 4),
        maxCustomerDistanceKm: toSafeNumber(appConfigData?.routingConfig?.maxCustomerDistanceKm, 8),
        maxDeliveryTimeMinutes: toSafeNumber(appConfigData?.routingConfig?.maxDeliveryTimeMinutes, 45),
        maxShopsPerOrder: toSafePositiveInt(appConfigData?.routingConfig?.maxShopsPerOrder, 3),
        shopAcceptanceTimeoutSeconds: toSafePositiveInt(
          appConfigData?.routingConfig?.shopAcceptanceTimeoutSeconds,
          120
        ),
      };

      // Generate sequential orderNumber atomically
      const currentOrderSeq = countersSnap.exists()
        ? toSafePositiveInt(countersSnap.data()?.lastOrderNumber, 1000)
        : 1000;
      const nextOrderSeq = currentOrderSeq + 1;
      const sequentialOrderNumber = `G-${nextOrderSeq}`;

      // 1. Live-read all master products in cart
      const itemProductIds = Array.from(
        new Set(orderData.items.map((i) => i.productId).filter(Boolean))
      );
      const productSnaps = await Promise.all(
        itemProductIds.map((pid) => tx.get(doc(db!, 'products', pid)))
      );
      const liveProducts = new Map<string, Product>();
      for (const snap of productSnaps) {
        if (snap.exists()) {
          liveProducts.set(snap.id, { id: snap.id, ...(snap.data() as any) } as Product);
        }
      }

      // 2. Live-read all candidate shops inside transaction and enforce strict availability
      const shopSnaps = await Promise.all(
        candidateShopIds.map((sid) => tx.get(doc(db!, 'shops', sid)))
      );
      const allLiveShops = shopSnaps
        .filter((s) => s.exists())
        .map((s) => ({ id: s.id, ...(s.data() as Omit<Shop, 'id'>) } as Shop));

      const openShops = allLiveShops
        .filter((s) => {
          const avail = evaluateShopAvailability(s, nowDate);
          if (!avail.eligible) return false;
          const dist = calculateDistanceKm(custLat, custLng, Number(s.latitude), Number(s.longitude));
          return dist <= routingCfg.maxCustomerDistanceKm;
        })
        .map((s) => ({
          shop: s,
          distKm: calculateDistanceKm(custLat, custLng, Number(s.latitude), Number(s.longitude)),
        }))
        .sort((a, b) => a.distKm - b.distKm);

      // 3. Live-read candidate riders
      const riderSnaps = await Promise.all(
        candidateRiderIds.map((rid) => tx.get(doc(db!, 'riders', rid)))
      );
      const availableRiders = riderSnaps
        .filter((r) => r.exists())
        .map((r) => ({ id: r.id, ...(r.data() as any) }))
        .filter((r) => r.isActive === true && r.status === 'online' && !r.currentOrderId)
        .sort((a, b) => {
          const dA = calculateDistanceKm(
            custLat,
            custLng,
            toSafeNumber(a.lat, DARK_STORE_COORDS.lat),
            toSafeNumber(a.lng, DARK_STORE_COORDS.lng)
          );
          const dB = calculateDistanceKm(
            custLat,
            custLng,
            toSafeNumber(b.lat, DARK_STORE_COORDS.lat),
            toSafeNumber(b.lng, DARK_STORE_COORDS.lng)
          );
          return dA - dB;
        });

      const shopCarriesItem = (shop: Shop, prod: Product, neededQty: number) => {
        const catMatch = (shop.assignedCategories || []).includes(prod.categoryId);
        const prodMatch = (shop.assignedProductIds || []).includes(prod.id);
        if (!catMatch && !prodMatch) {
          return { ok: false, price: toSafeNumber(prod.sellingPrice, 0) };
        }

        const entry = shop.shopStock?.[prod.id];
        if (entry) {
          const total = toSafePositiveInt(entry.stockCount, 0);
          const reserved = toSafePositiveInt(entry.reservedCount, 0);
          const available = Math.max(0, total - reserved);
          const inStock = entry.inStock !== false && available >= neededQty;
          const unitPrice =
            entry.priceOverride != null && toSafeNumber(entry.priceOverride, 0) > 0
              ? toSafeNumber(entry.priceOverride, 0)
              : toSafeNumber(prod.sellingPrice, 0);
          return { ok: inStock, price: unitPrice };
        }

        const rawStockQty = (prod as any).stockQuantity;
        const trackMaster = (prod as any).trackStock && typeof rawStockQty === 'number';
        const masterOk = prod.inStock !== false && (!trackMaster || rawStockQty >= neededQty);
        return { ok: masterOk, price: toSafeNumber(prod.sellingPrice, 0) };
      };

      // Validate live products first
      const liveCartItems: Array<{ reqItem: Order['items'][number]; prod: Product; qty: number }> = [];
      for (const reqItem of orderData.items) {
        const qty = toSafePositiveInt(reqItem.qty, 1);
        if (qty <= 0) {
          throw new Error(`Invalid quantity for "${reqItem.name}".`);
        }
        const liveProd = liveProducts.get(reqItem.productId);
        if (!liveProd) {
          throw new Error(`"${reqItem.name}" is no longer available in catalog.`);
        }
        if (liveProd.isHidden) {
          throw new Error(`"${liveProd.name}" is currently unavailable.`);
        }
        liveCartItems.push({ reqItem, prod: liveProd, qty });
      }

      if (liveCartItems.length === 0) {
        throw new Error('Your cart is empty.');
      }

      const verifiedItems: Order['items'] = [];
      const stopsMap = new Map<
        string,
        {
          shop: Shop;
          distKm: number;
          items: Array<{
            productId: string;
            name: string;
            imageUrl: string;
            unit: string;
            qty: number;
            unitPrice: number;
            costPrice: number;
            categoryId?: string;
            categoryName?: string;
          }>;
          subtotal: number;
        }
      >();
      const productStockMutations = new Map<string, { nextQty: number; inStock: boolean }>();
      let estimatedDeliveryMinutes = toSafePositiveInt(appConfigData?.estimatedMinutes, 12);

      if (allLiveShops.length > 0 && openShops.length === 0) {
        throw new Error(
          'All nearby partner shops are currently closed or not accepting orders. Please try again shortly.'
        );
      }

      if (openShops.length > 0) {
        // 1. Evaluate single-shop candidates sorted by estimated delivery time (prepTime + travel)
        const singleShopCandidates = openShops
          .filter(({ shop }) =>
            liveCartItems.every(({ prod, qty }) => shopCarriesItem(shop, prod, qty).ok)
          )
          .map(({ shop, distKm }) => {
            const prep = toSafePositiveInt(shop.prepTimeMinutes, 10);
            const estMins = Math.round(prep + distKm * 2.5);
            return { shop, distKm, estMins };
          })
          .filter((c) => c.estMins <= routingCfg.maxDeliveryTimeMinutes)
          .sort((a, b) => a.estMins - b.estMins);

        let chosenPerItem: Array<{ shop: Shop; distKm: number; unitPrice: number }> | null = null;

        if (singleShopCandidates.length > 0) {
          const best = singleShopCandidates[0];
          estimatedDeliveryMinutes = Math.max(8, best.estMins);
          chosenPerItem = liveCartItems.map(({ prod, qty }) => ({
            shop: best.shop,
            distKm: best.distKm,
            unitPrice: shopCarriesItem(best.shop, prod, qty).price,
          }));
        } else {
          // 2. Multi-shop cluster search: evaluate overall pickup route & cluster limits
          const candidatesPerItem = liveCartItems.map(({ prod, qty }) =>
            openShops.filter(({ shop }) => shopCarriesItem(shop, prod, qty).ok).slice(0, 6)
          );
          for (let i = 0; i < candidatesPerItem.length; i++) {
            if (candidatesPerItem[i].length === 0) {
              throw new Error(
                `"${liveCartItems[i].prod.name}" is out of stock or unavailable across all open nearby shops.`
              );
            }
          }

          let bestClusterScore = Infinity;
          const currentAssign: Array<{ shop: Shop; distKm: number }> = [];
          let iterations = 0;

          const dfs = (idx: number) => {
            if (iterations > 400) return;
            if (idx === candidatesPerItem.length) {
              iterations++;
              const uniqueShops = Array.from(
                new Map(currentAssign.map((c) => [c.shop.id, c])).values()
              );
              if (uniqueShops.length > routingCfg.maxShopsPerOrder) return;
              for (let i = 0; i < uniqueShops.length; i++) {
                for (let j = i + 1; j < uniqueShops.length; j++) {
                  const pairDist = calculateDistanceKm(
                    Number(uniqueShops[i].shop.latitude),
                    Number(uniqueShops[i].shop.longitude),
                    Number(uniqueShops[j].shop.latitude),
                    Number(uniqueShops[j].shop.longitude)
                  );
                  if (pairDist > routingCfg.maxShopClusterDistanceKm) return;
                }
              }
              const sorted = [...uniqueShops].sort((a, b) => b.distKm - a.distKm);
              let routeKm = 0;
              for (let i = 0; i < sorted.length - 1; i++) {
                routeKm += calculateDistanceKm(
                  Number(sorted[i].shop.latitude),
                  Number(sorted[i].shop.longitude),
                  Number(sorted[i + 1].shop.latitude),
                  Number(sorted[i + 1].shop.longitude)
                );
              }
              routeKm += sorted[sorted.length - 1].distKm;
              const maxPrep = Math.max(
                ...uniqueShops.map((u) => toSafePositiveInt(u.shop.prepTimeMinutes, 10))
              );
              const estMins = Math.round(maxPrep + routeKm * 2.5 + (uniqueShops.length - 1) * 3);
              if (estMins <= routingCfg.maxDeliveryTimeMinutes && estMins < bestClusterScore) {
                bestClusterScore = estMins;
                chosenPerItem = currentAssign.map((c, i) => ({
                  shop: c.shop,
                  distKm: c.distKm,
                  unitPrice: shopCarriesItem(c.shop, liveCartItems[i].prod, liveCartItems[i].qty)
                    .price,
                }));
              }
              return;
            }
            for (const cand of candidatesPerItem[idx]) {
              currentAssign.push(cand);
              dfs(idx + 1);
              currentAssign.pop();
            }
          };
          dfs(0);
          if (bestClusterScore < Infinity) {
            estimatedDeliveryMinutes = Math.max(10, bestClusterScore);
          }
        }

        if (!chosenPerItem) {
          throw new Error(
            'No open nearby shop cluster within delivery limits can fulfill all items in your cart.'
          );
        }

        liveCartItems.forEach(({ reqItem, prod, qty }, idx) => {
          const picked = chosenPerItem![idx];
          const unitPrice = picked.unitPrice;
          const costPrice = toSafeNumber((prod as any).costPrice, unitPrice * 0.8);
          const imageUrl = prod.images?.[0] || reqItem.imageUrl || '';
          const categoryName = (prod as any).categoryName || '';

          verifiedItems.push({
            productId: prod.id,
            name: prod.name,
            unit: prod.unit || reqItem.unit,
            price: unitPrice,
            costPrice,
            qty,
            imageUrl,
            categoryId: prod.categoryId,
            categoryName,
            shopId: picked.shop.id,
            shopName: picked.shop.name,
          });

          const existingStop = stopsMap.get(picked.shop.id);
          const stopItem = {
            productId: prod.id,
            name: prod.name,
            imageUrl,
            unit: prod.unit || reqItem.unit,
            qty,
            unitPrice,
            costPrice,
            categoryId: prod.categoryId,
            categoryName,
          };
          if (existingStop) {
            existingStop.items.push(stopItem);
            existingStop.subtotal += unitPrice * qty;
          } else {
            stopsMap.set(picked.shop.id, {
              shop: picked.shop,
              distKm: picked.distKm,
              items: [stopItem],
              subtotal: unitPrice * qty,
            });
          }
        });
      } else {
        // Only reached when zero partner shops exist in Firestore at all
        for (const { reqItem, prod, qty } of liveCartItems) {
          if (prod.inStock === false) {
            throw new Error(`"${prod.name}" is currently out of stock.`);
          }
          const rawStockQty = (prod as any).stockQuantity;
          if ((prod as any).trackStock && typeof rawStockQty === 'number') {
            if (rawStockQty < qty) {
              throw new Error(`Only ${rawStockQty} left for "${prod.name}".`);
            }
            const nextQty = Math.max(0, rawStockQty - qty);
            productStockMutations.set(prod.id, {
              nextQty,
              inStock: nextQty > 0,
            });
          }
          const unitPrice = toSafeNumber(prod.sellingPrice, reqItem.price);
          verifiedItems.push({
            productId: prod.id,
            name: prod.name,
            unit: prod.unit || reqItem.unit,
            price: unitPrice,
            costPrice: toSafeNumber((prod as any).costPrice, unitPrice * 0.8),
            qty,
            imageUrl: prod.images?.[0] || reqItem.imageUrl || '',
            categoryId: prod.categoryId,
            categoryName: (prod as any).categoryName || '',
          });
        }
      }

      // Build ordered pickupStops, reserve stock atomically on each shop, and build subOrders
      const sortedStops = Array.from(stopsMap.values()).sort((a, b) => b.distKm - a.distKm);
      let platformFeeTotal = 0;
      const subOrderDocs: Array<{ id: string; data: any }> = [];
      const acceptanceDeadlineAt = new Date(
        nowDate.getTime() + routingCfg.shopAcceptanceTimeoutSeconds * 1000
      ).toISOString();

      const pickupStops: PickupStop[] = sortedStops.map((s, index) => {
        const feePercent = toSafeNumber(s.shop.platformFeePercent, 10);
        const feeFlat = toSafeNumber(s.shop.platformFeeFlat, 0);
        const platformFee = Math.round((s.subtotal * feePercent) / 100 + feeFlat);
        const shopPayout = Math.max(0, s.subtotal - platformFee);
        platformFeeTotal += platformFee;

        // Reserve stock on shop atomically
        const nextShopStock = { ...(s.shop.shopStock || {}) };
        let modifiedShopStock = false;
        const aggregatedQtyByProduct = new Map<string, { qty: number; name: string }>();
        for (const it of s.items) {
          const prev = aggregatedQtyByProduct.get(it.productId);
          aggregatedQtyByProduct.set(it.productId, {
            qty: (prev?.qty || 0) + it.qty,
            name: it.name,
          });
        }

        for (const [pid, info] of aggregatedQtyByProduct.entries()) {
          const entry = nextShopStock[pid] || {
            inStock: true,
            stockCount: 20,
            reservedCount: 0,
          };
          const total = toSafePositiveInt(entry.stockCount, 0);
          const reserved = toSafePositiveInt(entry.reservedCount, 0);
          const available = Math.max(0, total - reserved);
          if (entry.inStock === false || available < info.qty) {
            throw new Error(
              `Insufficient stock for "${info.name}" at ${s.shop.name} (available: ${available}).`
            );
          }
          nextShopStock[pid] = {
            ...entry,
            reservedCount: reserved + info.qty,
            updatedAt: now,
          };
          modifiedShopStock = true;

          const logRef = doc(collection(db!, 'stockLogs'));
          tx.set(logRef, {
            id: logRef.id,
            shopId: s.shop.id,
            productId: pid,
            productName: info.name,
            delta: -info.qty,
            previousStock: available,
            newStock: available - info.qty,
            reason: 'ORDER_ACCEPTED_RESERVE',
            actorUid: orderData.userId || 'consumer',
            referenceId: `SUB-${orderId}-${index + 1}`,
            createdAt: now,
          });
        }

        if (modifiedShopStock) {
          tx.update(doc(db!, 'shops', s.shop.id), {
            shopStock: nextShopStock,
            updatedAt: now,
          });
        }

        const subId = `SUB-${orderId}-${index + 1}`;
        const pickupOtp = String(Math.floor(1000 + Math.random() * 9000));
        subOrderDocs.push({
          id: subId,
          data: stripUndefinedDeep({
            id: subId,
            subOrderNumber: `${sequentialOrderNumber}-S${index + 1}`,
            parentOrderId: orderId,
            parentOrderNumber: sequentialOrderNumber,
            shopId: s.shop.id,
            shopName: s.shop.name,
            shopPhone: s.shop.phone || '',
            shopAddress: s.shop.address || '',
            shopLat: toSafeNumber(s.shop.latitude, DARK_STORE_COORDS.lat),
            shopLng: toSafeNumber(s.shop.longitude, DARK_STORE_COORDS.lng),
            stopOrder: index + 1,
            customerName: orderData.customerName,
            customerPhone: orderData.customerPhone,
            deliveryAddress: {
              fullAddress: orderData.deliveryAddress?.fullAddress || 'Hetauda, Nepal',
              landmark: orderData.deliveryAddress?.landmark || '',
              lat: custLat,
              lng: custLng,
            },
            items: s.items.map((it) => ({
              ...it,
              subtotal: it.unitPrice * it.qty,
            })),
            subtotal: s.subtotal,
            platformFee,
            shopEarnings: shopPayout,
            pickupOtp,
            pickupOtpVerified: false,
            status: 'PENDING_ACCEPTANCE',
            stockReserved: true,
            stockCommitted: false,
            acceptanceDeadlineAt,
            riderId: null,
            createdAt: now,
            updatedAt: now,
          }),
        });

        return {
          stopOrder: index + 1,
          shopId: s.shop.id,
          shopName: s.shop.name,
          address: s.shop.address || '',
          lat: toSafeNumber(s.shop.latitude, DARK_STORE_COORDS.lat),
          lng: toSafeNumber(s.shop.longitude, DARK_STORE_COORDS.lng),
          phone: s.shop.phone || '',
          items: s.items.map((it) => ({
            productId: it.productId,
            name: it.name,
            qty: it.qty,
            unitPrice: it.unitPrice,
          })),
          subtotal: s.subtotal,
          platformFee,
          shopPayout,
          pickedUp: false,
        };
      });

      const authoritativeItemTotal = verifiedItems.reduce(
        (sum, item) => sum + toSafeNumber(item.price, 0) * toSafePositiveInt(item.qty, 1),
        0
      );
      const baseDeliveryFee = appConfigData
        ? toSafeNumber(appConfigData.deliveryFee, 0)
        : toSafeNumber(orderData.bill?.deliveryFee, 0);
      const freeAbove = toSafeNumber(appConfigData?.freeDeliveryAbove, 0);
      const authoritativeDeliveryFee =
        freeAbove > 0 && authoritativeItemTotal >= freeAbove ? 0 : baseDeliveryFee;
      const authoritativeGrandTotal = authoritativeItemTotal + authoritativeDeliveryFee;

      const chosenRider = subOrderDocs.length === 0 ? availableRiders[0] || null : null;
      const initialStatus: OrderStatus =
        subOrderDocs.length > 0 ? 'pending' : chosenRider ? 'pending' : 'queued_for_rider';

      const fullOrder: Order = stripUndefinedDeep({
        ...orderData,
        id: orderId,
        orderNumber: sequentialOrderNumber,
        idempotencyKey: cleanKey || orderId,
        deliveryAddress: {
          fullAddress: orderData.deliveryAddress?.fullAddress || 'Hetauda, Nepal',
          landmark: orderData.deliveryAddress?.landmark || '',
          lat: custLat,
          lng: custLng,
        },
        items: verifiedItems,
        bill: {
          itemTotal: authoritativeItemTotal,
          deliveryFee: authoritativeDeliveryFee,
          grandTotal: authoritativeGrandTotal,
        },
        paymentMethod: 'COD',
        paymentStatus: 'pending',
        customerDeliveryOtp: String(Math.floor(1000 + Math.random() * 9000)),
        deliveryOtpVerified: false,
        status: initialStatus,
        fulfillmentStage:
          subOrderDocs.length > 0 ? 'WAITING_FOR_SHOP_ACCEPTANCE' : 'ORDER_PLACED',
        riderId: chosenRider ? chosenRider.id : null,
        riderName: chosenRider ? chosenRider.name : null,
        riderPhone: chosenRider ? chosenRider.phone : null,
        riderDetails: chosenRider
          ? {
              id: chosenRider.riderNumber || chosenRider.id,
              name: chosenRider.name,
              phone: chosenRider.phone,
              vehicleNumber: chosenRider.vehicleNumber || '',
              photoUrl: chosenRider.photoUrl || '',
              lat: toSafeNumber(chosenRider.lat, DARK_STORE_COORDS.lat),
              lng: toSafeNumber(chosenRider.lng, DARK_STORE_COORDS.lng),
            }
          : null,
        shopIds: pickupStops.map((s) => s.shopId),
        subOrderIds: subOrderDocs.map((s) => s.id),
        pickupStops,
        platformFeeTotal,
        deliveryEtaMinutes: estimatedDeliveryMinutes,
        assignmentAttempts: sortedStops.map((s, idx) => ({
          shopId: s.shop.id,
          shopName: s.shop.name,
          subOrderId: subOrderDocs[idx].id,
          status: 'PENDING',
          attemptedAt: now,
        })),
        timeline: [
          {
            status: initialStatus,
            stage: subOrderDocs.length > 0 ? 'WAITING_FOR_SHOP_ACCEPTANCE' : 'ORDER_PLACED',
            title: 'Order Placed',
            description:
              subOrderDocs.length > 0
                ? `Routed to ${sortedStops.map((s) => s.shop.name).join(', ')}`
                : 'Order received by Gozi Hub',
            actor: orderData.userId || 'customer',
            at: now,
          },
        ],
        createdAt: now,
        updatedAt: now,
      }) as Order;

      tx.set(
        countersRef,
        {
          lastOrderNumber: nextOrderSeq,
          updatedAt: now,
        },
        { merge: true }
      );
      for (const sub of subOrderDocs) {
        tx.set(doc(db!, 'subOrders', sub.id), sub.data);
      }
      for (const [prodId, prodMut] of productStockMutations.entries()) {
        tx.update(doc(db!, 'products', prodId), {
          stockQuantity: prodMut.nextQty,
          inStock: prodMut.inStock,
          updatedAt: now,
        });
      }
      if (chosenRider) {
        tx.update(doc(db!, 'riders', chosenRider.id), {
          status: 'busy',
          currentOrderId: orderId,
          updatedAt: now,
        });
      }
      tx.set(orderRef, fullOrder);
      tx.set(doc(db!, 'orderOtps', orderId), {
        orderId,
        type: 'CUSTOMER_DELIVERY',
        otp: (fullOrder as any).customerDeliveryOtp,
        verified: false,
        attempts: 0,
        createdAt: now,
        updatedAt: now,
      });
      createdOrderForCache = fullOrder;
    });

    if (createdOrderForCache) {
      upsertCachedUserOrder(orderData.userId, createdOrderForCache);
    }

    console.log('[Gozii DataService] Transactional order placed:', orderId);
    return orderId;
  }

  const fullOrder: Order = {
    ...orderData,
    id: orderId,
    status: 'pending',
    fulfillmentStage: 'WAITING_FOR_SHOP_ACCEPTANCE',
    createdAt: now,
    updatedAt: now,
  };
  inMemoryOrders.unshift(fullOrder);
  listeners.userOrders.forEach((cb) => cb([...inMemoryOrders]));
  startDemoOrderProgression(orderId);
  return orderId;
}

/**
 * Subscribe to a single live Order
 */
export function subscribeOrder(orderId: string, callback: (order: Order | null) => void): () => void {
  if (isFirebaseConnected && db) {
    try {
      const docRef = doc(db, 'orders', orderId);
      const unsubscribe = onSnapshot(docRef, (snapshot) => {
        if (snapshot.exists()) {
          callback({ id: snapshot.id, ...snapshot.data() } as Order);
        } else {
          const found = inMemoryOrders.find(o => o.id === orderId) || null;
          callback(found);
        }
      }, (err) => {
        console.warn('[Gozii DataService] Firestore order listen error:', err);
        const found = inMemoryOrders.find(o => o.id === orderId) || null;
        callback(found);
      });
      return unsubscribe;
    } catch (e) {
      console.warn('[Gozii DataService] Order subscribe exception:', e);
    }
  }

  const found = inMemoryOrders.find(o => o.id === orderId) || null;
  callback(found);

  if (!listeners.orders.has(orderId)) {
    listeners.orders.set(orderId, new Set());
  }
  const set = listeners.orders.get(orderId)!;
  set.add(callback);

  return () => {
    set.delete(callback);
  };
}

// Singleton shared user orders subscription state (prevents duplicate listeners,
// avoids composite-index failures, prevents stale cache overwrites, and keeps active orders intact).
interface SharedOrdersChannel {
  userId: string;
  orders: Order[];
  loading: boolean;
  error: string | null;
  fromCache: boolean;
  hasServerSnapshot: boolean;
  subscribers: Set<(state: UserOrdersState) => void>;
  unsubFirestore: (() => void) | null;
}

const userOrdersChannels = new Map<string, SharedOrdersChannel>();

function sortOrdersNewestFirst(list: Order[]): Order[] {
  return [...list].sort(
    (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
  );
}

function mergeOrdersByFreshness(primary: Order[], secondary: Order[]): Order[] {
  const map = new Map<string, Order>();
  for (const o of secondary) {
    map.set(o.id, o);
  }
  for (const o of primary) {
    const existing = map.get(o.id);
    if (!existing) {
      map.set(o.id, o);
    } else {
      const existingUpdated = new Date(existing.updatedAt || existing.createdAt || 0).getTime();
      const nextUpdated = new Date(o.updatedAt || o.createdAt || 0).getTime();
      map.set(o.id, nextUpdated >= existingUpdated ? o : existing);
    }
  }
  return sortOrdersNewestFirst(Array.from(map.values()));
}

function notifyOrdersChannel(channel: SharedOrdersChannel) {
  const payload: UserOrdersState = {
    orders: channel.orders,
    loading: channel.loading,
    error: channel.error,
    fromCache: channel.fromCache,
  };
  channel.subscribers.forEach((cb) => cb(payload));
}

export function upsertCachedUserOrder(userId: string, order: Order) {
  if (!userId) return;
  const channel = userOrdersChannels.get(userId);
  if (channel) {
    channel.orders = mergeOrdersByFreshness([order], channel.orders);
    channel.loading = false;
    notifyOrdersChannel(channel);
    AsyncStorage.setItem(
      `${STORAGE_KEY_ORDERS_PREFIX}${userId}`,
      JSON.stringify(channel.orders.slice(0, 40))
    ).catch(() => {});
  } else {
    AsyncStorage.getItem(`${STORAGE_KEY_ORDERS_PREFIX}${userId}`)
      .then((raw) => {
        const prev = raw ? (JSON.parse(raw) as Order[]) : [];
        const merged = mergeOrdersByFreshness([order], prev);
        return AsyncStorage.setItem(
          `${STORAGE_KEY_ORDERS_PREFIX}${userId}`,
          JSON.stringify(merged.slice(0, 40))
        );
      })
      .catch(() => {});
  }
}

export function getLatestActiveOrder(orders: Order[]): Order | null {
  const sorted = sortOrdersNewestFirst(orders);
  return sorted.find((o) => isOrderActive(o.status)) || null;
}

export function getActiveOrders(orders: Order[]): Order[] {
  return sortOrdersNewestFirst(orders).filter((o) => isOrderActive(o.status));
}

/**
 * Subscribe to user orders with full loading/error/reconnecting state, cache-first persistence,
 * and shared single Firestore listener per userId (no composite index required).
 */
export function subscribeUserOrdersState(
  userId: string,
  callback: (state: UserOrdersState) => void
): () => void {
  if (!userId) {
    callback({ orders: [], loading: false, error: null, fromCache: false });
    return () => {};
  }

  let channel = userOrdersChannels.get(userId);
  if (!channel) {
    channel = {
      userId,
      orders: [],
      loading: true,
      error: null,
      fromCache: false,
      hasServerSnapshot: false,
      subscribers: new Set(),
      unsubFirestore: null,
    };
    userOrdersChannels.set(userId, channel);

    // Hydrate from AsyncStorage ONLY if server snapshot hasn't arrived yet
    AsyncStorage.getItem(`${STORAGE_KEY_ORDERS_PREFIX}${userId}`)
      .then((raw) => {
        if (!raw || !channel || channel.hasServerSnapshot) return;
        const parsed = JSON.parse(raw) as Order[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          channel.orders = mergeOrdersByFreshness(channel.orders, parsed);
          channel.fromCache = true;
          notifyOrdersChannel(channel);
        }
      })
      .catch(() => {});

    if (isFirebaseConnected && db) {
      try {
        // Query ONLY by userId (no orderBy) to avoid missing composite index failures; sort client-side
        const q = query(collection(db, 'orders'), where('userId', '==', userId));
        channel.unsubFirestore = onSnapshot(
          q,
          { includeMetadataChanges: true },
          (snapshot) => {
            if (!channel) return;
            const fetched = sortOrdersNewestFirst(
              snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as Order))
            );
            const isFromCache = snapshot.metadata.fromCache;

            // Never wipe already-loaded active orders with a transient empty cache snapshot
            if (isFromCache && fetched.length === 0 && channel.orders.length > 0) {
              channel.loading = false;
              channel.fromCache = true;
              notifyOrdersChannel(channel);
              return;
            }

            if (!isFromCache) {
              channel.hasServerSnapshot = true;
              // Preserve any freshly-placed optimistic orders until server catches up
              const recentLocal = channel.orders.filter(
                (o) =>
                  !fetched.some((f) => f.id === o.id) &&
                  Date.now() - new Date(o.createdAt || 0).getTime() < 15000
              );
              channel.orders = mergeOrdersByFreshness(fetched, recentLocal);
            } else {
              channel.orders = mergeOrdersByFreshness(fetched, channel.orders);
            }

            channel.loading = false;
            channel.error = null;
            channel.fromCache = isFromCache;

            AsyncStorage.setItem(
              `${STORAGE_KEY_ORDERS_PREFIX}${userId}`,
              JSON.stringify(channel.orders.slice(0, 40))
            ).catch(() => {});

            notifyOrdersChannel(channel);
          },
          (err) => {
            if (!channel) return;
            console.warn('[Gozii DataService] Firestore user orders error:', err);
            channel.loading = false;
            channel.error = 'Reconnecting to live order updates...';
            channel.fromCache = true;
            notifyOrdersChannel(channel);
          }
        );
      } catch (e: any) {
        console.warn('[Gozii DataService] User orders exception:', e);
        channel.loading = false;
        channel.error = e?.message || 'Unable to connect to order stream.';
      }
    } else {
      channel.orders = sortOrdersNewestFirst(
        inMemoryOrders.filter((o) => o.userId === userId)
      );
      channel.loading = false;
      const demoCb = (all: Order[]) => {
        if (!channel) return;
        channel.orders = sortOrdersNewestFirst(all.filter((o) => o.userId === userId));
        channel.loading = false;
        notifyOrdersChannel(channel);
      };
      listeners.userOrders.add(demoCb);
      channel.unsubFirestore = () => {
        listeners.userOrders.delete(demoCb);
      };
    }
  }

  channel.subscribers.add(callback);
  callback({
    orders: channel.orders,
    loading: channel.loading,
    error: channel.error,
    fromCache: channel.fromCache,
  });

  return () => {
    if (!channel) return;
    channel.subscribers.delete(callback);
    if (channel.subscribers.size === 0) {
      if (channel.unsubFirestore) {
        channel.unsubFirestore();
      }
      userOrdersChannels.delete(userId);
    }
  };
}

/**
 * Subscribe to user orders list (backward-compatible wrapper)
 */
export function subscribeUserOrders(
  userId: string,
  callback: (orders: Order[]) => void
): () => void {
  return subscribeUserOrdersState(userId, (state) => {
    callback(state.orders);
  });
}

/**
 * Demo Simulation Helper for offline/test environments
 */
function startDemoOrderProgression(orderId: string) {
  const steps: { status: OrderStatus; delay: number; rider?: any }[] = [
    { status: 'packing', delay: 4000 },
    { 
      status: 'handover', 
      delay: 9000, 
      rider: { 
        name: 'Suman Thapa', 
        phone: '+977 9841234567', 
        photoUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80',
        lat: 27.4250,
        lng: 85.0380,
      } 
    },
    { 
      status: 'reached', 
      delay: 15000, 
      rider: { 
        name: 'Suman Thapa', 
        phone: '+977 9841234567', 
        photoUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80',
        lat: 27.4280,
        lng: 85.0340,
      } 
    },
    { status: 'delivered', delay: 22000 },
  ];

  steps.forEach(({ status, delay, rider }) => {
    setTimeout(() => {
      const order = inMemoryOrders.find(o => o.id === orderId);
      if (order) {
        order.status = status;
        if (rider) {
          order.rider = rider;
        }
        order.updatedAt = new Date().toISOString();

        const subscribers = listeners.orders.get(orderId);
        if (subscribers) {
          subscribers.forEach(cb => cb({ ...order }));
        }
        listeners.userOrders.forEach(cb => cb([...inMemoryOrders]));
      }
    }, delay);
  });
}
