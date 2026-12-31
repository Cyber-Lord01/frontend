import { ADD_ON_CATALOG, AddOnCatalogItem } from '../constants/addOneCatalog';
import { PACKAGE_CATALOG, PackageItem } from '../constants/packageCatalog';

export interface SpecialistItem {
  id: string;
  name: string;
  role: string;
  rating: string;
  reviews: number;
  image: string;
}

export interface SelectedStyleItem {
  id: string;
  name: string;
  audience?: string;
  image: any;
  rating?: string;
  price?: number;
}

export interface BookingPaymentDetails {
  method: 'bank_transfer' | 'card' | 'cash';
  methodTitle: string;
  accountName?: string;
  accountNumber?: string;
  bankName?: string;
  cardBrand?: string;
  cardLast4?: string;
  transactionRef?: string;
  status?: string;
  receiver?: string;
}

export const MOCK_SPECIALISTS: SpecialistItem[] = [];

type Listener = () => void;

const BOOKING_DRAFT_STORAGE_KEY = '@trend_booking_draft_v1';

class BookingStore {
  private serviceId: string = '';
  private serviceName: string = '';
  private serviceImage: any = null;
  private selectedStyle: SelectedStyleItem = {
    id: '',
    name: '',
    audience: 'Unisex',
    image: null,
    rating: 'New',
  };
  private salonName: string = '';
  private salonAddress: string = '';
  private salonId: string = '';
  private duration: string = '';
  private rating: string = 'New';
  private basePrice: number = 0;
  private homeServiceFee: number = 0;
  private inPersonFee: number = 0;
  private availableAddOns: Record<string, AddOnCatalogItem> = {};
  private availablePackages: PackageItem[] = [];
  private selectedAddOnIds: Set<string> = new Set([]);
  private selectedPackageId: string | null = null;
  private selectedSpecialist: SpecialistItem | null = null;
  private selectedSpecialists: SpecialistItem[] = [];
  private addOnSpecialist: SpecialistItem | null = null;
  private specialistNote: string = '';
  private appointmentDate: string = '';
  private appointmentTime: string = '';
  private appointmentType: string = '';
  private allowedServiceType: string = 'In-Person';
  private couponApplied: boolean = false;
  private usePoints: boolean = false;
  private paymentType: string | null = null;
  private paymentDetails: BookingPaymentDetails | null = null;
  private listeners: Set<Listener> = new Set();

  constructor() {
    this.hydrateFromSession();
  }

