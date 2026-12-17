/**
 * Unified Specialist Portfolio Catalog (Customer Side)
 * Production: zero hardcoded mock portfolio items — all portfolio media loads from live backend API.
 */

export interface PortfolioItem {
  id: string;
  image: any;
  height: number;
  title: string;
  price: string;
  duration: string;
  rating: string;
  column: 'left' | 'right';
  order: number;
}

export const BISOLA_PORTFOLIO_ITEMS: PortfolioItem[] = [];

export function getSpecialistPortfolio(_nameOrId?: string): PortfolioItem[] {
  return [];
}
