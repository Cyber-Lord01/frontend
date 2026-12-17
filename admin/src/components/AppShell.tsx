import React, { useEffect, useRef, useState } from 'react';
import {
  AdminUser,
  changeOwnPassword,
  DateRangeDays,
  isMainAdminUser,
  RoleFilter,
} from '../api/adminApi';
import { ModalDialog } from './ModalDialog';

export type AdminRoute =
  | 'overview'
  | 'messages'
  | 'funnels'
  | 'features'
  | 'payments'
  | 'bookings'
  | 'marketplace'
  | 'users'
  | 'salons'
  | 'moderation'
  | 'system'
  | 'audit'
  | 'admins';

interface NavItem {
  id: AdminRoute;
  label: string;
  icon: string;
  mainAdminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: 'dashboard' },
  { id: 'messages', label: 'Messages', icon: 'forum' },
  { id: 'funnels', label: 'Funnels & Drop-off', icon: 'filter_alt' },
  { id: 'features', label: 'Feature Usage', icon: 'bar_chart' },
  { id: 'payments', label: 'Payments & Payouts', icon: 'payments' },
  { id: 'bookings', label: 'Bookings Explorer', icon: 'calendar_month' },
  { id: 'marketplace', label: 'Marketplace Health', icon: 'storefront' },
  { id: 'users', label: 'Users', icon: 'group' },
  { id: 'salons', label: 'Salons', icon: 'store' },
  { id: 'moderation', label: 'Moderation & Reports', icon: 'flag' },
  { id: 'system', label: 'System Health', icon: 'dns' },
  { id: 'audit', label: 'Audit Log', icon: 'history' },
  { id: 'admins', label: 'Admin Access', icon: 'admin_panel_settings', mainAdminOnly: true },
];

interface AppShellProps {
  activeRoute: AdminRoute;
  onNavigate: (route: AdminRoute) => void;
  title: string;
  subtitle: string;
  user: AdminUser;
  onLogout: () => void;
  pendingReportsCount: number;
  lastSyncedLabel: string;
  isRefreshing: boolean;
  onManualRefresh: () => void;
  showRoleFilter?: boolean;
  roleFilter?: RoleFilter;
  onRoleFilterChange?: (role: RoleFilter) => void;
  showDateRange?: boolean;
  days?: DateRangeDays;
  onDaysChange?: (days: DateRangeDays) => void;
  onExportCsv?: () => void;
  unreadMessagesCount?: number;
  onOpenReplies?: () => void;
  headerRightExtra?: React.ReactNode;
  children: React.ReactNode;
}

