export interface AddOnProductItem {
  id: string;
  name: string;
  category: string;
  price: number;
  rating: number;
  image: any;
  brand?: string;
  description?: string;
}

export interface AddOnSpecialistItem {
  id: string;
  name: string;
  role: string;
  rating: string;
  reviews: number;
  image: string;
}

export interface AddOnCatalogItem {
  id: string;
  name: string;
  category?: string;
  price: number;
  originalPrice: number;
  duration: string;
  rating: number;
  reviewsCount: string;
  discountBadge?: string;
  image: any;
  hasSubCategory?: boolean;
  subCategoryRoute?: string;
  products?: AddOnProductItem[];
  salonId?: string;
  serviceIds?: string[];
  specialist?: AddOnSpecialistItem;
}

// Production: zero hardcoded mock add-ons — all add-ons load from live backend API
export const ADD_ON_CATALOG: Record<string, AddOnCatalogItem> = {};

export function getAddOnsForService(_serviceId?: string, _salonId?: string): AddOnCatalogItem[] {
  return [];
}
