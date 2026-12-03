import AsyncStorage from '@react-native-async-storage/async-storage';
import { 
  collection, 
  doc, 
  onSnapshot, 
  setDoc, 
  query, 
  where, 
  orderBy,
  getDocs,
  getDoc,
  runTransaction
} from 'firebase/firestore';
import { db, isFirebaseConnected } from './firebase';
import { calculateDistanceKm, DARK_STORE_COORDS } from '../utils/geo';
import { toSafeNumber, toSafePositiveInt } from '../utils/numberUtils';
import { 
  INITIAL_APP_CONFIG, 
  INITIAL_CATEGORIES, 
  INITIAL_PRODUCTS, 
  INITIAL_USER 
} from '../mock/mockData';
import { Category, Product, AppConfig, Order, UserProfile, OrderStatus, DepartmentName, Shop, PickupStop } from '../types';

const STORAGE_KEY_CATEGORIES = '@gozii_catalog_categories';
const STORAGE_KEY_PRODUCTS = '@gozii_catalog_products';
const STORAGE_KEY_CATALOG_VER = '@gozii_catalog_ver';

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
 * 1. Reads live master products & open partner shops inside runTransaction
 * 2. Validates stock & authoritative prices, atomically decrements stock
 * 3. Prioritizes single closest shop or builds ordered pickupStops under 1 Order ID & 1 delivery fee
 * 4. Locks closest available rider inside transaction, or queues as queued_for_rider
 */
