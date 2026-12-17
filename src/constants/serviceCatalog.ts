export interface ServiceCatalogItem {
  id: string;
  name: string;
  category: string;
  price: string;
  numericPrice: number;
  originalPrice?: string;
  duration: string;
  rating: string;
  discountBadge?: string;
  discountTimer?: string;
  image?: any;
}

// Production: zero hardcoded mock services — all services load from live backend API
export const ALL_SERVICES: ServiceCatalogItem[] = [];

export const SERVICE_BY_ID: Record<string, ServiceCatalogItem> = {};

export const getServiceByIdOrName = (
  _id?: string | null,
  _name?: string | null
): ServiceCatalogItem | undefined => {
  return undefined;
};
