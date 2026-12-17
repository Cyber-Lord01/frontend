export interface SalonItem {
  id: string;
  ownerId?: string;
  name: string;
  rating: number;
  reviews: number;
  distance: string;
  numericDistance: number;
  isOpen: boolean;
  location: string;
  time: string;
  priceFrom: string;
  priceTo: string;
  numericMinPrice: number;
  numericMaxPrice: number;
  promoText: string;
  isVerified: boolean;
  images: string[];
  categories?: string[];
  amenities?: string[];
  gender?: 'unisex' | 'female' | 'male';
  openingTime?: string;
  closingTime?: string;
  workDays?: string;
  workTime?: string;
  lat?: number | null;
  lng?: number | null;
}

// Production: zero hardcoded mock salons — all salons load from live backend API
export const MOCK_SALONS: SalonItem[] = [];
