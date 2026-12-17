export type Category = 'men' | 'women';

export interface ServiceCategory {
  id: string;
  name: string;
  icon: any; // URL string or require() number
  isMore?: boolean;
}

// Static category taxonomy (app navigation icons — not user/salon mock data)
export const MEN_SERVICES: ServiceCategory[] = [
  { id: 'm1', name: 'Hair Cut', icon: require('../../../assets/images/services/men_haircut.png') },
  { id: 'm2', name: 'Waxing', icon: require('../../../assets/images/services/men_waxing.png') },
  { id: 'm3', name: 'Pedicure', icon: require('../../../assets/images/services/men_pedicure.png') },
  { id: 'm4', name: 'Manicure', icon: require('../../../assets/images/services/men_manicure.png') },
  { id: 'm5', name: 'Massage', icon: require('../../../assets/images/services/men_massage.png') },
  { id: 'm6', name: 'Facials', icon: require('../../../assets/images/services/men_facials.png') },
  { id: 'm7', name: 'Hair Colour', icon: require('../../../assets/images/services/men_hair_colour.png') },
  { id: 'm8', name: 'More', icon: '', isMore: true },
];

export const WOMEN_SERVICES: ServiceCategory[] = [
  { id: 'w1', name: 'Hair Dresser', icon: 'https://images.unsplash.com/photo-1560066984-138dadb4c035?w=200&h=200&fit=crop' },
  { id: 'w2', name: 'Nail Art', icon: 'https://images.unsplash.com/photo-1604654894610-df63bc536371?w=200&h=200&fit=crop' },
  { id: 'w3', name: 'Pedicure', icon: 'https://images.unsplash.com/photo-1519415510236-718bdfcd89c8?w=200&h=200&fit=crop' },
  { id: 'w4', name: 'Spas', icon: 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?w=200&h=200&fit=crop' },
  { id: 'w5', name: 'Massage', icon: 'https://images.unsplash.com/photo-1519823551278-64ac92734fb1?w=200&h=200&fit=crop' },
  { id: 'w6', name: 'Facials', icon: 'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?w=200&h=200&fit=crop' },
  { id: 'w7', name: 'Piercing', icon: 'https://images.unsplash.com/photo-1535295972055-1c762f4483e5?w=200&h=200&fit=crop' },
  { id: 'w8', name: 'More', icon: '', isMore: true },
];

export const WEEKEND_DEAL = {
  label: 'Weekend Deal',
  discountText: '30% OFF',
  image: require('../../../assets/images/banner/promo_salon.png'),
};

// Production: zero hardcoded mock feeds — all listings hydrate from live backend API
export const TRENDING_DATA: any[] = [];
export const POPULAR_DATA: any[] = [];
export const MORE_TO_SEE_DATA: any[] = [];
export const BODY_WORK_DATA: any[] = [];
export const WEEKEND_SPECIALS_DATA: any[] = [];
export const HAIR_REMOVAL_DATA: any[] = [];
export const BODY_TREATMENT_DATA: any[] = [];
export const TOP_RATED_DATA: any[] = [];
export const SPECIAL_LADIES_DATA: any[] = [];
export const PROFESSIONALS_DATA: any[] = [];
export const BEAUTY_PLUS_DATA: any[] = [];
export const NON_SURGICAL_DATA: any[] = [];
export const PREMIUM_LADIES_LOOKS_DATA: any[] = [];
export const MALE_AESTHETIC_DATA: any[] = [];

export const SEE_ALL_SECTIONS: Record<string, { title: string; data: any[] }> = {};