export function AppShell({
  activeRoute,
  onNavigate,
  title,
  subtitle,
  user,
  onLogout,
  pendingReportsCount,
  lastSyncedLabel,
  isRefreshing,
  onManualRefresh,
  showRoleFilter = true,
  roleFilter = 'all',
  onRoleFilterChange,
  showDateRange = true,
  days = 30,
  onDaysChange,
  onExportCsv,
  unreadMessagesCount = 0,
  onOpenReplies,
  headerRightExtra,
  children,
}: AppShellProps) {
  const [dateMenuOpen, setDateMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Change own password modal state
  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [showPws, setShowPws] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMessage, setPwMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const dateMenuRef = useRef<HTMLDivElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  // Close dropdown menus on outside click or Escape
  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (dateMenuOpen && dateMenuRef.current && !dateMenuRef.current.contains(target)) {
        setDateMenuOpen(false);
      }
      if (profileMenuOpen && profileMenuRef.current && !profileMenuRef.current.contains(target)) {
        setProfileMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDateMenuOpen(false);
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [dateMenuOpen, profileMenuOpen]);

  const handlePasswordSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPwSaving(true);
    setPwMessage(null);
    try {
      await changeOwnPassword(currentPw, newPw);
      setPwMessage({ type: 'ok', text: 'Your password has been updated successfully.' });
      setCurrentPw('');
      setNewPw('');
    } catch (err) {
      setPwMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to update password',
      });
    } finally {
      setPwSaving(false);
    }
  };

  const initials = (user.name || user.email || 'TA')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const roleTabs: Array<{ id: RoleFilter; label: string }> = [
    { id: 'all', label: 'All Roles' },
    { id: 'client', label: 'Clients' },
    { id: 'business', label: 'Business Owners' },
    { id: 'staff', label: 'Staff' },
  ];

  const sidebarContent = (
    <div className="w-60 shrink-0 bg-surface border-r border-outline min-h-screen flex flex-col justify-between p-lg">
      <div className="flex flex-col gap-2xl">
        {/* Brand Header */}
        <div className="flex items-center justify-between px-sm pt-xs">
          <div className="flex items-center gap-sm">
            <img
              src="/trend-logo.png"
              alt="TREND"
              className="w-7 h-7 rounded-full object-cover shrink-0"
            />
            <span className="font-display text-headline-lg tracking-tight text-primary font-bold">
              TREND
            </span>
            <span className="inline-flex items-center px-sm py-xs rounded-full bg-surface-muted text-on-surface-variant font-label text-label-sm">
              Admin Console
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="lg:hidden w-8 h-8 rounded-full hover:bg-surface-muted flex items-center justify-center text-on-surface-variant"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        {/* Navigation */}
        <nav aria-label="Primary" className="flex flex-col gap-xs">
          {NAV_ITEMS.filter((item) => !item.mainAdminOnly || isMainAdminUser(user)).map((item) => {
            const isActive = activeRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => {
                  onNavigate(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left flex items-center justify-between gap-xs px-md py-md rounded-full font-label text-label-md transition-colors duration-state-change ease-state-change ${
                  isActive
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-variant hover:bg-surface-muted hover:text-on-surface'
                }`}
              >
                <span className="flex items-center gap-sm min-w-0">
                  <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
                    {item.icon}
                  </span>
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'messages' && unreadMessagesCount > 0 ? (
                  <span
                    role="status"
                    className="inline-flex items-center justify-center min-w-[20px] h-5 px-xs rounded-full bg-error text-on-error font-label text-label-sm tabular-nums shrink-0"
                  >
                    {unreadMessagesCount > 99 ? '99+' : unreadMessagesCount}
                  </span>
                ) : item.id === 'moderation' && pendingReportsCount > 0 ? (
                  <span
                    role="status"
                    className="inline-flex items-center justify-center min-w-[20px] h-5 px-xs rounded-full bg-error text-on-error font-label text-label-sm tabular-nums shrink-0"
                  >
                    {pendingReportsCount}
                  </span>
                ) : item.mainAdminOnly ? (
                  <span
                    className={`inline-flex items-center px-1.5 py-0.5 rounded-full font-label text-[10px] shrink-0 ${
                      isActive
                        ? 'bg-white/15 text-on-primary'
                        : 'bg-primary-tint text-on-primary-tint'
                    }`}
                  >
                    Main
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Status Widget */}
      <div className="flex flex-col gap-sm pt-lg">
        <div className="p-md rounded-md bg-surface-subtle border border-outline flex items-center gap-sm">
          <span className="relative flex h-2.5 w-2.5 shrink-0 items-center justify-center">
            <span className="pulse-ring absolute inline-flex h-full w-full rounded-full bg-success opacity-60" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-success" />
          </span>
          <div className="flex flex-col min-w-0">
            <span className="font-label text-label-sm text-on-surface tabular-nums leading-tight">
              API &amp; Workers Operational
            </span>
            <span className="font-body text-[11px] text-on-surface-variant tabular-nums">
              {isRefreshing ? 'Syncing…' : `Synced ${lastSyncedLabel}`}
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-background text-on-background">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block sticky top-0 h-screen overflow-y-auto shrink-0">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Backdrop */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-primary/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full overflow-y-auto">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header Bar */}
        <header className="px-lg lg:px-2xl py-xl border-b border-outline bg-surface flex flex-wrap items-center justify-between gap-lg sticky top-0 z-20">
          <div className="flex items-center gap-md min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden w-9 h-9 rounded-full bg-surface-subtle border border-outline flex items-center justify-center text-on-surface shrink-0"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                menu
              </span>
            </button>
            <div className="min-w-0">
              <h1 className="font-headline text-headline-lg text-on-surface truncate">{title}</h1>
              <p className="font-body text-body-md text-on-surface-variant">{subtitle}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-md">
            {headerRightExtra}

            {/* Segmented Role Filter Pill */}
            {showRoleFilter && onRoleFilterChange && (
              <div
                role="tablist"
                aria-label="Role filter"
                className="inline-flex flex-wrap items-center p-xs rounded-full bg-surface-subtle border border-outline gap-xs"
              >
                {roleTabs.map((tab) => {
                  const selected = roleFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      role="tab"
                      type="button"
                      aria-selected={selected}
                      onClick={() => onRoleFilterChange(tab.id)}
                      className={`px-md py-xs rounded-full font-label text-label-md transition-colors duration-state-change ease-state-change ${
                        selected
                          ? 'bg-primary text-on-primary'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Date Range Dropdown */}
            {showDateRange && onDaysChange && (
              <div className="relative" ref={dateMenuRef}>
                <button
                  type="button"
                  aria-expanded={dateMenuOpen}
                  aria-haspopup="listbox"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    setDateMenuOpen((v) => !v);
                  }}
                  className="inline-flex items-center gap-sm px-lg py-sm rounded-full bg-surface text-on-surface border border-outline font-label text-label-md hover:bg-surface-muted transition-colors duration-state-change ease-state-change"
                >
                  <span
                    className="material-symbols-outlined text-[16px] text-on-surface-variant"
                    aria-hidden="true"
                  >
                    calendar_today
                  </span>
                  <span>Last {days} Days</span>
                  <span
                    className="material-symbols-outlined text-[16px] text-on-surface-variant"
                    aria-hidden="true"
                  >
                    expand_more
                  </span>
                </button>
                {dateMenuOpen && (
                  <div
                    role="listbox"
                    className="absolute right-0 mt-xs w-44 rounded-md bg-surface border border-outline shadow-[0_8px_24px_rgba(0,8,20,0.08)] py-xs z-30"
                  >
                    {([7, 30, 90] as DateRangeDays[]).map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        role="option"
                        aria-selected={days === opt}
                        onClick={() => {
                          onDaysChange(opt);
                          setDateMenuOpen(false);
                        }}
                        className={`w-full text-left px-lg py-sm font-body text-body-md hover:bg-surface-subtle ${
                          days === opt
                            ? 'font-semibold text-primary bg-surface-subtle'
                            : 'text-on-surface'
                        }`}
                      >
                        Last {opt} Days
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Manual Refresh Button */}
            <button
              type="button"
              onClick={onManualRefresh}
              title="Refresh live data (auto-refreshes every 30s)"
              className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface text-on-surface border border-outline hover:bg-surface-muted transition-colors"
            >
              <span
                className={`material-symbols-outlined text-[18px] text-on-surface-variant ${
                  isRefreshing ? 'animate-spin' : ''
                }`}
                aria-hidden="true"
              >
                refresh
              </span>
            </button>

            {/* Support Replies Quick Drawer Button */}
            {onOpenReplies && (
              <button
                type="button"
                onClick={onOpenReplies}
                aria-label={
                  unreadMessagesCount > 0
                    ? `TREND Support Replies (${unreadMessagesCount} unread)`
                    : 'TREND Support Replies'
                }
                title="TREND Support Replies"
                className="relative inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface text-on-surface border border-outline hover:bg-surface-muted transition-colors"
              >
                <span
                  className="material-symbols-outlined text-[18px] text-on-surface-variant"
                  aria-hidden="true"
                >
                  forum
                </span>
                {unreadMessagesCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-error text-on-error font-label text-[10px] leading-none flex items-center justify-center tabular-nums">
                    {unreadMessagesCount > 99 ? '99+' : unreadMessagesCount}
                  </span>
                )}
              </button>
            )}

            {/* Export CSV Button */}
            {onExportCsv && (
              <button
                type="button"
                onClick={onExportCsv}
                className="inline-flex items-center justify-center gap-sm px-lg py-sm rounded-full bg-surface text-on-surface border border-outline font-label text-label-md hover:bg-surface-muted transition-colors duration-state-change ease-state-change"
              >
                <span
                  className="material-symbols-outlined text-[16px] text-on-surface-variant"
                  aria-hidden="true"
                >
                  download
                </span>
                <span>Export CSV</span>
              </button>
            )}

            {/* Admin Avatar & Profile Menu */}
            <div className="relative" ref={profileMenuRef}>
              <button
                type="button"
                onClick={() => {
                  setDateMenuOpen(false);
                  setProfileMenuOpen((v) => !v);
                }}
                aria-expanded={profileMenuOpen}
                aria-label="Admin profile menu"
                title={user.email}
                className="w-9 h-9 rounded-full bg-primary text-on-primary flex items-center justify-center font-label text-label-md select-none hover:opacity-90 transition-opacity"
              >
                {initials}
              </button>
              {profileMenuOpen && (
                <div className="absolute right-0 mt-xs w-60 rounded-md bg-surface border border-outline shadow-[0_8px_24px_rgba(0,8,20,0.08)] p-md z-30 flex flex-col gap-sm">
                  <div className="pb-sm border-b border-outline">
                    <p className="font-label text-label-md text-on-surface truncate">{user.name}</p>
                    <p className="font-body text-body-sm text-on-surface-variant truncate">
                      {user.email}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      setPwMessage(null);
                      setCurrentPw('');
                      setNewPw('');
                      setPwModalOpen(true);
                    }}
                    className="w-full flex items-center justify-center gap-xs px-md py-sm rounded-full bg-surface-subtle border border-outline text-on-surface font-label text-label-sm hover:bg-surface-muted transition-colors"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      key
                    </span>
                    <span>Change Password</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onLogout();
                    }}
                    className="w-full flex items-center justify-center gap-xs px-md py-sm rounded-full bg-error-container text-on-error-container font-label text-label-sm hover:opacity-90 transition-opacity"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      logout
                    </span>
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Dashboard Canvas */}
        <main className="p-lg lg:p-2xl flex flex-col gap-xl">{children}</main>
      </div>

      {/* CHANGE MY PASSWORD MODAL */}
      <ModalDialog
        open={pwModalOpen}
        onClose={() => setPwModalOpen(false)}
        title="Change My Password"
        subtitle={user.email}
      >
        <form onSubmit={handlePasswordSubmit} className="flex flex-col gap-lg">
          {pwMessage && (
            <div
              role="status"
              className={`px-md py-sm rounded-md font-label text-label-sm ${
                pwMessage.type === 'ok'
                  ? 'bg-success-container text-on-success-container'
                  : 'bg-error-container text-on-error-container'
              }`}
            >
              {pwMessage.text}
            </div>
          )}

          <div className="flex flex-col gap-xs">
            <label htmlFor="self-current-pw" className="font-label text-label-md text-on-surface">
              Current Password
            </label>
            <input
              id="self-current-pw"
              type={showPws ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={currentPw}
              onChange={(e) => setCurrentPw(e.target.value)}
              className="w-full px-lg py-sm rounded-md bg-surface-subtle border border-outline font-body text-body-md text-on-surface focus:border-primary focus:ring-0"
            />
          </div>

          <div className="flex flex-col gap-xs">
            <div className="flex items-center justify-between">
              <label htmlFor="self-new-pw" className="font-label text-label-md text-on-surface">
                New Password (min 6 characters)
              </label>
              <button
                type="button"
                onClick={() => setShowPws((v) => !v)}
                className="font-label text-label-sm text-on-surface-variant hover:text-primary"
              >
                {showPws ? 'Hide' : 'Show'}
              </button>
            </div>
            <input
              id="self-new-pw"
              type={showPws ? 'text' : 'password'}
              autoComplete="new-password"
              minLength={6}
              required
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
              className="w-full px-lg py-sm rounded-md bg-surface-subtle border border-outline font-body text-body-md text-on-surface focus:border-primary focus:ring-0"
            />
          </div>

          <div className="flex items-center justify-end gap-sm pt-md border-t border-outline">
            <button
              type="button"
              onClick={() => setPwModalOpen(false)}
              className="px-lg py-sm rounded-full border border-outline bg-surface text-on-surface font-label text-label-md hover:bg-surface-muted"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={pwSaving}
              className="px-xl py-sm rounded-full bg-primary text-on-primary font-label text-label-md hover:opacity-90 disabled:opacity-50"
            >
              {pwSaving ? 'Updating…' : 'Update Password'}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
