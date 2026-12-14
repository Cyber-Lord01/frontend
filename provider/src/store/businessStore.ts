import { useState, useEffect } from 'react';
import { trendApi, getAuthToken } from '../api/trendApi';

export interface BusinessProfile {
  id?: string;
  name: string;
  address: string;
  isOpen: boolean;
  servicesCount: number;
  photosCount: number;
  reviewsCount: number;
  performanceStake: string;
  notificationBadgeCount: number;
  photos?: string[];
  operatingDays?: string;
  operatingHours?: string;
  gender?: string;
  country?: string;
  countryCode?: string;
  state?: string;
  nameChangedAt?: string | null;
}

const DEFAULT_BUSINESS_PROFILE: BusinessProfile = {
  name: '',
  address: '',
  isOpen: true,
  servicesCount: 0,
  photosCount: 0,
  reviewsCount: 0,
  performanceStake: '0%',
  notificationBadgeCount: 0,
  photos: [],
  operatingDays: '',
  operatingHours: '',
  gender: 'Unisex',
  country: 'Nigeria',
  countryCode: '+234',
  state: '',
  nameChangedAt: null,
};

let businessState: BusinessProfile = { ...DEFAULT_BUSINESS_PROFILE };
const businessListeners = new Set<() => void>();

function notifyBusiness() {
  businessListeners.forEach((listener) => listener());
}

export const businessStore = {
  getProfile: (): BusinessProfile => {
    return businessState;
  },

  setIsOpen: (isOpen: boolean, persist = false) => {
    businessState = { ...businessState, isOpen };
    notifyBusiness();
    if (persist) {
      getAuthToken('business')
        .then((token) =>
          token ? trendApi.business.updateMe({ is_open: isOpen ? 1 : 0 }) : null
        )
        .catch(() => {});
    }
  },

  toggleIsOpen: () => {
    const nextIsOpen = !businessState.isOpen;
    businessState = { ...businessState, isOpen: nextIsOpen };
    notifyBusiness();
    getAuthToken('business')
      .then((token) =>
        token ? trendApi.business.updateMe({ is_open: nextIsOpen ? 1 : 0 }) : null
      )
      .catch(() => {});
  },

  updateProfile: (partial: Partial<BusinessProfile>) => {
    businessState = { ...businessState, ...partial };
    notifyBusiness();
  },

  resetProfile: () => {
    businessState = { ...DEFAULT_BUSINESS_PROFILE };
    notifyBusiness();
  },
};

export function useBusinessStore() {
  const [business, setBusiness] = useState<BusinessProfile>(businessState);

  useEffect(() => {
    const handleUpdate = () => {
      setBusiness({ ...businessState });
    };
    businessListeners.add(handleUpdate);
    if (!businessState.id) {
      getAuthToken('business')
        .then((token) => (token ? trendApi.business.getMe() : null))
        .then((res) => {
          if (res && res.ok && res.data?.id) {
            businessStore.updateProfile({
              id: String(res.data.id),
              name: businessState.name || res.data.name || '',
              address: businessState.address || res.data.address || '',
            });
          }
        })
        .catch(() => {});
    }
    return () => {
      businessListeners.delete(handleUpdate);
    };
  }, []);

  return {
    business,
    setIsOpen: businessStore.setIsOpen,
    toggleIsOpen: businessStore.toggleIsOpen,
    updateProfile: businessStore.updateProfile,
    resetProfile: businessStore.resetProfile,
  };
}

export default businessStore;
