import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { AcceptAppointmentLoader } from './AcceptAppointmentLoader';

const FONT_FAMILY = Platform.select({
  ios: 'SF Pro',
  android: 'DM Sans',
  default: 'SF Pro, DM Sans, system-ui, sans-serif',
});

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const TIME_SLOTS = [
  { label: '8:00am', value: '08:00' },
  { label: '9:00am', value: '09:00' },
  { label: '10:00am', value: '10:00' },
  { label: '11:00am', value: '11:00' },
  { label: '12:00pm', value: '12:00' },
  { label: '1:00pm', value: '13:00' },
  { label: '2:00pm', value: '14:00' },
  { label: '3:00pm', value: '15:00' },
  { label: '4:00pm', value: '16:00' },
];

function ArrowLeftSvg({ size = 24, color = 'rgba(0, 8, 20, 0.96)' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M4.5 12H19.5" stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M10 18C10 18 4.5 13.58 4.5 12C4.5 10.42 10 6 10 6" stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function ChevronDownSvg({ size = 20, color = 'rgba(26, 130, 255, 0.9)' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M6 9L12 15L18 9" stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function ChevronSideSvg({ dir, size = 18 }: { dir: 'left' | 'right'; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d={dir === 'left' ? 'M15 6L9 12L15 18' : 'M9 6L15 12L9 18'}
        stroke="rgba(0, 8, 20, 0.96)"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export interface RescheduleAppointmentModalProps {
  visible: boolean;
  currentDate?: string; // YYYY-MM-DD
  currentStart?: string; // HH:MM
  onClose: () => void;
  onSendRequest: (payload: { date?: string; start?: string; pattern: 'date' | 'time' | 'both' }) => Promise<void>;
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function RescheduleAppointmentModal({
  visible,
  currentDate,
  currentStart,
  onClose,
  onSendRequest,
}: RescheduleAppointmentModalProps) {
  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const maxDate = useMemo(() => new Date(today.getTime() + 29 * 86400000), [today]);

  const [selectedMonth, setSelectedMonth] = useState(today.getMonth());
  const [selectedYear, setSelectedYear] = useState(today.getFullYear());
  const [selectedDate, setSelectedDate] = useState<string>(currentDate || '');
  const [selectedTime, setSelectedTime] = useState<string>(currentStart || '');
  const [submitting, setSubmitting] = useState(false);

  // Month/Year filter sheet state
  const [showMonthFilter, setShowMonthFilter] = useState(false);
  const [filterTab, setFilterTab] = useState<'month' | 'year'>('month');
  const [draftMonth, setDraftMonth] = useState(today.getMonth());
  const [draftYear, setDraftYear] = useState(today.getFullYear());

  useEffect(() => {
    if (visible) {
      setSelectedDate(currentDate || '');
      setSelectedTime(currentStart || '');
      setSelectedMonth(today.getMonth());
      setSelectedYear(today.getFullYear());
    }
  }, [visible, currentDate, currentStart, today]);

  // All 30 upcoming days from today, with optional month filter jump
  const all30Days = useMemo(() => {
    const list: { iso: string; dayName: string; dayNum: number; monthShort: string; monthIdx: number; year: number }[] = [];
    for (let i = 0; i < 30; i++) {
      const d = new Date(today.getTime() + i * 86400000);
      list.push({
        iso: toIsoDate(d),
        dayName: DAY_SHORT[d.getDay()],
        dayNum: d.getDate(),
        monthShort: MONTH_NAMES[d.getMonth()].slice(0, 3),
        monthIdx: d.getMonth(),
        year: d.getFullYear(),
      });
    }
    return list;
  }, [today]);

  const dayChips = useMemo(() => {
    // If user explicitly picked a month that has dates in the 30-day window, start from that month
    const inSelectedMonth = all30Days.filter((d) => d.monthIdx === selectedMonth && d.year === selectedYear);
    if (inSelectedMonth.length >= 7) return inSelectedMonth;
    // Otherwise show the full 30-day rolling strip so end-of-month never shows only 2-3 chips
    return all30Days;
  }, [all30Days, selectedMonth, selectedYear]);

  // Valid months within the 30-day window (1 or 2 months)
  const validMonthKeys = useMemo(() => {
    const set = new Set<string>();
    const out: { year: number; month: number }[] = [];
    for (const d of all30Days) {
      const k = `${d.year}-${d.monthIdx}`;
      if (!set.has(k)) {
        set.add(k);
        out.push({ year: d.year, month: d.monthIdx });
      }
    }
    return out;
  }, [all30Days]);

  const validYears = useMemo(() => {
    const ys = Array.from(new Set(validMonthKeys.map((m) => m.year)));
    return ys;
  }, [validMonthKeys]);

  const canGoPrevMonth = useMemo(() => {
    const min = validMonthKeys[0];
    return draftYear > min.year || (draftYear === min.year && draftMonth > min.month);
  }, [draftYear, draftMonth, validMonthKeys]);

  const canGoNextMonth = useMemo(() => {
    const max = validMonthKeys[validMonthKeys.length - 1];
    return draftYear < max.year || (draftYear === max.year && draftMonth < max.month);
  }, [draftYear, draftMonth, validMonthKeys]);

  const dateChanged = Boolean(selectedDate && selectedDate !== (currentDate || ''));
  const timeChanged = Boolean(selectedTime && selectedTime !== (currentStart || ''));
  const canSend = dateChanged || timeChanged;

  const handleSubmit = async () => {
    if (!canSend || submitting) return;
    const pattern: 'date' | 'time' | 'both' =
      dateChanged && timeChanged ? 'both' : dateChanged ? 'date' : 'time';
    setSubmitting(true);
    try {
      await onSendRequest({
        date: selectedDate || currentDate,
        start: selectedTime || currentStart,
        pattern,
      });
    } finally {
      setSubmitting(false);
    }
  };

  // Properly aligned 7-column calendar cells (leading blanks + day numbers)
  const calendarCells = useMemo(() => {
    const firstWeekday = new Date(draftYear, draftMonth, 1).getDay();
    const daysInMonth = new Date(draftYear, draftMonth + 1, 0).getDate();
    const cells: Array<number | null> = [];
    for (let i = 0; i < firstWeekday; i++) cells.push(null);
    for (let day = 1; day <= daysInMonth; day++) cells.push(day);
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [draftYear, draftMonth]);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.root}>
        {/* ── Exact Figma Page Header (height: 64px, padding: 8px 16px) ── */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.backBtn} activeOpacity={0.7}>
            <ArrowLeftSvg size={24} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Reschedule Appointment</Text>
          <View style={styles.backBtn} />
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* ── Appointment Day + Blue Month Pill (exact Figma measurements) ── */}
          <View style={styles.sectionBlock}>
            <View style={styles.dayHeaderRow}>
              <Text style={styles.sectionHeading}>Appointment Day</Text>
              <TouchableOpacity
                style={styles.monthPill}
                activeOpacity={0.8}
                onPress={() => {
                  setDraftMonth(selectedMonth);
                  setDraftYear(selectedYear);
                  setFilterTab('month');
                  setShowMonthFilter(true);
                }}
              >
                <Text style={styles.monthPillText}>{MONTH_NAMES[selectedMonth]}</Text>
                <ChevronDownSvg size={20} />
              </TouchableOpacity>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.dayChipsRow}
            >
              {dayChips.map((chip) => {
                const active = selectedDate === chip.iso;
                return (
                  <TouchableOpacity
                    key={chip.iso}
                    style={[styles.dayChip, active && styles.dayChipActive]}
                    activeOpacity={0.8}
                    onPress={() => {
                      setSelectedDate(chip.iso);
                      setSelectedMonth(chip.monthIdx);
                      setSelectedYear(chip.year);
                    }}
                  >
                    <Text style={[styles.dayChipName, active && styles.dayChipTextActive]}>
                      {chip.dayName}
                    </Text>
                    <Text style={[styles.dayChipNum, active && styles.dayChipTextActive]}>
                      {chip.dayNum}
                    </Text>
                    <Text style={[styles.dayChipMonth, active && styles.dayChipTextActive]}>
                      {chip.monthShort}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <Text style={styles.limitNote}>Booking limit can reach a maximum of 30 days</Text>
          </View>

          {/* ── Appointment Time (Exact Figma 3-column pill grid: height 48px, radius 24px, gap 16px) ── */}
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionHeading}>Appointment Time</Text>
            <View style={styles.timeGrid}>
              {TIME_SLOTS.map((slot) => {
                const active = selectedTime === slot.value;
                return (
                  <TouchableOpacity
                    key={slot.value}
                    style={[styles.timeChip, active && styles.timeChipActive]}
                    activeOpacity={0.8}
                    onPress={() => setSelectedTime(slot.value)}
                  >
                    <Text style={[styles.timeChipText, active && styles.timeChipTextActive]}>
                      {slot.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </ScrollView>

        {/* ── Bottom CTA (height 48px, radius 24px) ── */}
        <View style={styles.footer}>
          <TouchableOpacity
            style={[styles.sendBtn, !canSend && styles.sendBtnDisabled]}
            disabled={!canSend || submitting}
            activeOpacity={0.85}
            onPress={handleSubmit}
          >
            <Text style={[styles.sendBtnText, !canSend && styles.sendBtnTextDisabled]}>
              {canSend ? 'Send Request' : 'Next'}
            </Text>
          </TouchableOpacity>
        </View>

        <AcceptAppointmentLoader visible={submitting} />

        {/* ── Exact Figma Month / Year Filter Bottom Sheet (radius 24 24 0 0, gap 24) ── */}
        <Modal
          visible={showMonthFilter}
          transparent
          animationType="slide"
          onRequestClose={() => setShowMonthFilter(false)}
        >
          <TouchableOpacity
            style={styles.filterOverlay}
            activeOpacity={1}
            onPress={() => setShowMonthFilter(false)}
          >
            <TouchableOpacity activeOpacity={1} style={styles.filterSheet}>
              {/* Month / Year segmented toggle (height 48, radius 24) */}
              <View style={styles.segmentedRow}>
                <TouchableOpacity
                  style={[styles.segmentBtn, filterTab === 'month' && styles.segmentBtnActive]}
                  onPress={() => setFilterTab('month')}
                >
                  <Text style={[styles.segmentText, filterTab === 'month' && styles.segmentTextActive]}>
                    Month
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.segmentBtn, filterTab === 'year' && styles.segmentBtnActive]}
                  onPress={() => setFilterTab('year')}
                >
                  <Text style={[styles.segmentText, filterTab === 'year' && styles.segmentTextActive]}>
                    Year
                  </Text>
                </TouchableOpacity>
              </View>

              {filterTab === 'month' ? (
                <View style={styles.monthBody}>
                  <View style={styles.monthNavRow}>
                    <TouchableOpacity
                      style={[styles.navCircle, !canGoPrevMonth && styles.navCircleDisabled]}
                      disabled={!canGoPrevMonth}
                      onPress={() => {
                        if (draftMonth === 0) {
                          setDraftMonth(11);
                          setDraftYear((y) => y - 1);
                        } else {
                          setDraftMonth((m) => m - 1);
                        }
                      }}
                    >
                      <ChevronSideSvg dir="left" />
                    </TouchableOpacity>
                    <Text style={styles.monthTitle}>
                      {MONTH_NAMES[draftMonth]}, {draftYear}
                    </Text>
                    <TouchableOpacity
                      style={[styles.navCircle, !canGoNextMonth && styles.navCircleDisabled]}
                      disabled={!canGoNextMonth}
                      onPress={() => {
                        if (draftMonth === 11) {
                          setDraftMonth(0);
                          setDraftYear((y) => y + 1);
                        } else {
                          setDraftMonth((m) => m + 1);
                        }
                      }}
                    >
                      <ChevronSideSvg dir="right" />
                    </TouchableOpacity>
                  </View>

                  {/* Weekday Headers (Sun–Sat) */}
                  <View style={styles.weekdayRow}>
                    {DAY_SHORT.map((d) => (
                      <Text key={d} style={styles.weekdayLabel}>
                        {d}
                      </Text>
                    ))}
                  </View>

                  {/* Aligned 7-column calendar */}
                  <View style={styles.calGrid}>
                    {calendarCells.map((day, idx) => {
                      if (day === null) {
                        return <View key={`blank-${idx}`} style={styles.calCell} />;
                      }
                      const d = new Date(draftYear, draftMonth, day);
                      const available = d.getTime() >= today.getTime() && d.getTime() <= maxDate.getTime();
                      const iso = toIsoDate(d);
                      const isPicked = selectedDate === iso;
                      return (
                        <TouchableOpacity
                          key={iso}
                          disabled={!available}
                          style={[styles.calCell, isPicked && styles.calCellActive]}
                          onPress={() => setSelectedDate(iso)}
                        >
                          <Text
                            style={[
                              styles.calCellText,
                              !available && styles.calCellMuted,
                              isPicked && styles.calCellTextActive,
                            ]}
                          >
                            {day}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              ) : (
                <View style={styles.yearList}>
                  {validYears.map((yr) => (
                    <TouchableOpacity
                      key={yr}
                      style={[styles.yearRow, draftYear === yr && styles.yearRowActive]}
                      onPress={() => {
                        setDraftYear(yr);
                        const match = validMonthKeys.find((m) => m.year === yr);
                        if (match) setDraftMonth(match.month);
                      }}
                    >
                      <Text style={[styles.yearText, draftYear === yr && styles.yearTextActive]}>
                        {yr}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              <TouchableOpacity
                style={styles.selectBtn}
                activeOpacity={0.85}
                onPress={() => {
                  setSelectedMonth(draftMonth);
                  setSelectedYear(draftYear);
                  setShowMonthFilter(false);
                }}
              >
                <Text style={styles.selectBtnText}>Select</Text>
              </TouchableOpacity>
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 64,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(235, 235, 245, 0.96)',
  },
  backBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: FONT_FAMILY,
    fontSize: 17,
    lineHeight: 24,
    letterSpacing: 0.2,
    fontWeight: '500',
    color: 'rgba(0, 8, 20, 0.96)',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 32,
    gap: 28,
  },
  sectionBlock: {
    gap: 16,
  },
  dayHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    height: 42,
  },
  sectionHeading: {
    fontFamily: FONT_FAMILY,
    fontWeight: '500',
    fontSize: 20,
    lineHeight: 28,
    letterSpacing: 0.2,
    color: 'rgba(0, 8, 20, 0.96)',
  },
  monthPill: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 16,
    gap: 8,
    height: 42,
    borderWidth: 1,
    borderColor: 'rgba(26, 130, 255, 0.9)',
    borderRadius: 24,
  },
  monthPillText: {
    fontFamily: FONT_FAMILY,
    fontWeight: '400',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.4,
    color: 'rgba(26, 130, 255, 0.9)',
  },
  dayChipsRow: {
    paddingVertical: 8,
    gap: 14,
  },
  dayChip: {
    width: 78,
    height: 112,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    gap: 8,
    backgroundColor: 'rgba(247, 247, 247, 0.96)',
    borderWidth: 1,
    borderColor: 'rgba(235, 235, 245, 0.96)',
    borderRadius: 20,
  },
  dayChipActive: {
    backgroundColor: 'rgba(0, 8, 20, 0.96)',
    borderColor: 'rgba(0, 8, 20, 0.96)',
  },
  dayChipName: {
    fontFamily: FONT_FAMILY,
    fontSize: 14,
    lineHeight: 20,
    color: 'rgba(96, 96, 102, 0.96)',
  },
  dayChipNum: {
    fontFamily: FONT_FAMILY,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '600',
    color: 'rgba(0, 8, 20, 0.96)',
  },
  dayChipMonth: {
    fontFamily: FONT_FAMILY,
    fontSize: 13,
    lineHeight: 18,
    color: 'rgba(96, 96, 102, 0.96)',
  },
  dayChipTextActive: {
    color: '#FFFFFF',
  },
  limitNote: {
    fontFamily: FONT_FAMILY,
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.4,
    color: 'rgba(96, 96, 102, 0.96)',
  },
  timeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 16,
  },
  timeChip: {
    width: '31%',
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(247, 247, 247, 0.96)',
    borderWidth: 1,
    borderColor: 'rgba(235, 235, 245, 0.96)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  timeChipActive: {
    backgroundColor: 'rgba(0, 8, 20, 0.96)',
    borderColor: 'rgba(0, 8, 20, 0.96)',
  },
  timeChipText: {
    fontFamily: FONT_FAMILY,
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.4,
    fontWeight: '400',
    color: 'rgba(0, 8, 20, 0.96)',
    textAlign: 'center',
  },
  timeChipTextActive: {
    color: '#FFFFFF',
  },
  footer: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(235, 235, 245, 0.96)',
  },
  sendBtn: {
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(0, 8, 20, 0.96)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    backgroundColor: 'rgba(235, 235, 245, 0.96)',
  },
  sendBtnText: {
    fontFamily: FONT_FAMILY,
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '500',
    color: '#FFFFFF',
  },
  sendBtnTextDisabled: {
    color: 'rgba(96, 96, 102, 0.6)',
  },
  filterOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 8, 20, 0.45)',
    justifyContent: 'flex-end',
  },
  filterSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 16,
    paddingHorizontal: 16,
    paddingBottom: 28,
    gap: 24,
  },
  segmentedRow: {
    flexDirection: 'row',
    height: 48,
    backgroundColor: 'rgba(247, 247, 247, 0.96)',
    borderRadius: 24,
    padding: 4,
  },
  segmentBtn: {
    flex: 1,
    height: 40,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnActive: {
    backgroundColor: 'rgba(0, 8, 20, 0.96)',
  },
  segmentText: {
    fontFamily: FONT_FAMILY,
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.4,
    fontWeight: '400',
    color: 'rgba(96, 96, 102, 0.96)',
  },
  segmentTextActive: {
    fontWeight: '500',
    letterSpacing: 0.5,
    color: '#FFFFFF',
  },
  monthBody: {
    gap: 16,
  },
  monthNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  navCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(235, 235, 245, 0.96)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navCircleDisabled: {
    opacity: 0.3,
  },
  monthTitle: {
    fontFamily: FONT_FAMILY,
    fontSize: 17,
    lineHeight: 24,
    fontWeight: '500',
    color: 'rgba(0, 8, 20, 0.96)',
  },
  weekdayRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  weekdayLabel: {
    width: '14.28%',
    textAlign: 'center',
    fontFamily: FONT_FAMILY,
    fontSize: 12,
    fontWeight: '500',
    color: 'rgba(96, 96, 102, 0.96)',
  },
  calGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  calCell: {
    width: '14.28%',
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calCellActive: {
    backgroundColor: 'rgba(0, 8, 20, 0.96)',
  },
  calCellText: {
    fontFamily: FONT_FAMILY,
    fontSize: 15,
    fontWeight: '500',
    color: 'rgba(0, 8, 20, 0.96)',
  },
  calCellMuted: {
    color: 'rgba(96, 96, 102, 0.3)',
  },
  calCellTextActive: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  yearList: {
    gap: 10,
  },
  yearRow: {
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(247, 247, 247, 0.96)',
  },
  yearRowActive: {
    backgroundColor: 'rgba(0, 8, 20, 0.96)',
  },
  yearText: {
    fontFamily: FONT_FAMILY,
    fontSize: 16,
    fontWeight: '500',
    color: 'rgba(0, 8, 20, 0.96)',
  },
  yearTextActive: {
    color: '#FFFFFF',
  },
  selectBtn: {
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(0, 8, 20, 0.96)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectBtnText: {
    fontFamily: FONT_FAMILY,
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '500',
    color: '#FFFFFF',
  },
});
