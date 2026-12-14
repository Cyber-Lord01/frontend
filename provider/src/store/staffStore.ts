import { useState, useEffect } from 'react';

export type StaffStatusCode = 'all' | 'attending' | 'on_break' | 'available' | 'closed';

export interface StaffClientInfo {
  name: string;
  badge: string;
  avatar: any;
  gender: string;
  badgeStatus: string;
  membership: string;
}

export interface StaffServiceInfo {
  title: string;
  rating: string;
  duration: string;
  price: string;
  image: any;
}

export interface StaffAppointmentInfo {
  date: string;
  time: string;
  type: string;
}

export interface StaffAddOnInfo {
  title: string;
  price: string;
  duration: string;
  rating: string;
  image: any;
}

export interface StaffPackageInfo {
  price: string;
  images: any[];
  items: string[];
}

export interface StaffSummaryInfo {
  appointmentCost: string;
  paymentType: string;
  total: string;
}

export interface StaffMember {
  id: string;
  name: string;
  role: string;
  status: string;
  statusCode: StaffStatusCode;
  hours?: string;
  avatar: any;
  gender?: string;
  badge?: string;
  experience?: string;
  client: StaffClientInfo;
  service: StaffServiceInfo;
  appointmentInfo: StaffAppointmentInfo;
  addOn: StaffAddOnInfo;
  note: {
    text: string;
    count: string;
  };
  package: StaffPackageInfo;
  summary: StaffSummaryInfo;
}

export const INITIAL_STAFF_DATA: StaffMember[] = [];

let globalStaffList: StaffMember[] = [...INITIAL_STAFF_DATA];
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((listener) => listener());
}

export function getStaffById(id: string | undefined): StaffMember | undefined {
  if (!id) return undefined;
  return globalStaffList.find((s) => s.id === id);
}

export function getAllStaff(): StaffMember[] {
  return [...globalStaffList];
}

export function addStaffMember(staff: StaffMember): void {
  globalStaffList = [staff, ...globalStaffList];
  notifyListeners();
}

export function updateStaffStatus(id: string, statusCode: StaffStatusCode, statusText: string): void {
  globalStaffList = globalStaffList.map((s) =>
    s.id === id ? { ...s, statusCode, status: statusText } : s
  );
  notifyListeners();
}

// ── Recent Searches State (Defaults to the 4 items from Figma recent search screen) ──
let globalRecentSearches: string[] = ['staff-3', 'staff-4', 'staff-5', 'staff-6'];
const searchListeners = new Set<() => void>();

function notifySearchListeners() {
  searchListeners.forEach((listener) => listener());
}

export function getRecentStaffSearches(): StaffMember[] {
  return globalRecentSearches
    .map((id) => globalStaffList.find((s) => s.id === id))
    .filter((s): s is StaffMember => s !== undefined);
}

export function addRecentStaffSearch(id: string): void {
  if (!id) return;
  globalRecentSearches = [id, ...globalRecentSearches.filter((item) => item !== id)].slice(0, 10);
  notifySearchListeners();
}

export function clearRecentStaffSearches(): void {
  globalRecentSearches = [];
  notifySearchListeners();
}

export function deleteRecentStaffSearches(ids: string[]): void {
  globalRecentSearches = globalRecentSearches.filter((item) => !ids.includes(item));
  notifySearchListeners();
}

export function useStaffStore() {
  const [staffList, setStaffList] = useState<StaffMember[]>(globalStaffList);

  useEffect(() => {
    const listener = () => setStaffList([...globalStaffList]);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  return {
    staffList,
    getStaffById,
    addStaffMember,
    updateStaffStatus,
  };
}

export function useRecentStaffSearches() {
  const [recentList, setRecentList] = useState<StaffMember[]>(getRecentStaffSearches());

  useEffect(() => {
    const listener = () => setRecentList(getRecentStaffSearches());
    searchListeners.add(listener);
    return () => {
      searchListeners.delete(listener);
    };
  }, []);

  return {
    recentList,
    addRecentStaffSearch,
    deleteRecentStaffSearches,
    clearRecentStaffSearches,
  };
}
