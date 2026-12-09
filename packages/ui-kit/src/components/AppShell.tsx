import React, { useEffect, useId, useRef, useState } from 'react';
import { Bell, LogOut, Menu, X } from 'lucide-react';
import { cn } from './ActionButton';
import { AVATAR_COLOURS, AVATAR_EMPTY_COLOUR } from './visitor-card-templates';
import { PageHeader } from './PageHeader';

export { PageHeader };

export interface NavItem {
  id: string;
  label: string;
  /** A shorter name for the phone's bottom bar, where space is tight (for example "People" for "People and cards"). */
  shortLabel?: string;
  href: string;
  icon?: React.ReactNode;
  isActive?: boolean;
  /** Shown in the mobile bottom bar (at most 4 items); the rest go under "More". */
  primary?: boolean;
  /** Small orange count, e.g. new leads. */
  badge?: number;
  /** 'secondary' items (Settings, Help) sit below the main five areas, after a divider. */
  group?: 'main' | 'secondary';
}

export interface AppShellProps {
  companyName: string;
  businessId: string;
  userName: string;
  userRole?: string;
  navItems: NavItem[];
  /** Companies this person belongs to; when there is more than one, a switcher appears under the company name. */
  companies?: Array<{ id: string; name: string }>;
  activeCompanyId?: string;
  onSwitchCompany?: (id: string) => void;
  onNavigate?: (id: string) => void;
  onSignOut?: () => void;
  /** Unread notification count for the notification bell badge. */
  notificationCount?: number;
  /** Callback when notification bell is clicked. */
  onNotificationsClick?: () => void;
  /** Extra links in the user menu, above "Sign out" (for example "My profile"). */
  userMenuItems?: Array<{ id: string; label: string; href: string; icon?: React.ReactNode }>;
  /** Terms of Service link target (default: /terms). */
  termsHref?: string;
  /** Privacy Policy link target (default: /privacy). */
  privacyHref?: string;
  /** Kept for compatibility; pages render their own header with PageHeader. */
  pageTitle?: string;
  pageDescription?: string;
  headerActions?: React.ReactNode;
  greeting?: string;
  children: React.ReactNode;
  className?: string;
}

