import React, { useMemo, useState } from 'react';
import {
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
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
  { label: '5:00pm', value: '17:00' },
];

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

  const [selectedMonth, setSelectedMonth] = useState(today.getMonth());
  const [selectedYear, setSelectedYear] = useState(today.getFullYear());
  const [selectedDate, setSelectedDate] = useState<string>(currentDate || '');
  const [selectedTime, setSelectedTime] = useState<string>(currentStart || '');
  const [submitting, setSubmitting] = useState(false);

  // Month/Year filter modal state
  const [showMonthFilter, setShowMonthFilter] = useState(false);
  const [filterTab, setFilterTab] = useState<'month' | 'year'>('month');
  const [draftMonth, setDraftMonth] = useState(selectedMonth);
  const [draftYear, setDraftYear] = useState(selectedYear);

  // Up to 30 days from today within the selected month/year
  const dayChips = useMemo(() => {
    const list: { iso: string; dayName: string; dayNum: number; monthShort: string }[] = [];
    for (let i = 0; i < 30; i++) {
      const d = new Date(today.getTime() + i * 86400000);
      if (d.getMonth() === selectedMonth && d.getFullYear() === selectedYear) {
        list.push({
          iso: toIsoDate(d),
          dayName: DAY_SHORT[d.getDay()],
          dayNum: d.getDate(),
          monthShort: MONTH_NAMES[d.getMonth()].slice(0, 3),
        });
      }
    }
    if (list.length === 0) {
      // Fallback: show next 14 days from today
      for (let i = 0; i < 14; i++) {
        const d = new Date(today.getTime() + i * 86400000);
        list.push({
          iso: toIsoDate(d),
          dayName: DAY_SHORT[d.getDay()],
          dayNum: d.getDate(),
          monthShort: MONTH_NAMES[d.getMonth()].slice(0, 3),
        });
      }
    }
    return list;
  }, [today, selectedMonth, selectedYear]);

  const dateChanged = Boolean(selectedDate && selectedDate !== currentDate);
  const timeChanged = Boolean(selectedTime && selectedTime !== currentStart);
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

  const calendarDays = useMemo(() => {
    const daysInMonth = new Date(draftYear, draftMonth + 1, 0).getDate();
    return Array.from({ length: daysInMonth }, (_, i) => i + 1);
  }, [draftYear, draftMonth]);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.root}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.backBtn} activeOpacity={0.7}>
            <Text style={styles.backText}>←</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Reschedule Appointment</Text>
          <View style={styles.backBtn} />
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Appointment Day + Month Pill (exact Figma measurements) */}
          <View style={styles.sectionBlock}>
            <View style={styles.dayHeaderRow}>
              <Text style={styles.sectionHeading}>Appointment Day</Text>
              <TouchableOpacity
                style={styles.monthPill}
                activeOpacity={0.8}
                onPress={() => {
                  setDraftMonth(selectedMonth);
                  setDraftYear(selectedYear);
                  setShowMonthFilter(true);
                }}
              >
                <Text style={styles.monthPillText}>{MONTH_NAMES[selectedMonth]}</Text>
                <Text style={styles.monthChevron}>⌄</Text>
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
                    onPress={() => setSelectedDate(chip.iso)}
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

          {/* Appointment Time */}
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

        {/* Bottom CTA */}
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

        {/* Month / Year Filter Modal (390x587, radius 24 24 0 0, gap 24) */}
        <Modal
          visible={showMonthFilter}
          transparent
          animationType="slide"
          onRequestClose={() => setShowMonthFilter(false)}
        >
          <View style={styles.filterOverlay}>
            <View style={styles.filterSheet}>
              {/* Month / Year segmented toggle */}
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
                      style={styles.navCircle}
                      onPress={() => {
                        if (draftMonth === 0) {
                          setDraftMonth(11);
                          setDraftYear((y) => y - 1);
                        } else {
                          setDraftMonth((m) => m - 1);
                        }
                      }}
                    >
                      <Text style={styles.navArrow}>‹</Text>
                    </TouchableOpacity>
                    <Text style={styles.monthTitle}>
                      {MONTH_NAMES[draftMonth]}, {draftYear}
                    </Text>
                    <TouchableOpacity
                      style={styles.navCircle}
                      onPress={() => {
                        if (draftMonth === 11) {
                          setDraftMonth(0);
                          setDraftYear((y) => y + 1);
                        } else {
                          setDraftMonth((m) => m + 1);
                        }
                      }}
                    >
                      <Text style={styles.navArrow}>›</Text>
                    </TouchableOpacity>
                  </View>

                  <View style={styles.calGrid}>
                    {calendarDays.map((day) => {
                      const d = new Date(draftYear, draftMonth, day);
                      const diffDays = Math.floor((d.getTime() - today.getTime()) / 86400000);
                      const available = diffDays >= 0 && diffDays < 30;
                      const iso = toIsoDate(d);
                      const isPicked = selectedDate === iso;
                      return (
                        <TouchableOpacity
                          key={day}
                          disabled={!available}
                          style={[
                            styles.calCell,
                            isPicked && styles.calCellActive,
                          ]}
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
                  {[today.getFullYear(), today.getFullYear() + 1].map((yr) => (
                    <TouchableOpacity
                      key={yr}
                      style={[styles.yearRow, draftYear === yr && styles.yearRowActive]}
                      onPress={() => setDraftYear(yr)}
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
            </View>
          </View>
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
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'ios' ? 20 : 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(235, 235, 245, 0.96)',
  },
  backBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backText: {
    fontSize: 22,
    color: 'rgba(0, 8, 20, 0.96)',
  },
  headerTitle: {
    fontFamily: FONT_FAMILY,
    fontSize: 18,
    fontWeight: '600',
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
  monthChevron: {
    fontSize: 16,
    color: 'rgba(26, 130, 255, 0.9)',
    marginTop: -4,
  },
  dayChipsRow: {
    paddingVertical: 8,
    gap: 12,
  },
  dayChip: {
    width: 64,
    height: 96,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 8,
    gap: 4,
    backgroundColor: 'rgba(247, 247, 247, 0.96)',
    borderWidth: 1,
    borderColor: 'rgba(235, 235, 245, 0.96)',
    borderRadius: 16,
  },
  dayChipActive: {
    backgroundColor: '#0D1117',
    borderColor: '#0D1117',
  },
  dayChipName: {
    fontFamily: FONT_FAMILY,
    fontSize: 13,
    lineHeight: 18,
    color: 'rgba(96, 96, 102, 0.96)',
  },
  dayChipNum: {
    fontFamily: FONT_FAMILY,
    fontSize: 18,
    fontWeight: '600',
    color: 'rgba(0, 8, 20, 0.96)',
  },
  dayChipMonth: {
    fontFamily: FONT_FAMILY,
    fontSize: 12,
    color: 'rgba(96, 96, 102, 0.96)',
  },
  dayChipTextActive: {
    color: '#FFFFFF',
  },
  limitNote: {
    fontFamily: FONT_FAMILY,
    fontSize: 14,
    lineHeight: 20,
    color: 'rgba(96, 96, 102, 0.96)',
  },
  timeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  timeChip: {
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 16,
    backgroundColor: 'rgba(247, 247, 247, 0.96)',
    borderWidth: 1,
    borderColor: 'rgba(235, 235, 245, 0.96)',
  },
  timeChipActive: {
    backgroundColor: '#0D1117',
    borderColor: '#0D1117',
  },
  timeChipText: {
    fontFamily: FONT_FAMILY,
    fontSize: 15,
    fontWeight: '500',
    color: 'rgba(0, 8, 20, 0.96)',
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
    height: 52,
    borderRadius: 26,
    backgroundColor: '#0D1117',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    backgroundColor: 'rgba(235, 235, 245, 0.96)',
  },
  sendBtnText: {
    fontFamily: FONT_FAMILY,
    fontSize: 16,
    fontWeight: '600',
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
    backgroundColor: 'rgba(247, 247, 247, 0.96)',
    borderRadius: 24,
    padding: 4,
  },
  segmentBtn: {
    flex: 1,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnActive: {
    backgroundColor: '#0D1117',
  },
  segmentText: {
    fontFamily: FONT_FAMILY,
    fontSize: 15,
    fontWeight: '500',
    color: 'rgba(96, 96, 102, 0.96)',
  },
  segmentTextActive: {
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
  navArrow: {
    fontSize: 20,
    color: 'rgba(0, 8, 20, 0.96)',
  },
  monthTitle: {
    fontFamily: FONT_FAMILY,
    fontSize: 17,
    fontWeight: '600',
    color: 'rgba(0, 8, 20, 0.96)',
  },
  calGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  calCell: {
    width: '12.5%',
    aspectRatio: 1,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calCellActive: {
    backgroundColor: '#0D1117',
  },
  calCellText: {
    fontFamily: FONT_FAMILY,
    fontSize: 15,
    color: 'rgba(0, 8, 20, 0.96)',
  },
  calCellMuted: {
    color: 'rgba(96, 96, 102, 0.35)',
  },
  calCellTextActive: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  yearList: {
    gap: 10,
  },
  yearRow: {
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: 'center',
    backgroundColor: 'rgba(247, 247, 247, 0.96)',
  },
  yearRowActive: {
    backgroundColor: '#0D1117',
  },
  yearText: {
    fontFamily: FONT_FAMILY,
    fontSize: 18,
    fontWeight: '600',
    color: 'rgba(0, 8, 20, 0.96)',
  },
  yearTextActive: {
    color: '#FFFFFF',
  },
  selectBtn: {
    height: 52,
    borderRadius: 26,
    backgroundColor: '#0D1117',
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectBtnText: {
    fontFamily: FONT_FAMILY,
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
