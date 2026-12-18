import React, { useState } from 'react';
import {
  BookingRow,
  BookingsResponse,
  cancelBookingAdmin,
  formatNaira,
  formatShortDate,
} from '../api/adminApi';
import { ChatTargetHint } from '../components/ChatDrawer';
import { ModalDialog } from '../components/ModalDialog';

interface BookingsPageProps {
  data: BookingsResponse | null;
  loading: boolean;
  statusFilter: string;
  onStatusFilterChange: (s: string) => void;
  onRefresh: () => void;
  onMessagePeer: (target: ChatTargetHint) => void;
}

const STATUS_TABS = [
  { id: 'all', label: 'All' },
  { id: 'pending', label: 'Pending' },
  { id: 'upcoming', label: 'Upcoming (Upfront)' },
  { id: 'awaiting_arrival', label: 'Awaiting Arrival' },
  { id: 'in_progress', label: 'In Progress (Client Began)' },
  { id: 'completed', label: 'Completed (Staff)' },
  { id: 'cancelled', label: 'Cancelled' },
];

export function BookingsPage({
  data,
  loading,
  statusFilter,
  onStatusFilterChange,
  onRefresh,
  onMessagePeer,
}: BookingsPageProps) {
  const [cancelTarget, setCancelTarget] = useState<BookingRow | null>(null);
  const [reason, setReason] = useState('Cancelled by TREND Admin');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const summary = data?.summary || {
    total: 0,
    pending: 0,
    upcoming: 0,
    in_progress: 0,
    completed: 0,
    cancelled: 0,
  };
  const items = data?.items || [];
  const redFlagged: Array<{
    business_id: string;
    salon_name: string;
    city?: string;
    owner_id?: string;
    owner_name?: string;
    owner_phone?: string;
    owner_email?: string;
    cancel_count: number;
  }> = ((data as any)?.red_flagged_businesses || []);

  const handleConfirmCancel = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!cancelTarget) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      await cancelBookingAdmin(cancelTarget.id, reason.trim() || 'Cancelled by TREND Admin');
      setFeedback({ type: 'ok', text: `Booking ${cancelTarget.id.slice(0, 8)} cancelled.` });
      setCancelTarget(null);
      onRefresh();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to cancel booking',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const statusPill = (st: string) => {
    if (st === 'completed') return 'bg-success-container text-on-success-container';
    if (st === 'cancelled') return 'bg-error-container text-on-error-container';
    if (st === 'pending') return 'bg-warning-container text-on-warning-container';
    return 'bg-primary-tint text-on-primary-tint';
  };

  return (
    <>
      {feedback && (
        <div
          role="status"
          className={`px-lg py-md rounded-md font-label text-label-md flex items-center justify-between gap-md ${
            feedback.type === 'ok'
              ? 'bg-success-container text-on-success-container'
              : 'bg-error-container text-on-error-container'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss notification"
            className="text-current opacity-75 hover:opacity-100"
          >
            ✕
          </button>
        </div>
      )}

      {/* RED-FLAGGED SALONS (3+ CANCELLATIONS — FINE MONITORING) */}
      {redFlagged.length > 0 && (
        <section className="bg-error-container/40 border border-error/30 rounded-card p-lg flex flex-col gap-md">
          <div className="flex items-center justify-between flex-wrap gap-sm">
            <div>
              <h2 className="font-title text-title-md text-on-error-container font-semibold">
                🚩 Red-Flagged Salons (3+ Cancellations — Fine Monitor)
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Salons that have cancelled or declined 3 or more appointments. Monitor manually and collect applicable cancellation fines.
              </p>
            </div>
            <span className="px-md py-xs rounded-full bg-error text-white font-label text-label-sm">
              {redFlagged.length} Flagged
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-md">
            {redFlagged.map((rf) => (
              <div
                key={rf.business_id}
                className="bg-surface border border-error/25 rounded-md p-md flex flex-col gap-xs"
              >
                <div className="flex items-center justify-between gap-sm">
                  <span className="font-title text-title-sm text-on-surface font-semibold truncate">
                    {rf.salon_name}
                  </span>
                  <span className="px-sm py-0.5 rounded-full bg-error-container text-on-error-container font-label text-label-sm shrink-0">
                    {rf.cancel_count}× cancelled
                  </span>
                </div>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Owner: <strong className="text-on-surface">{rf.owner_name || 'N/A'}</strong>
                  {rf.city ? ` • ${rf.city}` : ''}
                </p>
                <p className="font-body text-body-sm text-on-surface-variant">
                  {rf.owner_phone || rf.owner_email || 'No contact info'}
                </p>
                {rf.owner_id && (
                  <button
                    type="button"
                    onClick={() =>
                      onMessagePeer({
                        peerId: rf.owner_id!,
                        name: rf.owner_name || rf.salon_name,
                        role: 'business',
                      })
                    }
                    className="mt-xs self-start px-md py-xs rounded-pill bg-primary text-on-primary font-label text-label-sm hover:opacity-90"
                  >
                    Message Owner
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* KPI ROW */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5 gap-lg items-stretch">
        <article className="bg-surface border border-outline rounded-card p-lg shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-sm">
          <span className="font-label text-label-sm text-on-surface-variant">Total Bookings</span>
          <p className="font-kpi text-kpi-lg text-on-surface tabular-nums">{summary.total}</p>
          <p className="font-body text-body-sm text-on-surface-variant">All-time platform bookings</p>
        </article>
        <article className="bg-surface border border-outline rounded-card p-lg shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-sm">
          <span className="font-label text-label-sm text-on-surface-variant">Pending</span>
          <p className="font-kpi text-kpi-lg text-on-surface tabular-nums">{summary.pending}</p>
          <p className="font-body text-body-sm text-on-surface-variant">Awaiting salon acceptance</p>
        </article>
        <article className="bg-surface border border-outline rounded-card p-lg shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-sm">
          <span className="font-label text-label-sm text-on-surface-variant">Upcoming / Active</span>
          <p className="font-kpi text-kpi-lg text-on-surface tabular-nums">
            {summary.upcoming + summary.in_progress}
          </p>
          <p className="font-body text-body-sm text-on-surface-variant">
            {summary.in_progress} in progress now
          </p>
        </article>
        <article className="bg-surface border border-outline rounded-card p-lg shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-sm">
          <span className="font-label text-label-sm text-on-surface-variant">Completed</span>
          <p className="font-kpi text-kpi-lg text-success tabular-nums">{summary.completed}</p>
          <p className="font-body text-body-sm text-on-surface-variant">Fulfilled appointments</p>
        </article>
        <article className="bg-surface border border-outline rounded-card p-lg shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-sm">
          <span className="font-label text-label-sm text-on-surface-variant">Cancelled</span>
          <p className="font-kpi text-kpi-lg text-error tabular-nums">{summary.cancelled}</p>
          <p className="font-body text-body-sm text-on-surface-variant">Cancelled requests</p>
        </article>
      </section>

      {/* TABLE CARD */}
      <section>
        <article className="bg-surface border border-outline rounded-card p-2xl shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col gap-lg">
          <header className="flex flex-wrap items-center justify-between gap-md pb-md border-b border-outline">
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">
                Platform Bookings Explorer
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Inspect every appointment across clients, salons, and staff or force-cancel stuck bookings
              </p>
            </div>
            <div
              role="tablist"
              aria-label="Booking status filter"
              className="inline-flex flex-wrap items-center p-xs rounded-full bg-surface-subtle border border-outline gap-xs"
            >
              {STATUS_TABS.map((t) => (
                <button
                  key={t.id}
                  role="tab"
                  type="button"
                  aria-selected={statusFilter === t.id}
                  onClick={() => onStatusFilterChange(t.id)}
                  className={`px-md py-xs rounded-full font-label text-label-sm transition-colors ${
                    statusFilter === t.id
                      ? 'bg-primary text-on-primary'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </header>

          <div tabIndex={0} role="region" aria-label="Bookings table" className="table-scroll-region">
            <table className="w-full min-w-[1120px] text-left border-collapse">
              <thead>
                <tr className="border-b border-outline">
                  <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                    Scheduled
                  </th>
                  <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                    Client
                  </th>
                  <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                    Salon &amp; Service
                  </th>
                  <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                    Staff
                  </th>
                  <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase text-right">
                    Price
                  </th>
                  <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                    Status
                  </th>
                  <th className="pb-md font-label text-label-sm text-on-surface-variant uppercase text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline font-body text-body-md">
                {loading && items.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-xl text-on-surface-variant">
                      Loading bookings…
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-xl text-on-surface-variant">
                      No bookings match this filter.
                    </td>
                  </tr>
                ) : (
                  items.map((bk) => (
                    <tr key={bk.id}>
                      <td className="py-md pr-md whitespace-nowrap">
                        <div className="flex flex-col tabular-nums">
                          <span className="font-label text-label-md text-on-surface">
                            {bk.date} • {bk.start_time}
                          </span>
                          <span className="text-body-sm text-on-surface-variant">
                            Created {formatShortDate(bk.created_at)}
                          </span>
                        </div>
                      </td>
                      <td className="py-md pr-md">
                        <div className="flex items-center gap-xs">
                          <div className="flex flex-col min-w-0">
                            <span className="font-medium text-on-surface">
                              {bk.client_name || 'Removed Client'}
                            </span>
                            <span className="text-body-sm text-on-surface-variant tabular-nums">
                              {bk.client_phone || bk.client_email || '—'}
                            </span>
                          </div>
                          {bk.client_id && bk.client_name && (
                            <button
                              type="button"
                              onClick={() =>
                                onMessagePeer({
                                  id: bk.client_id!,
                                  name: bk.client_name!,
                                  role: 'client',
                                })
                              }
                              title={`Message ${bk.client_name}`}
                              aria-label={`Message client ${bk.client_name}`}
                              className="w-7 h-7 rounded-full border border-outline bg-surface-subtle hover:bg-surface-muted flex items-center justify-center text-on-surface-variant hover:text-on-surface shrink-0 transition-colors"
                            >
                              <span className="material-symbols-outlined text-[14px]">chat_bubble</span>
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="py-md pr-md">
                        <div className="flex items-center gap-xs">
                          <div className="flex flex-col min-w-0">
                            <span className="font-medium text-on-surface">
                              {bk.salon_name || 'Removed Salon'}
                            </span>
                            <span className="text-body-sm text-on-surface-variant">
                              {bk.service_name || 'Service'} ({bk.appointment_type.replace('_', ' ')})
                            </span>
                          </div>
                          {(bk.salon_owner_id || bk.business_id) && bk.salon_name && (
                            <button
                              type="button"
                              onClick={() =>
                                onMessagePeer({
                                  id: bk.salon_owner_id || bk.business_id!,
                                  name: bk.salon_name!,
                                  role: 'business',
                                })
                              }
                              title={`Message ${bk.salon_name}`}
                              aria-label={`Message salon ${bk.salon_name}`}
                              className="w-7 h-7 rounded-full border border-outline bg-surface-subtle hover:bg-surface-muted flex items-center justify-center text-on-surface-variant hover:text-on-surface shrink-0 transition-colors"
                            >
                              <span className="material-symbols-outlined text-[14px]">chat_bubble</span>
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="py-md pr-md text-on-surface-variant">
                        {bk.staff_name || 'Any Available'}
                      </td>
                      <td className="py-md pr-md text-right font-label text-label-md text-on-surface tabular-nums">
                        {formatNaira(bk.price)}
                      </td>
                      <td className="py-md pr-md">
                        <span
                          className={`inline-flex items-center px-sm py-xs rounded-full font-label text-label-sm capitalize ${statusPill(
                            bk.status
                          )}`}
                        >
                          {bk.status.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-md text-right whitespace-nowrap">
                        {bk.status !== 'cancelled' && bk.status !== 'completed' ? (
                          <button
                            type="button"
                            onClick={() => {
                              setCancelTarget(bk);
                              setReason('Cancelled by TREND Admin');
                            }}
                            className="px-md py-xs rounded-full bg-error-container text-on-error-container font-label text-label-sm hover:opacity-90"
                          >
                            Force Cancel
                          </button>
                        ) : (
                          <span className="font-label text-label-sm text-on-surface-variant">—</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </article>
      </section>

      {/* FORCE CANCEL DIALOG */}
      <ModalDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title="Force Cancel Booking?"
        subtitle={
          cancelTarget
            ? `${cancelTarget.service_name || 'Booking'} at ${cancelTarget.salon_name || 'Salon'} (${cancelTarget.date})`
            : undefined
        }
      >
        <form onSubmit={handleConfirmCancel} className="flex flex-col gap-lg">
          <div className="flex flex-col gap-xs">
            <label htmlFor="cancel-reason" className="font-label text-label-md text-on-surface">
              Cancellation Reason (sent to client)
            </label>
            <input
              id="cancel-reason"
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-lg py-sm rounded-md bg-surface-subtle border border-outline font-body text-body-md text-on-surface focus:border-primary focus:ring-0"
            />
          </div>
          <div className="flex items-center justify-end gap-sm pt-md border-t border-outline">
            <button
              type="button"
              autoFocus
              onClick={() => setCancelTarget(null)}
              className="px-lg py-sm rounded-full border border-outline bg-surface text-on-surface font-label text-label-md hover:bg-surface-muted"
            >
              Keep Booking
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-xl py-sm rounded-full bg-error text-on-error font-label text-label-md hover:opacity-90 disabled:opacity-50"
            >
              {submitting ? 'Cancelling…' : 'Confirm Cancel'}
            </button>
          </div>
        </form>
      </ModalDialog>
    </>
  );
}
