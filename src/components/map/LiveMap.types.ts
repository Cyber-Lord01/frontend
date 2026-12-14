import type { ImageSourcePropType, StyleProp, ViewStyle } from 'react-native';

export interface LiveMapPin {
  id: string;
  lat: number;
  lng: number;
  /** Text shown inside the bubble (e.g. "₦9,000" or the salon name) */
  label: string;
  /** 'price' = white price bubble (Explore), 'salon' = dark destination pin (Location) */
  variant?: 'price' | 'salon';
}

export interface LiveMapRouteInfo {
  durationMin: number;
  distanceKm: number;
}

export interface LiveMapProps {
  pins: LiveMapPin[];
  /** Live user GPS position (blue "You" dot). null = permission denied / unavailable */
  user?: { lat: number; lng: number } | null;
  /** Highlighted pin id (rendered black) */
  selectedId?: string | null;
  /** When set, draws a real driving route from `user` to the pin with this id (OSRM) */
  routeToPinId?: string | null;
  /** Pixels of the map covered by floating UI at the top (header / chips) */
  topInset?: number;
  /** Pixels of the map covered by the bottom sheet */
  bottomInset?: number;
  onPinPress?: (id: string) => void;
  onMapPress?: () => void;
  onRouteInfo?: (info: LiveMapRouteInfo | null) => void;
  /** Static image used on native builds (until react-native-webview ships) or if map tiles fail */
  fallbackImage: ImageSourcePropType;
  style?: StyleProp<ViewStyle>;
}

export interface LiveMapHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  /** Flies to the user's GPS location (optionally updating it immediately), or fits all pins when GPS is unavailable */
  recenter: (user?: { lat: number; lng: number } | null) => void;
}
