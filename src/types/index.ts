export interface AppConfig {
  isStoreOpen?: boolean;
  deliveryFee: number;
  freeDeliveryAbove: number;
  estimatedMinutes: number;
  catalogVersion?: number;
  storeCoordinates: {
    lat: number;
    lng: number;
  };
  routingConfig?: {
    maxShopClusterDistanceKm?: number;
    maxCustomerDistanceKm?: number;
    maxDeliveryTimeMinutes?: number;
    maxShopsPerOrder?: number;
    maxRiderDetourKm?: number;
    shopAcceptanceTimeoutSeconds?: number;
  };
}

export interface UserAddress {
  id: string;
  label: 'Home' | 'Work' | 'Other';
  fullAddress: string;
  landmark: string;
  lat: number;
  lng: number;
}

export interface UserProfile {
  uid: string;
  name: string;
  phone: string;
  addresses: UserAddress[];
  defaultAddressId: string | null;
  createdAt: string;
}

export type DepartmentName =
  | 'Grocery & Kitchen'
  | 'Snacks & Drinks'
  | 'Liquors & Smokes'
  | 'Beauty & Personal Care'
  | 'Household Essentials & Stationery'
  | 'Late Night Combos'
  | 'Frozen Items'
  | 'Trending Products';

export interface StoreSection {
  id: string;
  name: string;
  slug?: string;
  displayOrder: number;
  isActive: boolean;
  isCuratedShelf?: boolean;
  shelfType?: string;
}

export interface Category {
  id: string;
  name: string;
  imageUrl?: string;
  department?: DepartmentName;
  sectionId?: string;
  sectionName?: string;
  displayOrder?: number;
  priorityOrder?: number;
  isActive?: boolean;
  subCategories?: string[];
}

export interface Product {
  id: string;
  name: string;
  description: string;
  categoryId: string;
  subCategory?: string;
  department: DepartmentName;
  unit: string;
  mrp: number;
  sellingPrice: number;
  discountPercent: number;
  images: string[];
  inStock: boolean;
  isHidden: boolean;
  isTrending: boolean;
  isCombo?: boolean;
  isFrozen?: boolean;
  storeId: string;
  createdAt: string;
  updatedAt: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export type OrderStatus =
  | 'pending_admin_approval'
  | 'pending_shop_acceptance'
  | 'pending'
  | 'placed'
  | 'finding_shops'
  | 'pending_acceptance'
  | 'shop_accepted'
  | 'preparing'
  | 'packing'
  | 'packed'
  | 'queued_for_rider'
  | 'waiting_for_rider'
  | 'needs_admin_intervention'
  | 'ready_to_deliver'
  | 'rider_assigned'
  | 'handover'
  | 'picked_up'
  | 'on_the_way'
  | 'out_for_delivery'
  | 'reached'
  | 'delivered'
  | 'rejected'
  | 'cancelled'
  | 'failed';

export type FulfillmentStage =
  | 'PENDING_ADMIN_APPROVAL'
  | 'ORDER_PLACED'
  | 'FINDING_SHOPS'
  | 'WAITING_FOR_SHOP_ACCEPTANCE'
  | 'SHOP_ACCEPTED'
  | 'PREPARING'
  | 'PACKED'
  | 'WAITING_FOR_RIDER'
  | 'RIDER_ASSIGNED'
  | 'RIDER_PICKING_UP'
  | 'PICKED_UP'
  | 'ON_THE_WAY'
  | 'DELIVERY_IN_PROGRESS'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'FAILED';

export interface OrderTimelineEvent {
  status: string;
  stage?: FulfillmentStage;
  title: string;
  description?: string;
  actor?: string;
  at: string;
}

export interface ShopStockEntry {
  inStock: boolean;
  stockCount: number;
  reservedCount?: number;
  priceOverride?: number | null;
  updatedAt?: string;
}

export interface Shop {
  id: string;
  shopNumber?: string;
  name: string;
  ownerName: string;
  phone: string;
  openTime: string;
  closeTime: string;
  operatingHoursEnabled?: boolean;
  isOpen: boolean;
  isAcceptingOrders?: boolean;
  isTemporarilyClosed?: boolean;
  temporaryClosedUntil?: string | null;
  isActive: boolean;
  prepTimeMinutes?: number;
  latitude: number;
  longitude: number;
  address: string;
  landmark?: string;
  assignedCategories: string[];
  assignedProductIds: string[];
  shopStock: Record<string, ShopStockEntry>;
  platformFeePercent: number;
  platformFeeFlat?: number;
}

export interface PickupStop {
  stopOrder: number;
  shopId: string;
  shopName: string;
  address: string;
  lat: number;
  lng: number;
  phone?: string;
  items: Array<{
    productId: string;
    name: string;
    qty: number;
    unitPrice: number;
  }>;
  subtotal: number;
  platformFee: number;
  shopPayout: number;
  pickedUp?: boolean;
}

export interface OrderItem {
  productId: string;
  name: string;
  unit: string;
  price: number;
  costPrice?: number;
  qty: number;
  imageUrl: string;
  categoryId?: string;
  categoryName?: string;
  shopId?: string;
  shopName?: string;
}

export interface OrderBill {
  itemTotal: number;
  deliveryFee: number;
  grandTotal: number;
}

export interface RiderDetails {
  id?: string;
  name: string;
  phone: string;
  vehicleNumber?: string;
  photoUrl?: string;
  lat?: number;
  lng?: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerPhone: string;
  address?: UserAddress;
  deliveryAddress?: {
    fullAddress: string;
    landmark?: string;
    lat: number;
    lng: number;
  };
  items: OrderItem[];
  bill: OrderBill;
  status: OrderStatus;
  fulfillmentStage?: FulfillmentStage;
  rider?: RiderDetails;
  riderId?: string | null;
  riderName?: string | null;
  riderPhone?: string | null;
  riderDetails?: RiderDetails | null;
  paymentMethod?: string;
  paymentStatus?: 'pending' | 'collected' | 'refunded' | 'failed';
  storeId?: string;
  shopIds?: string[];
  subOrderIds?: string[];
  pickupStops?: PickupStop[];
  platformFeeTotal?: number;
  deliveryEtaMinutes?: number;
  idempotencyKey?: string;
  adminApprovalStatus?: 'PENDING' | 'APPROVED' | 'REJECTED';
  adminApprovedBy?: string;
  adminApprovedAt?: string;
  adminRejectedBy?: string;
  adminRejectedAt?: string;
  adminRejectionReason?: string;
  failureReason?: string;
  cancelReason?: string;
  timeline?: OrderTimelineEvent[];
  createdAt: string;
  updatedAt: string;
}
