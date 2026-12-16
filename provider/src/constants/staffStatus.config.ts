import { StaffMember } from '../context/StaffContext';
import type { OngoingAppointmentItem } from '../store/appointmentStore';

export interface StaffOngoingAppointment {
  staffId: string;
  staffName?: string;
  service: {
    title: string;
    photo: any;
    rating: string;
    duration: string;
    price: string;
  };
}

const DEFAULT_SERVICE_PHOTO = require('../../assets/images/appointments/hair_cut.jpg');

/**
 * Maps live ongoing (`in_progress`) appointments into staff-status busy records.
 */
export function mapOngoingAppointmentsToStaffBusy(
  items: OngoingAppointmentItem[]
): StaffOngoingAppointment[] {
  return items.map((appt) => {
    const rawPhoto = appt.image;
    const photo =
      typeof rawPhoto === 'string' && rawPhoto.trim().length > 0
        ? { uri: rawPhoto }
        : rawPhoto || DEFAULT_SERVICE_PHOTO;
    return {
      staffId: appt.staffId || '',
      staffName: appt.staff || appt.specialist || '',
      service: {
        title: appt.title || 'Service',
        photo,
        rating: String(appt.rating || '5.0'),
        duration: appt.duration || '1hr',
        price: appt.price || '₦0',
      },
    };
  });
}

/**
 * Formats a staff member's real client-review rating for display on cards.
 */
export function formatStaffRating(member: StaffMember): string {
  if (typeof member.rating === 'number' && Number.isFinite(member.rating) && member.rating > 0) {
    return member.rating.toFixed(1);
  }
  return '0.0';
}

/**
 * Dev-only constant holding current ongoing appointments for busy staff members.
 * Default is empty as required by prompt.
 *
 * TODO (Backend): fetch real-time ongoing appointment per busy staff member from the server.
 */
export const DEV_STAFF_ONGOING_APPOINTMENTS: StaffOngoingAppointment[] = [];

/**
 * Sample ongoing appointments for testing/fictional states in dev mode.
 */
export const DEV_TEST_BUSY_APPOINTMENTS: StaffOngoingAppointment[] = [
  {
    staffId: 'staff_1',
    service: {
      title: 'Hair wash',
      photo: require('../../assets/images/appointments/hair_cut.jpg'),
      rating: '3.5',
      duration: '1hr',
      price: '₦22,700',
    },
  },
  {
    staffId: 'staff_2',
    service: {
      title: 'Hair wash',
      photo: require('../../assets/images/appointments/hair_cut.jpg'),
      rating: '3.5',
      duration: '1hr',
      price: '₦22,700',
    },
  },
];

export type StaffCardStatus = 'busy' | 'available' | 'on_break' | 'closed' | 'attending';

export type StaffFilterOption = 'all' | 'busy' | 'break' | 'closed' | 'available';

export interface FilterOptionConfig {
  id: StaffFilterOption;
  label: string;
  iconName: 'seat-selector' | 'fast-food' | 'home' | 'user' | 'arrow-up';
}

export const STAFF_FILTER_OPTIONS: FilterOptionConfig[] = [
  { id: 'busy', label: 'Busy', iconName: 'seat-selector' },
  { id: 'break', label: 'On - Break', iconName: 'fast-food' },
  { id: 'closed', label: 'Closed', iconName: 'home' },
  { id: 'available', label: 'Available', iconName: 'user' },
  { id: 'all', label: 'Filter all', iconName: 'arrow-up' },
];

export interface DerivedStaffStatus {
  status: StaffCardStatus;
  chipLabel: 'Busy' | 'Available For work' | 'Lunch Break' | 'Closed' | 'Off Duty' | 'Attending to client';
  ongoingService?: StaffOngoingAppointment['service'];
}

/**
 * Helper to convert time strings (e.g. '8:00am', '8am', '6:30pm', '10pm') to minutes from midnight.
 */
function parseTimeToMinutes(timeStr?: string | null): number | null {
  if (!timeStr) return null;
  const match = timeStr.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/i);
  if (!match) return null;
  let hours = parseInt(match[1], 10);
  const minutes = match[2] ? parseInt(match[2], 10) : 0;
  const meridian = match[3].toLowerCase();
  if (meridian === 'pm' && hours < 12) hours += 12;
  if (meridian === 'am' && hours === 12) hours = 0;
  return hours * 60 + minutes;
}

const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

/**
 * Derives staff status in real-time from business open state, live ongoing appointments,
 * scheduled workDays/workHours, and breakHours.
 */
export function deriveStaffStatus(
  member: StaffMember,
  ongoingAppointments: StaffOngoingAppointment[] = DEV_STAFF_ONGOING_APPOINTMENTS,
  now: Date = new Date(),
  businessIsOpen: boolean = true
): DerivedStaffStatus {
  // If the salon is closed by the business owner, all staff are off duty
  if (!businessIsOpen) {
    return {
      status: 'closed',
      chipLabel: 'Closed',
    };
  }

  // If the business owner or staff member manually toggled "Off Duty", reflect immediately
  if (member.isAtWork === false) {
    return {
      status: 'closed',
      chipLabel: 'Off Duty',
    };
  }

  // 1. Check if staff member currently has a live ongoing (`in_progress`) appointment
  const normalizedMemberName = (member.name || '').trim().toLowerCase();
  const ongoing = ongoingAppointments.find(
    (a) =>
      (a.staffId && a.staffId === member.id) ||
      (!a.staffId &&
        normalizedMemberName.length > 0 &&
        (a.staffName || '').trim().toLowerCase() === normalizedMemberName)
  );
  if (ongoing) {
    return {
      status: 'busy',
      chipLabel: 'Busy',
      ongoingService: ongoing.service,
    };
  }

  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  // 2. Check scheduled workDays (if configured, non-working days show as Closed)
  if (Array.isArray(member.workDays) && member.workDays.length > 0) {
    const todayName = WEEKDAY_NAMES[now.getDay()].toLowerCase();
    const todayShort = todayName.slice(0, 3);
    const worksToday = member.workDays.some((d) => {
      const lower = String(d || '').trim().toLowerCase();
      return lower === todayName || lower === todayShort;
    });
    if (!worksToday) {
      return {
        status: 'closed',
        chipLabel: 'Closed',
      };
    }
  }

  // 3. Check scheduled workHours (outside resumption–closing window shows as Closed)
  if (member.workHours && member.workHours.start && member.workHours.end) {
    const workStart = parseTimeToMinutes(member.workHours.start);
    const workEnd = parseTimeToMinutes(member.workHours.end);
    if (workStart !== null && workEnd !== null && workStart < workEnd) {
      if (currentMinutes < workStart || currentMinutes >= workEnd) {
        return {
          status: 'closed',
          chipLabel: 'Closed',
        };
      }
    }
  }

  // 4. Check breakHours (Lunch Break)
  if (member.breakHours && member.breakHours.start && member.breakHours.end) {
    const breakStart = parseTimeToMinutes(member.breakHours.start);
    const breakEnd = parseTimeToMinutes(member.breakHours.end);
    if (breakStart !== null && breakEnd !== null) {
      if (currentMinutes >= breakStart && currentMinutes < breakEnd) {
        return {
          status: 'on_break',
          chipLabel: 'Lunch Break',
        };
      }
    }
  }

  // 5. Default for active staff within scheduled hours in an open salon: Available For work
  return {
    status: 'available',
    chipLabel: 'Available For work',
  };
}

