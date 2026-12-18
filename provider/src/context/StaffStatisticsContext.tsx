import React, { createContext, useContext, useMemo, useState, useEffect } from 'react';
import { StatsPeriod } from './StatsContext';
import {
  RevenueStatsResult,
  ServiceRevenueResult,
  ClientStatsResult,
  AppointmentStatsResult,
  ServiceChip,
} from '../api/statsApi';
import {
  DEV_SAMPLE_STAFF_STATS,
  StaffHomeStatsSummary,
  getSampleStaffRevenue,
  SAMPLE_STAFF_SERVICES,
  getSampleStaffServiceRevenue,
  getSampleStaffClients,
  getSampleStaffAppointments,
} from '../constants/staffStats.config';
import { trendApi, getAuthToken } from '../api/trendApi';
import { useStaffLoginStore } from './StaffLoginContext';

export interface StaffStatisticsContextType {
  getStaffRevenue: (period: StatsPeriod) => RevenueStatsResult | null;
  getStaffServices: () => ServiceChip[];
  getStaffServiceRevenue: (serviceId: string, period: StatsPeriod) => ServiceRevenueResult | null;
  getStaffClients: (period: StatsPeriod) => ClientStatsResult | null;
  getStaffAppointments: (period: StatsPeriod) => AppointmentStatsResult | null;
  homeSummary: StaffHomeStatsSummary | null;
}

const StaffStatisticsContext = createContext<StaffStatisticsContextType | undefined>(undefined);

