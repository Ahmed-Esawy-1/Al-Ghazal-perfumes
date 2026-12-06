export interface Category {
  id: string;
  name: string;
  sortOrder: number;
}

export type UserRole = 'owner' | 'admin' | 'user' | 'guest';

export interface PerfumeVariant {
  label: string;
  price: number;
  originalPrice?: number | null;
  inStock?: boolean;
}

export interface Perfume {
  id: string;
  name: string;
  category: string;
  size: string;
  concentration: string;
  price: number;
  originalPrice?: number | null;
  hasDiscount?: boolean;
  variants?: PerfumeVariant[];
  description: string;
  notes: string;
  imageUrl: string;
  isFeatured: boolean;
  isOffer: boolean;
  inStock: boolean;
  sortOrder: number;
}

export interface Offer {
  id: string;
  title: string;
  subtitle: string;
  discountLabel: string;
  description: string;
  whatsappMessage: string;
  imageUrl: string;
  isActive: boolean;
}

export interface StoreSettings {
  brandName: string;
  logoUrl?: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImageUrl: string;
  heroPerfumeIds?: string[];
  whatsappNumber: string;
  phoneDisplay: string;
  email: string;
  address: string;
  workingHours: string;
  instagramUrl?: string;
  facebookUrl?: string;
  seoTitle: string;
  seoDescription: string;
  seoKeywords?: string;
  googleVerificationCode?: string;
}

export interface UserAccount {
  uid: string;
  email: string;
  displayName: string;
  role: 'user' | 'admin';
}

export interface ShippingRate {
  id: string;
  governorate: string;
  price: number;
  estimatedDays: string;
  isActive: boolean;
  sortOrder: number;
}

export interface CustomerReview {
  id: string;
  authorName: string;
  city: string;
  perfumeName?: string;
  rating: number;
  comment: string;
  isApproved: boolean;
  userId: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  sortOrder: number;
  isActive: boolean;
}

export interface CartItem {
  key: string;
  itemType: 'perfume' | 'offer';
  itemId: string;
  name: string;
  variantLabel: string;
  concentration?: string;
  unitPrice: number;
  imageUrl: string;
  quantity: number;
}