export async function placeOrder(orderData: Omit<Order, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
  const orderId = 'ORD-' + Math.floor(100000 + Math.random() * 900000);
  const now = new Date().toISOString();

  if (isFirebaseConnected && db) {
    const custLat = toSafeNumber(orderData.deliveryAddress?.lat, DARK_STORE_COORDS.lat);
    const custLng = toSafeNumber(orderData.deliveryAddress?.lng, DARK_STORE_COORDS.lng);
    const deliveryFee = toSafeNumber(orderData.bill?.deliveryFee, 0);

    // Pre-fetch shop and rider candidate IDs so we can tx.get() them inside runTransaction
    const [shopsListSnap, ridersListSnap] = await Promise.all([
      getDocs(collection(db, 'shops')),
      getDocs(collection(db, 'riders')),
    ]);

    const candidateShopIds = shopsListSnap.docs.map((d) => d.id);
    const candidateRiderIds = ridersListSnap.docs
      .filter((d) => {
        const r = d.data();
        return r.isActive !== false && r.status === 'online' && !r.currentOrderId;
      })
      .map((d) => d.id);

    await runTransaction(db, async (tx) => {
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

      // 2. Live-read all candidate shops
      const shopSnaps = await Promise.all(
        candidateShopIds.map((sid) => tx.get(doc(db!, 'shops', sid)))
      );
      const openShops = shopSnaps
        .filter((s) => s.exists())
        .map((s) => ({ id: s.id, ...(s.data() as Omit<Shop, 'id'>) } as Shop))
        .filter((s) => s.isActive !== false && s.isOpen !== false)
        .map((s) => ({
          shop: s,
          distKm: calculateDistanceKm(custLat, custLng, s.latitude, s.longitude),
        }))
        .sort((a, b) => a.distKm - b.distKm);

      // 3. Live-read candidate riders and sort by distance to customer/hub
      const riderSnaps = await Promise.all(
        candidateRiderIds.map((rid) => tx.get(doc(db!, 'riders', rid)))
      );
      const availableRiders = riderSnaps
        .filter((r) => r.exists())
        .map((r) => ({ id: r.id, ...(r.data() as any) }))
        .filter((r) => r.isActive !== false && r.status === 'online' && !r.currentOrderId)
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

      // Helper: check if shop carries a product with enough stock
      const shopCarriesItem = (shop: Shop, prod: Product, neededQty: number) => {
        const catMatch = (shop.assignedCategories || []).includes(prod.categoryId);
        const prodMatch = (shop.assignedProductIds || []).includes(prod.id);
        if (!catMatch && !prodMatch) return { ok: false, price: toSafeNumber(prod.sellingPrice, 0) };

        const entry = shop.shopStock?.[prod.id];
        if (entry) {
          const inStock = entry.inStock !== false && toSafePositiveInt(entry.stockCount, 0) >= neededQty;
          const unitPrice =
            entry.priceOverride != null && toSafeNumber(entry.priceOverride, 0) > 0
              ? toSafeNumber(entry.priceOverride, 0)
              : toSafeNumber(prod.sellingPrice, 0);
          return { ok: inStock, price: unitPrice };
        }
        // Assigned via category without explicit stock override: use master stock
        const masterOk = prod.inStock !== false;
        return { ok: masterOk, price: toSafeNumber(prod.sellingPrice, 0) };
      };

      const verifiedItems: Order['items'] = [];
      const stopsMap = new Map<
        string,
        {
          shop: Shop;
          distKm: number;
          items: Array<{ productId: string; name: string; qty: number; unitPrice: number }>;
          subtotal: number;
        }
      >();
      const shopStockMutations = new Map<string, Record<string, any>>();
      const productStockMutations = new Map<string, { nextQty: number; inStock: boolean }>();

      // Validate every requested item against live Firestore state
      for (const reqItem of orderData.items) {
        const qty = toSafePositiveInt(reqItem.qty, 1);
        const liveProd = liveProducts.get(reqItem.productId);
        if (!liveProd) {
          throw new Error(`"${reqItem.name}" is no longer available in catalog.`);
        }
        if (liveProd.isHidden) {
          throw new Error(`"${liveProd.name}" is currently unavailable.`);
        }

        if (openShops.length > 0) {
          // Prioritize a single closest shop that can fulfill ALL cart items
          const singleShopMatch = openShops.find(({ shop }) =>
            orderData.items.every((ci) => {
              const cp = liveProducts.get(ci.productId);
              if (!cp) return false;
              return shopCarriesItem(shop, cp, toSafePositiveInt(ci.qty, 1)).ok;
            })
          );

          const chosen = singleShopMatch
            ? {
                entry: singleShopMatch,
                check: shopCarriesItem(singleShopMatch.shop, liveProd, qty),
              }
            : (() => {
                for (const candidate of openShops) {
                  const res = shopCarriesItem(candidate.shop, liveProd, qty);
                  if (res.ok) return { entry: candidate, check: res };
                }
                return null;
              })();

          if (!chosen) {
            throw new Error(`"${liveProd.name}" is out of stock across nearby open shops.`);
          }

          const { shop, distKm } = chosen.entry;
          const unitPrice = chosen.check.price;

          // Prepare shop stock decrement
          const currentShopStock =
            shopStockMutations.get(shop.id) || { ...(shop.shopStock || {}) };
          const prevEntry = currentShopStock[liveProd.id] || {
            inStock: true,
            stockCount: 20,
            priceOverride: null,
          };
          const nextCount = Math.max(0, toSafePositiveInt(prevEntry.stockCount, 20) - qty);
          currentShopStock[liveProd.id] = {
            ...prevEntry,
            stockCount: nextCount,
            inStock: nextCount > 0,
            updatedAt: now,
          };
          shopStockMutations.set(shop.id, currentShopStock);

          verifiedItems.push({
            productId: liveProd.id,
            name: liveProd.name,
            unit: liveProd.unit || reqItem.unit,
            price: unitPrice,
            costPrice: toSafeNumber((liveProd as any).costPrice, unitPrice * 0.8),
            qty,
            imageUrl: liveProd.images?.[0] || reqItem.imageUrl || '',
            categoryId: liveProd.categoryId,
            categoryName: (liveProd as any).categoryName || '',
            shopId: shop.id,
            shopName: shop.name,
          });

          const existingStop = stopsMap.get(shop.id);
          if (existingStop) {
            existingStop.items.push({
              productId: liveProd.id,
              name: liveProd.name,
              qty,
              unitPrice,
            });
            existingStop.subtotal += unitPrice * qty;
          } else {
            stopsMap.set(shop.id, {
              shop,
              distKm,
              items: [
                {
                  productId: liveProd.id,
                  name: liveProd.name,
                  qty,
                  unitPrice,
                },
              ],
              subtotal: unitPrice * qty,
            });
          }
        } else {
          // No partner shops configured yet: validate against live master product stock
          if (liveProd.inStock === false) {
            throw new Error(`"${liveProd.name}" is currently out of stock.`);
          }
          const rawStockQty = (liveProd as any).stockQuantity;
          if ((liveProd as any).trackStock && typeof rawStockQty === 'number') {
            if (rawStockQty < qty) {
              throw new Error(`Only ${rawStockQty} left for "${liveProd.name}".`);
            }
            const nextQty = Math.max(0, rawStockQty - qty);
            productStockMutations.set(liveProd.id, {
              nextQty,
              inStock: nextQty > 0,
            });
          }
          const unitPrice = toSafeNumber(liveProd.sellingPrice, reqItem.price);
          verifiedItems.push({
            productId: liveProd.id,
            name: liveProd.name,
            unit: liveProd.unit || reqItem.unit,
            price: unitPrice,
            costPrice: toSafeNumber((liveProd as any).costPrice, unitPrice * 0.8),
            qty,
            imageUrl: liveProd.images?.[0] || reqItem.imageUrl || '',
            categoryId: liveProd.categoryId,
            categoryName: (liveProd as any).categoryName || '',
          });
        }
      }

      // Build ordered pickupStops
      const sortedStops = Array.from(stopsMap.values()).sort((a, b) => a.distKm - b.distKm);
      let platformFeeTotal = 0;
      const pickupStops: PickupStop[] = sortedStops.map((s, index) => {
        const feePercent = toSafeNumber(s.shop.platformFeePercent, 10);
        const feeFlat = toSafeNumber(s.shop.platformFeeFlat, 0);
        const platformFee = Math.round((s.subtotal * feePercent) / 100 + feeFlat);
        const shopPayout = Math.max(0, s.subtotal - platformFee);
        platformFeeTotal += platformFee;
        return {
          stopOrder: index + 1,
          shopId: s.shop.id,
          shopName: s.shop.name,
          address: s.shop.address,
          lat: toSafeNumber(s.shop.latitude, DARK_STORE_COORDS.lat),
          lng: toSafeNumber(s.shop.longitude, DARK_STORE_COORDS.lng),
          phone: s.shop.phone,
          items: s.items,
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
      const authoritativeGrandTotal = authoritativeItemTotal + deliveryFee;

      // Single-Rider Dispatch or Queueing
      const chosenRider = availableRiders[0] || null;
      const initialStatus: OrderStatus = chosenRider ? 'pending' : 'queued_for_rider';

      const fullOrder: Order = {
        ...orderData,
        id: orderId,
        items: verifiedItems,
        bill: {
          itemTotal: authoritativeItemTotal,
          deliveryFee,
          grandTotal: authoritativeGrandTotal,
        },
        status: initialStatus,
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
        pickupStops,
        platformFeeTotal,
        createdAt: now,
        updatedAt: now,
      };

      // Commit writes atomically
      for (const [shopId, nextShopStock] of shopStockMutations.entries()) {
        tx.update(doc(db!, 'shops', shopId), {
          shopStock: nextShopStock,
          updatedAt: now,
        });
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
      tx.set(doc(db!, 'orders', orderId), fullOrder);
    });

    console.log('[Gozii DataService] Transactional order placed:', orderId);
    return orderId;
  }

  const fullOrder: Order = {
    ...orderData,
    id: orderId,
    status: 'pending',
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

/**
 * Subscribe to user orders list
 */
export function subscribeUserOrders(userId: string, callback: (orders: Order[]) => void): () => void {
  if (isFirebaseConnected && db) {
    try {
      const q = query(collection(db, 'orders'), where('userId', '==', userId), orderBy('createdAt', 'desc'));
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Order));
        callback(list);
      }, (err) => {
        console.warn('[Gozii DataService] Firestore user orders error:', err);
        callback(inMemoryOrders.filter(o => o.userId === userId));
      });
      return unsubscribe;
    } catch (e) {
      console.warn('[Gozii DataService] User orders exception:', e);
    }
  }

  callback(inMemoryOrders.filter(o => o.userId === userId));
  listeners.userOrders.add(callback);
  return () => {
    listeners.userOrders.delete(callback);
  };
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
