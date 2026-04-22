export interface ProductJson {
  id: string;
  sellerId: string;
  name: { ar: string; en?: string };
  description: { ar: string; en?: string };
  frame: {
    brand: string;
    shape: string;
    material: string;
    color: string;
    gender: string;
  };
  priceMinor: number;
  currency: string;
  stock: number;
  status: 'pending_moderation' | 'active' | 'hidden' | 'archived';
  createdAt: string;
  updatedAt: string;
}

export interface Paginated<T> {
  items: T[];
  total: number;
}

export interface CartItem {
  productId: string;
  quantity: number;
  unitPriceMinor: number;
  sellerId: string;
}

export interface CartJson {
  id?: string;
  owner?: { kind: 'user' | 'guest'; userId?: string; guestId?: string };
  items: CartItem[];
  updatedAt?: string;
  totalMinor?: number;
}

export interface RecommendationItem {
  productId: string;
  score: number;
}

export interface Recommendations {
  items: RecommendationItem[];
}

export interface SubscriptionTier {
  id: string;
  name: string;
  priceMinor: number;
  limits: { maxActiveProducts: number | null; storefrontBranding: boolean };
  active: boolean;
}

export interface CheckoutResponse {
  orderId: string;
  paymentIntentId: string;
  totalMinor: number;
  shippingFeeMinor: number;
  paymentMethod: 'cod' | 'online';
  intentHandle: null | {
    providerIntentId: string;
    clientAction?: { type: 'redirect'; url: string } | { type: 'confirm'; clientSecret: string };
  };
}
