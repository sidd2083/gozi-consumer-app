export interface AppConfig {
  deliveryFee: number;
  freeDeliveryAbove: number;
  estimatedMinutes: number;
  catalogVersion?: number;
  storeCoordinates: {
    lat: number;
    lng: number;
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
  | 'pending'
  | 'queued_for_rider'
  | 'ready_to_deliver'
  | 'handover'
  | 'on_the_way'
  | 'reached'
  | 'delivered'
  | 'cancelled'
  | 'placed'
  | 'packing';

export interface ShopStockEntry {
  inStock: boolean;
  stockCount: number;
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
  isOpen: boolean;
  isActive: boolean;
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
  rider?: RiderDetails;
  riderId?: string | null;
  riderName?: string | null;
  riderPhone?: string | null;
  riderDetails?: RiderDetails | null;
  paymentMethod?: string;
  storeId?: string;
  shopIds?: string[];
  pickupStops?: PickupStop[];
  platformFeeTotal?: number;
  deliveryEtaMinutes?: number;
  cancelReason?: string;
  createdAt: string;
  updatedAt: string;
}
