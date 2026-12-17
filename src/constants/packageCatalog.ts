export interface PackageItem {
  id: string;
  name: string;
  tag?: string;
  description?: string;
  price: number;
  category?: string;
  image?: any;
  images: any[];
  features: string[];
  moreServicesCount?: number;
}

// Production: zero hardcoded mock packages — all packages load from live backend API
export const PACKAGE_CATALOG: PackageItem[] = [];

export function getPackagesForService(_serviceName?: string, _category?: string): PackageItem[] {
  return [];
}

export function getPackageById(_id?: string | null): PackageItem | undefined {
  return undefined;
}