  private hydrateFromSession() {
    if (typeof window === 'undefined') return;
    try {
      const raw =
        window.sessionStorage?.getItem(BOOKING_DRAFT_STORAGE_KEY) ||
        window.localStorage?.getItem(BOOKING_DRAFT_STORAGE_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (!d || typeof d !== 'object') return;
      if (d._expiresAt && Number(d._expiresAt) < Date.now()) {
        window.sessionStorage?.removeItem(BOOKING_DRAFT_STORAGE_KEY);
        window.localStorage?.removeItem(BOOKING_DRAFT_STORAGE_KEY);
        return;
      }
      if (typeof d.serviceId === 'string') this.serviceId = d.serviceId;
      if (typeof d.serviceName === 'string') this.serviceName = d.serviceName;
      if (d.serviceImage !== undefined) this.serviceImage = d.serviceImage;
      if (d.selectedStyle && typeof d.selectedStyle === 'object') this.selectedStyle = d.selectedStyle;
      if (typeof d.salonName === 'string') this.salonName = d.salonName;
      if (typeof d.salonAddress === 'string') this.salonAddress = d.salonAddress;
      if (typeof d.salonId === 'string') this.salonId = d.salonId;
      if (typeof d.duration === 'string') this.duration = d.duration;
      if (typeof d.rating === 'string') this.rating = d.rating;
      if (typeof d.basePrice === 'number') this.basePrice = d.basePrice;
      if (typeof d.homeServiceFee === 'number') this.homeServiceFee = d.homeServiceFee;
      if (typeof d.inPersonFee === 'number') this.inPersonFee = d.inPersonFee;
      if (d.availableAddOns && typeof d.availableAddOns === 'object') this.availableAddOns = d.availableAddOns;
      if (Array.isArray(d.availablePackages)) this.availablePackages = d.availablePackages;
      if (Array.isArray(d.selectedAddOnIds)) this.selectedAddOnIds = new Set(d.selectedAddOnIds);
      if (typeof d.selectedPackageId === 'string' || d.selectedPackageId === null) this.selectedPackageId = d.selectedPackageId;
      if (d.selectedSpecialist) this.selectedSpecialist = d.selectedSpecialist;
      if (Array.isArray(d.selectedSpecialists)) this.selectedSpecialists = d.selectedSpecialists;
      if (d.addOnSpecialist) this.addOnSpecialist = d.addOnSpecialist;
      if (typeof d.specialistNote === 'string') this.specialistNote = d.specialistNote;
      if (typeof d.appointmentDate === 'string') this.appointmentDate = d.appointmentDate;
      if (typeof d.appointmentTime === 'string') this.appointmentTime = d.appointmentTime;
      if (typeof d.appointmentType === 'string') this.appointmentType = d.appointmentType;
      if (typeof d.allowedServiceType === 'string') this.allowedServiceType = d.allowedServiceType;
      if (typeof d.couponApplied === 'boolean') this.couponApplied = d.couponApplied;
      if (typeof d.usePoints === 'boolean') this.usePoints = d.usePoints;
      if (typeof d.paymentType === 'string' || d.paymentType === null) this.paymentType = d.paymentType;
      if (d.paymentDetails) this.paymentDetails = d.paymentDetails;
    } catch {
      // Ignore corrupt storage
    }
  }

  private persistToSession() {
    if (typeof window === 'undefined') return;
    try {
      const payload = {
        _expiresAt: Date.now() + 2 * 60 * 60 * 1000,
        serviceId: this.serviceId,
        serviceName: this.serviceName,
        serviceImage: typeof this.serviceImage === 'string' || (this.serviceImage && typeof this.serviceImage.uri === 'string') ? this.serviceImage : null,
        selectedStyle: this.selectedStyle,
        salonName: this.salonName,
        salonAddress: this.salonAddress,
        salonId: this.salonId,
        duration: this.duration,
        rating: this.rating,
        basePrice: this.basePrice,
        homeServiceFee: this.homeServiceFee,
        inPersonFee: this.inPersonFee,
        availableAddOns: this.availableAddOns,
        availablePackages: this.availablePackages,
        selectedAddOnIds: Array.from(this.selectedAddOnIds),
        selectedPackageId: this.selectedPackageId,
        selectedSpecialist: this.selectedSpecialist,
        selectedSpecialists: this.selectedSpecialists,
        addOnSpecialist: this.addOnSpecialist,
        specialistNote: this.specialistNote,
        appointmentDate: this.appointmentDate,
        appointmentTime: this.appointmentTime,
        appointmentType: this.appointmentType,
        allowedServiceType: this.allowedServiceType,
        couponApplied: this.couponApplied,
        usePoints: this.usePoints,
        paymentType: this.paymentType,
        paymentDetails: this.paymentDetails,
      };
      const serialized = JSON.stringify(payload);
      window.sessionStorage?.setItem(BOOKING_DRAFT_STORAGE_KEY, serialized);
      window.localStorage?.setItem(BOOKING_DRAFT_STORAGE_KEY, serialized);
    } catch {
      // Non-fatal quota/privacy error
    }
  }

  getServiceId(): string {
    return this.serviceId;
  }

  setServiceId(id: string) {
    this.serviceId = id;
    this.notify();
  }

  getServiceName(): string {
    return this.serviceName;
  }

  setServiceName(name: string) {
    this.serviceName = name;
    this.notify();
  }

  getServiceImage(): any {
    return this.serviceImage;
  }

  setServiceImage(img: any) {
    this.serviceImage = img;
    this.notify();
  }

  getSelectedStyle(): SelectedStyleItem {
    return this.selectedStyle;
  }

  setSelectedStyle(style: SelectedStyleItem) {
    this.selectedStyle = style;
    this.serviceImage = style.image;
    this.notify();
  }

  getSalonAddress(): string {
    return this.salonAddress;
  }

  setSalonAddress(addr: string) {
    this.salonAddress = addr;
    this.notify();
  }

  getSalonName(): string {
    return this.salonName;
  }

  setSalonName(name: string) {
    this.salonName = name;
    this.notify();
  }

  getSalonId(): string {
    return this.salonId;
  }

  setSalonId(id: string) {
    this.salonId = id;
    this.notify();
  }

  getDuration(): string {
    return this.duration;
  }

  setDuration(dur: string) {
    this.duration = dur;
    this.notify();
  }

  getRating(): string {
    return this.rating;
  }

  setRating(r: string) {
    this.rating = r;
    this.notify();
  }

  getBasePrice(): number {
    return this.basePrice;
  }

  setBasePrice(price: number) {
    this.basePrice = Math.max(0, Number(price) || 0);
    this.notify();
  }

  getHomeServiceFee(): number {
    return this.homeServiceFee;
  }

  setHomeServiceFee(fee: number) {
    this.homeServiceFee = Math.max(0, Number(fee) || 0);
    this.notify();
  }

  getInPersonFee(): number {
    return this.inPersonFee;
  }

  setInPersonFee(fee: number) {
    this.inPersonFee = Math.max(0, Number(fee) || 0);
    this.notify();
  }

  getAppointmentTypeFee(): number {
    const normalized = (this.appointmentType || '').toLowerCase();
    if (normalized.includes('home')) {
      return this.homeServiceFee;
    }
    if (normalized.includes('in-person') || normalized.includes('in_person') || normalized.includes('in person')) {
      return this.inPersonFee;
    }
    return 0;
  }

  setAvailableAddOns(items: AddOnCatalogItem[]) {
    const map: Record<string, AddOnCatalogItem> = {};
    for (const item of items) {
      if (item && item.id) {
        map[String(item.id)] = item;
      }
    }
    this.availableAddOns = map;
    this.notify();
  }

  getAvailableAddOns(): AddOnCatalogItem[] {
    return Object.values(this.availableAddOns);
  }

  setAvailablePackages(items: PackageItem[]) {
    this.availablePackages = Array.isArray(items) ? items.filter((p) => Boolean(p && p.id)) : [];
    this.notify();
  }

  getAvailablePackages(): PackageItem[] {
    return this.availablePackages;
  }

  getSpecialistNote(): string {
    return this.specialistNote;
  }

  setSpecialistNote(note: string) {
    this.specialistNote = note;
    this.notify();
  }

  getSelectedSpecialist(): SpecialistItem | null {
    return this.selectedSpecialist;
  }

  getSelectedSpecialists(): SpecialistItem[] {
    if (this.selectedSpecialists.length > 0) {
      return this.selectedSpecialists;
    }
    return this.selectedSpecialist ? [this.selectedSpecialist] : [];
  }

  setSelectedSpecialist(specialist: SpecialistItem | null) {
    this.selectedSpecialist = specialist;
    this.selectedSpecialists = specialist ? [specialist] : [];
    this.notify();
  }

  setSelectedSpecialists(specialists: SpecialistItem[]) {
    this.selectedSpecialists = specialists;
    this.selectedSpecialist = specialists.length > 0 ? specialists[0] : null;
    this.notify();
  }

  addSpecialist(specialist: SpecialistItem) {
    if (!this.selectedSpecialists.some((s) => s.id === specialist.id)) {
      this.selectedSpecialists = [...this.selectedSpecialists, specialist];
      this.selectedSpecialist = this.selectedSpecialists[0];
      this.notify();
    }
  }

  removeSpecialist(id: string) {
    this.selectedSpecialists = this.selectedSpecialists.filter((s) => s.id !== id);
    this.selectedSpecialist = this.selectedSpecialists.length > 0 ? this.selectedSpecialists[0] : null;
    this.notify();
  }

  getAddOnSpecialist(): SpecialistItem | null {
    return this.addOnSpecialist;
  }

  setAddOnSpecialist(specialist: SpecialistItem | null) {
    this.addOnSpecialist = specialist;
    this.notify();
  }

  getAppointmentDate(): string {
    return this.appointmentDate;
  }

  setAppointmentDate(date: string) {
    this.appointmentDate = date;
    this.notify();
  }

  getAppointmentTime(): string {
    return this.appointmentTime;
  }

  setAppointmentTime(time: string) {
    this.appointmentTime = time;
    this.notify();
  }

  getAppointmentType(): string {
    return this.appointmentType;
  }

  setAppointmentType(type: string) {
    this.appointmentType = type;
    this.notify();
  }

  getAllowedServiceType(): string {
    return this.allowedServiceType || 'In-Person';
  }

  setAllowedServiceType(type: string) {
    this.allowedServiceType = (type || 'In-Person').trim();
    this.notify();
  }

  getSelectedIds(): string[] {
    return Array.from(this.selectedAddOnIds);
  }

  getSelectedItems(): AddOnCatalogItem[] {
    return Array.from(this.selectedAddOnIds)
      .map((id) => this.availableAddOns[id] || ADD_ON_CATALOG[id])
      .filter(Boolean);
  }

  setSelectedIds(ids: string[]) {
    this.selectedAddOnIds = new Set(ids);
    if (this.selectedAddOnIds.size === 0) {
      this.addOnSpecialist = null;
    }
    this.notify();
  }

  toggleAddOn(id: string) {
    if (this.selectedAddOnIds.has(id)) {
      this.selectedAddOnIds.delete(id);
      if (this.selectedAddOnIds.size === 0) {
        this.addOnSpecialist = null;
      }
    } else {
      this.selectedAddOnIds.add(id);
      // Auto-assign specialist uploaded for this add-on if none exists yet
      if (!this.addOnSpecialist) {
        const item = this.availableAddOns[id] || ADD_ON_CATALOG[id];
        if (item?.specialist) {
          this.addOnSpecialist = item.specialist;
        }
      }
    }
    this.notify();
  }

  removeAddOn(id: string) {
    if (this.selectedAddOnIds.has(id)) {
      this.selectedAddOnIds.delete(id);
      if (this.selectedAddOnIds.size === 0) {
        this.addOnSpecialist = null;
      }
      this.notify();
    }
  }

  addAddOn(id: string) {
    if (!this.selectedAddOnIds.has(id)) {
      this.selectedAddOnIds.add(id);
      if (!this.addOnSpecialist) {
        const item = this.availableAddOns[id] || ADD_ON_CATALOG[id];
        if (item?.specialist) {
          this.addOnSpecialist = item.specialist;
        }
      }
      this.notify();
    }
  }

  isAddOnSelected(id: string): boolean {
    return this.selectedAddOnIds.has(id);
  }

  getSelectedPackage(): PackageItem | null {
    if (!this.selectedPackageId) return null;
    return (
      this.availablePackages.find((p) => p.id === this.selectedPackageId) ||
      PACKAGE_CATALOG.find((p) => p.id === this.selectedPackageId) ||
      null
    );
  }

  setSelectedPackage(id: string | null) {
    this.selectedPackageId = id;
    this.notify();
  }

  getCouponApplied(): boolean {
    return this.couponApplied;
  }

  setCouponApplied(applied: boolean) {
    this.couponApplied = applied;
    this.notify();
  }

  getUsePoints(): boolean {
    return this.usePoints;
  }

  setUsePoints(use: boolean) {
    this.usePoints = use;
    this.notify();
  }

  getPaymentType(): string | null {
    return this.paymentType;
  }

  setPaymentType(type: string | null) {
    this.paymentType = type;
    this.notify();
  }

  getPaymentDetails(): BookingPaymentDetails | null {
    return this.paymentDetails;
  }

  setPaymentDetails(details: BookingPaymentDetails | null) {
    this.paymentDetails = details;
    if (details) {
      this.paymentType = details.method;
    }
    this.notify();
  }

  // ── Dynamic Price Calculation ──
  getAddOnsTotal(): number {
    return this.getSelectedItems().reduce((sum, item) => sum + item.price, 0);
  }

  getPackageTotal(): number {
    const pkg = this.getSelectedPackage();
    return pkg ? pkg.price : 0;
  }

  getSpecialistTotal(): number {
    return 0;
  }

  getSubtotal(): number {
    return (
      this.basePrice +
      this.getAppointmentTypeFee() +
      this.getAddOnsTotal() +
      this.getPackageTotal() +
      this.getSpecialistTotal()
    );
  }

  getDiscountAmount(couponApplied: boolean = this.couponApplied, _paymentType: string | null = this.paymentType): number {
    const sub = this.getSubtotal();
    let discount = 0;
    if (couponApplied) {
      discount += Math.round(sub * 0.08);
    }
    return discount;
  }

  getFinalTotal(
    couponApplied: boolean = this.couponApplied,
    usePoints: boolean = this.usePoints,
    paymentType: string | null = this.paymentType
  ): number {
    const sub = this.getSubtotal();
    const discount = this.getDiscountAmount(couponApplied, paymentType);
    const pointsDiscount = usePoints ? 300 : 0;
    return Math.max(0, sub - discount - pointsDiscount);
  }

  resetBookingSelections() {
    this.selectedSpecialist = null;
    this.selectedSpecialists = [];
    this.addOnSpecialist = null;
    this.specialistNote = '';
    this.selectedAddOnIds = new Set([]);
    this.selectedPackageId = null;
    this.availableAddOns = {};
    this.availablePackages = [];
    this.homeServiceFee = 0;
    this.inPersonFee = 0;
    this.appointmentDate = '';
    this.appointmentTime = '';
    this.appointmentType = '';
    this.allowedServiceType = 'In-Person';
    this.couponApplied = false;
    this.usePoints = false;
    this.paymentType = null;
    this.paymentDetails = null;
    this.notify();
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    this.persistToSession();
    this.listeners.forEach((listener) => listener());
  }
}

export const bookingStore = new BookingStore();
