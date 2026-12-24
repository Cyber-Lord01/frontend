import { Platform } from 'react-native';

export interface PageMeta {
  title: string;
  description: string;
}

const DEFAULT_META: PageMeta = {
  title: 'TREND — Book Salons & Beauty Professionals',
  description:
    'Discover top salons, barbers, and beauty specialists near you. Book appointments online in seconds on TREND.',
};

const EXACT_ROUTE_META: Record<string, PageMeta> = {
  '/': DEFAULT_META,
  '/onboarding': {
    title: 'Welcome to TREND — Beauty & Grooming Bookings',
    description:
      'Find trusted salons, barbers, hair stylists, nail techs, and beauty pros near you on TREND.',
  },
  '/role-selection': {
    title: 'Join TREND — Client or Business Owner',
    description:
      'Book your next salon appointment as a client or grow your beauty business on TREND.',
  },
  '/home': {
    title: 'Discover Salons & Beauty Pros — TREND',
    description:
      'Browse top-rated salons, barbershops, hair stylists, nail studios, and spas near you on TREND.',
  },
  '/home/explore': {
    title: 'Explore Salons Near You on Map — TREND',
    description:
      'Use the interactive TREND map to find open salons, barbers, and beauty professionals around your neighborhood.',
  },
  '/home/category': {
    title: 'Beauty & Grooming Categories — TREND',
    description:
      'Explore haircuts, braids, wigs, nails, makeup, facials, and spa treatments from verified pros on TREND.',
  },
  '/home/bookings': {
    title: 'My Bookings — TREND',
    description:
      'Track upcoming, ongoing, and completed salon appointments in real time on TREND.',
  },
  '/home/messages': {
    title: 'Messages — TREND',
    description:
      'Chat directly with salons, stylists, and TREND Support about your appointments.',
  },
  '/search': {
    title: 'Search Salons & Services — TREND',
    description:
      'Search salons, barbers, and beauty services by name, style, or city on TREND.',
  },
  '/sign-in': {
    title: 'Sign In — TREND',
    description:
      'Sign in to your TREND account to book appointments, manage favorites, and chat with salons.',
  },
  '/sign-up': {
    title: 'Create Account — TREND',
    description:
      'Join TREND for free to discover and book verified salons and beauty professionals near you.',
  },
  '/profile': {
    title: 'My Profile — TREND',
    description:
      'Manage your TREND profile, saved salons, notifications, and account preferences.',
  },
  '/wishlist': {
    title: 'Saved Salons — TREND',
    description:
      'Quickly revisit and rebook your favorite salons and beauty specialists on TREND.',
  },
  '/notifications': {
    title: 'Notifications — TREND',
    description:
      'Stay updated on booking confirmations, reminders, and salon messages on TREND.',
  },
  '/terms-policy': {
    title: 'Terms & Privacy Policy — TREND',
    description:
      'Read TREND terms of service, booking guidelines, and privacy policy.',
  },
  '/contact-support': {
    title: 'Contact Support — TREND',
    description:
      'Get help with bookings, salon accounts, or technical questions from TREND Support.',
  },
  '/partner': {
    title: 'TREND Business — Grow Your Salon & Manage Bookings',
    description:
      'List your salon on TREND, accept instant online bookings, manage staff, and track earnings effortlessly.',
  },
  '/partner/login': {
    title: 'Business Sign In — TREND Business',
    description:
      'Sign in to your TREND Business dashboard to manage bookings, staff, and services.',
  },
  '/partner/sign-up': {
    title: 'Create Business Account — TREND Business',
    description:
      'Register your salon or barbershop on TREND to reach more clients and automate appointments.',
  },
  '/partner/dashboard': {
    title: 'Business Dashboard — TREND Business',
    description:
      'Monitor salon appointments, staff schedules, revenue, and live open status on TREND Business.',
  },
  '/partner/services': {
    title: 'Manage Services — TREND Business',
    description:
      'Add, price, and organize your salon services and packages on TREND Business.',
  },
  '/partner/appointments': {
    title: 'Salon Appointments — TREND Business',
    description:
      'Review, accept, and manage client bookings in real time on TREND Business.',
  },
  '/partner/staff-management': {
    title: 'Staff Management — TREND Business',
    description:
      'Add specialists, assign services, and manage your salon team on TREND Business.',
  },
  '/partner/statistics': {
    title: 'Business Analytics — TREND Business',
    description:
      'Track salon revenue, booking trends, and top-performing services on TREND Business.',
  },
};

function resolveMetaForPath(pathname: string): PageMeta {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  if (EXACT_ROUTE_META[normalized]) {
    return EXACT_ROUTE_META[normalized];
  }
  if (normalized.startsWith('/salon/') || normalized.startsWith('/salon-listing/')) {
    return {
      title: 'Salon Profile & Services — TREND',
      description:
        'View salon photos, verified reviews, service prices, and book your appointment online on TREND.',
    };
  }
  if (normalized.startsWith('/professional/')) {
    return {
      title: 'Specialist Profile — TREND',
      description:
        'View specialist portfolio, ratings, and book directly with your preferred stylist on TREND.',
    };
  }
  if (normalized.startsWith('/category/')) {
    return {
      title: 'Browse Beauty Services — TREND',
      description:
        'Compare top salons and beauty specialists offering this service near you on TREND.',
    };
  }
  if (normalized.startsWith('/partner/staff-')) {
    return {
      title: 'Staff Portal — TREND Business',
      description:
        'Manage your daily client appointments, schedules, and reviews on the TREND Staff Portal.',
    };
  }
  if (normalized.startsWith('/partner/')) {
    return {
      title: 'TREND Business — Salon Management Platform',
      description:
        'Manage your salon bookings, services, staff, and payouts with TREND Business.',
    };
  }
  return DEFAULT_META;
}

function upsertMetaTag(attr: 'name' | 'property', key: string, content: string) {
  if (typeof document === 'undefined') return;
  let el = document.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export function setPageMeta(meta: Partial<PageMeta>, canonicalPath?: string) {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;

  const title = meta.title || DEFAULT_META.title;
  const description = meta.description || DEFAULT_META.description;

  document.title = title;
  upsertMetaTag('name', 'description', description);
  upsertMetaTag('property', 'og:title', title);
  upsertMetaTag('property', 'og:description', description);
  upsertMetaTag('name', 'twitter:title', title);
  upsertMetaTag('name', 'twitter:description', description);

  if (canonicalPath && typeof window !== 'undefined') {
    const cleanPath = canonicalPath.startsWith('/') ? canonicalPath : `/${canonicalPath}`;
    const canonicalUrl = `https://trend.org.ng${cleanPath === '/' ? '/' : cleanPath}`;
    upsertMetaTag('property', 'og:url', canonicalUrl);
    let link = document.querySelector('link[rel="canonical"]');
    if (!link) {
      link = document.createElement('link');
      link.setAttribute('rel', 'canonical');
      document.head.appendChild(link);
    }
    link.setAttribute('href', canonicalUrl);
  }
}

export function updateWebMetaForPath(pathname: string) {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  const meta = resolveMetaForPath(pathname);
  setPageMeta(meta, pathname);
}