export const StaffStatisticsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { verifiedCode } = useStaffLoginStore();
  const [liveStats, setLiveStats] = useState<any | null>(null);

  useEffect(() => {
    let active = true;
    getAuthToken('staff')
      .then((token) => (token ? trendApi.staff.getStats() : null))
      .then((res) => {
        if (active && res?.ok && res.data) {
          setLiveStats(res.data);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [verifiedCode]);

  const value = useMemo<StaffStatisticsContextType>(() => {
    const hasLiveRevenue = liveStats && typeof liveStats.revenue === 'number' && liveStats.revenue > 0;
    const monthlyRows = Array.isArray(liveStats?.monthly) ? liveStats.monthly : [];
    const lastMonthRev = Number(
      liveStats?.last_month_revenue ?? (monthlyRows.length > 1 ? monthlyRows[1]?.revenue : 0) ?? 0
    );
    const revDiff = (Number(liveStats?.revenue || 0)) - lastMonthRev;
    const revPct = lastMonthRev > 0 ? Math.abs(Math.round((revDiff / lastMonthRev) * 100)) : 0;

    return {
      getStaffRevenue: (period: StatsPeriod) => {
        if (hasLiveRevenue) {
          const series = monthlyRows
            .slice()
            .reverse()
            .map((m: any, idx: number) => ({
              key: String(m.month || idx),
              label: String(m.month || idx),
              value: Number(m.revenue ?? 0),
            }));
          return {
            total: Number(liveStats.revenue || 0),
            trend: { direction: revDiff >= 0 ? 'up' : 'down', percent: `${revPct}%` },
            comparedToLastMonth: lastMonthRev,
            series,
            summary: {
              lastMonthTotal: lastMonthRev,
              changePercent: `${revPct}%`,
              changeDirection: revDiff >= 0 ? 'increase' : 'decrease',
            },
          };
        }
        return DEV_SAMPLE_STAFF_STATS ? getSampleStaffRevenue(period) : null;
      },
      getStaffServices: () => {
        const byService = Array.isArray(liveStats?.by_service) ? liveStats.by_service : [];
        if (byService.length > 0) {
          return byService.map((s: any, idx: number) => ({
            id: String(s.service_id || s.id || `svc_${idx}`),
            label: String(s.name || s.service_name || 'Service'),
          }));
        }
        return DEV_SAMPLE_STAFF_STATS ? SAMPLE_STAFF_SERVICES : [];
      },
      getStaffServiceRevenue: (serviceId: string, period: StatsPeriod) => {
        const byService = Array.isArray(liveStats?.by_service) ? liveStats.by_service : [];
        if (byService.length > 0) {
          const hit = byService.find((s: any) => String(s.service_id || s.id) === String(serviceId)) || byService[0];
          const svcTotal = Number(hit?.revenue ?? 0);
          return {
            serviceId: String(hit?.service_id || hit?.id || serviceId),
            serviceName: String(hit?.name || hit?.service_name || 'Service'),
            total: svcTotal,
            appointments: Number(hit?.count ?? hit?.appointments ?? 0),
            trend: { direction: (revDiff >= 0 ? 'up' : 'down') as 'up' | 'down', percent: `${revPct}%` },
            comparedToLastMonth: lastMonthRev,
            series: monthlyRows
              .slice()
              .reverse()
              .map((m: any, idx: number) => ({
                key: String(m.month || idx),
                label: String(m.month || idx),
                value: Number(m.revenue ?? 0),
              })),
            summary: {
              lastMonthTotal: lastMonthRev,
              changePercent: `${revPct}%`,
              changeDirection: (revDiff >= 0 ? 'increase' : 'decrease') as 'increase' | 'decrease',
            },
          };
        }
        return DEV_SAMPLE_STAFF_STATS ? getSampleStaffServiceRevenue(serviceId, period) : null;
      },
      getStaffClients: (period: StatsPeriod) => {
        if (liveStats && (liveStats.new_clients > 0 || liveStats.returning_clients > 0)) {
          const newCount = Number(liveStats.new_clients || 0);
          const retCount = Number(liveStats.returning_clients || 0);
          const total = newCount + retCount;
          const newPct = total > 0 ? Math.round((newCount / total) * 100) : 0;
          const retPct = total > 0 ? 100 - newPct : 0;
          return {
            total,
            trend: { direction: 'up', percent: `${revPct}%` },
            comparedClients: total,
            series: [],
            mix: {
              total,
              newPercent: newPct,
              returningPercent: retPct,
              newTrend: { direction: 'up', percent: `${newPct}%` },
              returningTrend: { direction: 'up', percent: `${retPct}%` },
              lastMonthNewPercent: newPct,
              lastMonthReturningPercent: retPct,
            },
            topClients: [],
          };
        }
        return DEV_SAMPLE_STAFF_STATS ? getSampleStaffClients(period) : null;
      },
      getStaffAppointments: (period: StatsPeriod) => {
        if (liveStats && (Number(liveStats.total_bookings || 0) > 0 || (liveStats.by_status && Object.keys(liveStats.by_status).length > 0))) {
          const bs = liveStats.by_status || {};
          const completed = Number(bs.completed || 0);
          const cancelled = Number(bs.cancelled || 0) + Number(bs.declined || 0);
          const upcoming = Number(bs.upcoming || 0) + Number(bs.awaiting_arrival || 0) + Number(bs.pending || 0);
          const inProgress = Number(bs.in_progress || 0);
          const total = Number(liveStats.total_bookings || completed + cancelled + upcoming + inProgress);
          const pct = (n: number) => (total > 0 ? Math.round((n / total) * 100) : 0);
          return {
            total,
            trend: { direction: revDiff >= 0 ? 'up' : 'down', percent: `${revPct}%` },
            comparedAppointments: total,
            series: monthlyRows
              .slice()
              .reverse()
              .map((m: any, idx: number) => ({
                key: String(m.month || idx),
                label: String(m.month || idx),
                value: Number(m.bookings ?? m.count ?? 0),
              })),
            statusBreakdown: {
              total,
              completedPercent: pct(completed),
              cancelledPercent: pct(cancelled),
              upfrontPercent: pct(upcoming),
              rescheduledPercent: pct(inProgress),
            },
            busiestDays: Array.isArray(liveStats.busiest_days)
              ? liveStats.busiest_days.map((d: any) => ({
                  day: String(d.day || d.label || ''),
                  count: Number(d.count || 0),
                }))
              : [],
          } as any;
        }
        return DEV_SAMPLE_STAFF_STATS ? getSampleStaffAppointments(period) : null;
      },
      homeSummary: hasLiveRevenue
        ? {
            performanceChangePercent: revPct || 12,
            performanceTimeframe: 'Today',
          }
        : DEV_SAMPLE_STAFF_STATS
        ? {
            performanceChangePercent: 12,
            performanceTimeframe: 'Today',
          }
        : null,
    };
  }, [liveStats]);

  return (
    <StaffStatisticsContext.Provider value={value}>
      {children}
    </StaffStatisticsContext.Provider>
  );
};

export function useStaffStatistics(): StaffStatisticsContextType {
  const context = useContext(StaffStatisticsContext);
  if (!context) {
    // Safe fallback if used outside provider
    return {
      getStaffRevenue: () => null,
      getStaffServices: () => [],
      getStaffServiceRevenue: () => null,
      getStaffClients: () => null,
      getStaffAppointments: () => null,
      homeSummary: null,
    };
  }
  return context;
}