export function greetingFor(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

/** A person keeps the same soft colour, picked from their name (dark text reads on all of them). */
export function avatarColour(name: string): string {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_COLOURS[h % AVATAR_COLOURS.length] as string;
}

export const Avatar: React.FC<{ name: string; size?: 'sm' | 'md' | 'lg' | 'xl'; className?: string }> = ({ name, size = 'md', className }) => (
  <span
    aria-hidden="true"
    className={cn(
      'inline-flex items-center justify-center shrink-0 font-bold text-on-action',
      size === 'sm' && 'w-8 h-8 rounded-lg text-xs',
      size === 'md' && 'w-9 h-9 rounded-[10px] text-xs',
      size === 'lg' && 'w-11 h-11 rounded-xl text-sm',
      size === 'xl' && 'w-14 h-14 rounded-2xl text-base',
      className
    )}
    style={{ backgroundColor: name.trim() ? avatarColour(name) : AVATAR_EMPTY_COLOUR }}
  >
    {name.trim() ? initialsOf(name) : '—'}
  </span>
);

/** The OneBridge mark: an orange tile carrying a straight span with square end nodes. */
export const SpanMark: React.FC<{ className?: string }> = ({ className }) => (
  <span aria-hidden="true" className={cn('inline-flex items-center justify-center w-8 h-8 rounded-lg bg-action shrink-0', className)}>
    <span className="flex items-center w-[18px]">
      <span className="w-1 h-1 bg-on-action" />
      <span className="flex-1 h-[2px] bg-on-action" />
      <span className="w-1 h-1 bg-on-action" />
    </span>
  </span>
);

const NavButton: React.FC<{ item: NavItem; onNavigate?: (id: string) => void }> = ({ item, onNavigate }) => (
  <button
    type="button"
    onClick={() => onNavigate?.(item.id)}
    aria-current={item.isActive ? 'page' : undefined}
    data-testid={`nav-${item.id}`}
    className={cn(
      'w-full flex items-center gap-3 min-h-[42px] px-3 rounded-[10px] text-sm text-left transition-colors duration-150',
      'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
      item.isActive
        ? 'bg-selected text-ink font-bold shadow-[inset_3px_0_0_rgb(var(--action))]'
        : 'text-muted font-semibold hover:text-ink hover:bg-selected'
    )}
  >
    <span className="w-[18px] h-[18px] shrink-0 flex items-center justify-center [&>svg]:w-[18px] [&>svg]:h-[18px]">{item.icon}</span>
    <span className="truncate">{item.label}</span>
    {item.badge ? (
      <span className="ml-auto text-xs font-bold bg-action text-on-action rounded-md px-[7px] py-px tabular-nums">
        <span className="sr-only">, </span>
        {item.badge}
        <span className="sr-only"> new</span>
      </span>
    ) : null}
  </button>
);

/**
 * AppShell: the dashboard frame. Light by default, dark when chosen (D-UI-LIGHT-FIRST).
 * - Desktop: side menu with the company at the top, the five areas with counts, Settings and Help below, you at the bottom.
 * - Mobile: top bar with the company, bottom bar with up to four sections plus "More".
 * Pages render their own header with PageHeader.
 */
export const AppShell: React.FC<AppShellProps> = ({
  companyName,
  businessId,
  userName,
  userRole,
  navItems,
  companies,
  activeCompanyId,
  onSwitchCompany,
  onNavigate,
  onSignOut,
  notificationCount,
  onNotificationsClick,
  userMenuItems,
  termsHref = '/terms',
  privacyHref = '/privacy',
  children,
  className,
}) => {
  const [moreOpen, setMoreOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuId = useId();
  const railMenuRef = useRef<HTMLDivElement>(null);
  const topMenuRef = useRef<HTMLDivElement>(null);

  const mainItems = navItems.filter((n) => n.group !== 'secondary');
  const secondaryItems = navItems.filter((n) => n.group === 'secondary');
  const primary = navItems.filter((n) => n.primary).slice(0, 4);
  const bottomItems = primary.length > 0 ? primary : navItems.slice(0, 4);
  const overflow = navItems.filter((n) => !bottomItems.includes(n));
  const overflowActive = overflow.some((n) => n.isActive);

  useEffect(() => {
    if (!userMenuOpen && !moreOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setUserMenuOpen(false);
        setMoreOpen(false);
      }
    };
    const onClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (!railMenuRef.current?.contains(target) && !topMenuRef.current?.contains(target)) setUserMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onClick);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onClick);
    };
  }, [userMenuOpen, moreOpen]);

  const navigate = (id: string) => {
    setMoreOpen(false);
    onNavigate?.(id);
  };

  const userMenu = (placement: 'rail' | 'top') => (
    <div className="relative" ref={placement === 'rail' ? railMenuRef : topMenuRef}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={userMenuOpen}
        aria-controls={userMenuId}
        onClick={() => setUserMenuOpen((v) => !v)}
        data-testid={placement === 'rail' ? 'user-menu-button' : 'user-menu-button-mobile'}
        className={cn(
          'flex items-center gap-3 rounded-[10px] text-left transition-colors hover:bg-selected',
          placement === 'rail' ? 'w-full p-2' : 'p-1'
        )}
      >
        <Avatar name={userName} />
        {placement === 'rail' ? (
          <span className="min-w-0 leading-tight">
            <span className="block text-sm font-semibold text-ink truncate">{userName}</span>
            {userRole ? <span className="block text-xs text-muted">{userRole}</span> : null}
          </span>
        ) : null}
        <span className="sr-only">Open user menu</span>
      </button>
      {userMenuOpen ? (
        <div
          id={userMenuId}
          role="menu"
          className={cn(
            'absolute z-40 w-60 rounded-xl border border-line bg-surface shadow-overlay p-2',
            placement === 'rail' ? 'left-0 bottom-full mb-2' : 'right-0 top-full mt-2'
          )}
        >
          <div className="px-3 py-2">
            <div className="text-sm font-bold text-ink">{userName}</div>
            <div className="text-xs text-muted">
              {userRole ? `${userRole}, ` : ''}
              {companyName}
            </div>
          </div>
          <div className="h-px bg-line my-1" />
          {userMenuItems?.map((item) => (
            <a
              key={item.id}
              href={item.href}
              role="menuitem"
              data-testid={`user-menu-${item.id}`}
              className="w-full flex items-center gap-2 min-h-[44px] px-3 rounded-lg text-sm font-semibold text-ink hover:bg-selected"
            >
              {item.icon}
              {item.label}
            </a>
          ))}
          {onSignOut ? (
            <button
              type="button"
              role="menuitem"
              onClick={onSignOut}
              data-testid="logout-button"
              className="w-full flex items-center gap-2 min-h-[44px] px-3 rounded-lg text-sm font-semibold text-ink hover:bg-selected"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              Sign out
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );

  return (
    <div className={cn('min-h-screen md:h-screen flex flex-col md:flex-row bg-page text-ink', className)}>
      {/* Desktop rail */}
      <aside className="hidden md:flex flex-col w-60 bg-surface border-r border-line shrink-0 px-3.5 py-5 gap-5" aria-label="Sidebar">
        <div className="flex items-center justify-between px-1.5 font-bold tracking-tight">
          <div className="flex items-center gap-2.5">
            <SpanMark />
            OneBridge Grid
          </div>
          {onNotificationsClick ? (
            <button
              type="button"
              onClick={onNotificationsClick}
              data-testid="notifications-bell"
              aria-label={`Notifications${notificationCount ? `, ${notificationCount} unread` : ''}`}
              className="relative min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-muted hover:text-ink hover:bg-selected transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              <Bell className="w-[18px] h-[18px]" aria-hidden="true" />
              {notificationCount ? (
                <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-action text-on-action text-[10px] leading-4 font-bold text-center">
                  {notificationCount > 99 ? '99+' : notificationCount}
                </span>
              ) : null}
            </button>
          ) : null}
        </div>
        <div className="rounded-xl bg-selected border border-line px-3 py-3">
          <div className="text-sm font-bold text-ink truncate" title={companyName}>
            {companyName}
          </div>
          {businessId ? (
            <div className="font-mono text-xs text-muted mt-0.5 select-all" aria-label={`Business ID ${businessId}`}>
              {businessId}
            </div>
          ) : null}
        </div>
        {companies && companies.length > 1 ? (
          <label className="block -mt-2">
            <span className="sr-only">Switch company</span>
            <select
              value={activeCompanyId}
              onChange={(e) => onSwitchCompany?.(e.target.value)}
              data-testid="company-switcher"
              className="w-full min-h-[44px] px-3 rounded-control bg-surface text-ink text-sm font-semibold border border-line-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <nav aria-label="Main navigation" className="flex-1 overflow-y-auto">
          <ul className="space-y-0.5">
            {mainItems.map((item) => (
              <li key={item.id}>
                <NavButton item={item} onNavigate={navigate} />
              </li>
            ))}
          </ul>
          {secondaryItems.length > 0 ? (
            <ul className="space-y-0.5 mt-3 pt-3 border-t border-line">
              {secondaryItems.map((item) => (
                <li key={item.id}>
                  <NavButton item={item} onNavigate={navigate} />
                </li>
              ))}
            </ul>
          ) : null}
        </nav>
        {userMenu('rail')}
        <div className="pt-2 border-t border-line flex items-center justify-between text-[11px] text-muted px-1" data-testid="app-shell-rail-footer">
          <a href={termsHref} target="_blank" rel="noopener noreferrer" className="hover:text-ink py-1 transition-colors">
            Terms
          </a>
          <span aria-hidden="true">•</span>
          <a href={privacyHref} target="_blank" rel="noopener noreferrer" className="hover:text-ink py-1 transition-colors">
            Privacy
          </a>
          <span aria-hidden="true">•</span>
          <span>v2026-10-27</span>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="md:hidden sticky top-0 z-30 flex items-center justify-between gap-3 px-4 h-14 bg-surface border-b border-line">
        <div className="flex items-center gap-2.5 min-w-0">
          <SpanMark className="w-7 h-7" />
          <span className="font-bold text-sm truncate">{companyName}</span>
        </div>
        <div className="flex items-center gap-1">
          {onNotificationsClick ? (
            <button
              type="button"
              onClick={onNotificationsClick}
              data-testid="notifications-bell-mobile"
              aria-label={`Notifications${notificationCount ? `, ${notificationCount} unread` : ''}`}
              className="relative min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-muted hover:text-ink hover:bg-selected transition-colors"
            >
              <Bell className="w-5 h-5" aria-hidden="true" />
              {notificationCount ? (
                <span className="absolute top-2 right-2 min-w-[16px] h-4 px-1 rounded-full bg-action text-on-action text-[10px] leading-4 font-bold text-center">
                  {notificationCount > 99 ? '99+' : notificationCount}
                </span>
              ) : null}
            </button>
          ) : null}
          {userMenu('top')}
        </div>
      </header>

      {/* Page */}
      <main className="flex-1 min-w-0 md:overflow-y-auto">
        <div className="max-w-[1280px] mx-auto px-4 md:px-8 pt-6 md:pt-8 pb-28 md:pb-10">{children}</div>
      </main>

      {/* Mobile bottom bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-surface border-t border-line grid"
        style={{
          gridTemplateColumns: `repeat(${bottomItems.length + (overflow.length > 0 ? 1 : 0)}, minmax(0, 1fr))`,
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        }}
      >
        {bottomItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => navigate(item.id)}
            aria-current={item.isActive ? 'page' : undefined}
            aria-label={item.shortLabel ? item.label : undefined}
            className={cn(
              'relative flex flex-col items-center justify-center gap-1 min-h-[58px] text-xs font-semibold',
              item.isActive ? 'text-ink' : 'text-muted'
            )}
          >
            {item.isActive ? <span aria-hidden="true" className="absolute top-0 inset-x-5 h-[3px] bg-action" /> : null}
            <span className="relative [&>svg]:w-5 [&>svg]:h-5">
              {item.icon}
              {item.badge ? (
                <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded bg-action text-on-action text-[11px] leading-4 font-bold text-center">
                  {item.badge}
                </span>
              ) : null}
            </span>
            <span className="truncate max-w-full px-1">{item.shortLabel || item.label}</span>
          </button>
        ))}
        {overflow.length > 0 ? (
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            aria-haspopup="dialog"
            className={cn(
              'relative flex flex-col items-center justify-center gap-1 min-h-[58px] text-xs font-semibold',
              overflowActive ? 'text-ink' : 'text-muted'
            )}
          >
            {overflowActive ? <span aria-hidden="true" className="absolute top-0 inset-x-5 h-[3px] bg-action" /> : null}
            <Menu className="w-5 h-5" aria-hidden="true" />
            <span>More</span>
          </button>
        ) : null}
      </nav>

      {moreOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="More sections"
          className="md:hidden fixed inset-0 z-50 flex items-end bg-black/60"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMoreOpen(false);
          }}
        >
          <div className="w-full bg-surface rounded-t-sheet p-4 space-y-1" style={{ paddingBottom: 'max(16px, env(safe-area-inset-bottom, 0px))' }}>
            <div className="flex items-center justify-between pb-2">
              <span className="text-sm font-bold">More</span>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="w-11 h-11 flex items-center justify-center rounded-lg hover:bg-selected"
                aria-label="Close"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            {overflow.map((item) => (
              <NavButton key={item.id} item={item} onNavigate={navigate} />
            ))}
            {onSignOut ? (
              <button
                type="button"
                onClick={onSignOut}
                className="w-full flex items-center gap-3 min-h-[44px] px-3 rounded-[10px] text-sm font-semibold text-muted hover:bg-selected"
              >
                <LogOut className="w-[18px] h-[18px]" aria-hidden="true" />
                Sign out
              </button>
            ) : null}
            <div className="pt-2 border-t border-line flex items-center justify-between text-xs text-muted px-2" data-testid="app-shell-drawer-footer">
              <a href={termsHref} target="_blank" rel="noopener noreferrer" className="hover:text-ink py-1 transition-colors">
                Terms of Service
              </a>
              <span aria-hidden="true">•</span>
              <a href={privacyHref} target="_blank" rel="noopener noreferrer" className="hover:text-ink py-1 transition-colors">
                Privacy Policy
              </a>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
