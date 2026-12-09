'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Bell, CircleUser, CreditCard, FileText, Globe, HelpCircle, Inbox, LayoutGrid, MessageSquare, Settings, Shield, Users } from 'lucide-react';
import { AppShell, Button, SpanMark, type NavItem } from '@onebridge/ui-kit';
import type { BrandKit, Organization } from '@onebridge/api-contracts';
import { apiClient } from '../api-client';
import { useFeatures } from '../flags/useFeatures';
import { OnboardingFlow, enOnboardingLabels, type OnboardingFormData, type OnboardingResult } from '../features/onboarding';
import { AccessRequestsPanel, RequestAccessForm } from '../features/access-requests';
import { SupportAccessPanel } from '../features/support-access/SupportAccessPanel';

export interface UserProfile {
  person?: { id?: string; name?: string; phone?: string; email?: string };
  activeTenant?: { tenantId?: string; id?: string; role?: string; businessId?: string; plan?: 'starter' | 'business' | 'enterprise' };
}

/** What every page inside the company area needs to know about who is signed in and which company they are in. */
export interface AdminContextValue {
  profile: UserProfile;
  tenantId: string;
  role: string;
  isAdmin: boolean;
  isOwner: boolean;
  /** A company website only: no employee cards (the free plan). */
  isWebsiteOnly: boolean;
  plan: 'free' | 'starter' | 'business';
  companyName: string;
  businessId: string;
  displayName: string;
  org: Organization | null;
  setOrg: (org: Organization) => void;
  brandKit: BrandKit | null;
  ownCardName: string;
  leadsEnabled: boolean;
  /** Load the company again, for example after a setting changed. */
  refresh: () => Promise<void>;
}

const AdminContext = createContext<AdminContextValue | null>(null);

export function useAdmin(): AdminContextValue {
  const value = useContext(AdminContext);
  if (!value) throw new Error('useAdmin must be used inside the company area');
  return value;
}

/** Where each area lives. The menu and the old #hash links both use this. */
export const ROUTES = {
  home: '/home',
  people: '/people',
  leads: '/leads',
  website: '/website',
  messages: '/messages?inbox=company',
  mycard: '/my-card',
  settings: '/settings',
  help: '/help',
} as const;

type AreaId = keyof typeof ROUTES;

function areaFor(pathname: string): AreaId {
  if (pathname.startsWith('/people')) return 'people';
  if (pathname.startsWith('/leads')) return 'leads';
  if (pathname.startsWith('/website')) return 'website';
  if (pathname.startsWith('/messages')) return 'messages';
  if (pathname.startsWith('/my-card')) return 'mycard';
  if (pathname.startsWith('/settings') || pathname.startsWith('/dashboard/billing') || pathname.startsWith('/dashboard/nfc')) return 'settings';
  if (pathname.startsWith('/help')) return 'help';
  return 'home';
}

export function AdminFrame({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname() || '/home';
  const features = useFeatures();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [org, setOrg] = useState<Organization | null>(null);
  const [brandKit, setBrandKit] = useState<BrandKit | null>(null);
  const [ownCardName, setOwnCardName] = useState('');
  const [newLeads, setNewLeads] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [loading, setLoading] = useState(true);
  const [onboardingError, setOnboardingError] = useState<string | null>(null);
  const [onboardingBusy, setOnboardingBusy] = useState(false);
  const [takenGstin, setTakenGstin] = useState<string | null>(null);

  const loadProfile = useCallback(async () => {
    // The access token lives in memory only; after a reload, restore it from the httpOnly refresh cookie.
    if (!apiClient.getAccessToken()) {
      await apiClient.silentRefresh();
    }
    // A support view is of one company, whichever the viewed person opened last.
    const support = apiClient.getSupportView();
    if (support) apiClient.setActiveTenantId(support.tenantId);
    const me = (await apiClient.getMe()) as UserProfile;
    const tenantId = support?.tenantId || me.activeTenant?.tenantId || me.activeTenant?.id || '';
    apiClient.setActiveTenantId(tenantId || null);
    setProfile(me);
    apiClient
      .getUnreadNotificationCount()
      .then((res) => setUnreadNotifications(res.count))
      .catch(() => undefined);
    if (!tenantId) return;
    const [organization, kit, seats, cards] = await Promise.all([
      apiClient.getOrganization(tenantId).catch(() => null),
      apiClient.getBrandKit(tenantId).catch(() => null),
      apiClient.listSeats(tenantId, { limit: 100 }).catch(() => null),
      apiClient.listCardSummaries(tenantId).catch(() => []),
    ]);
    setOrg(organization);
    setBrandKit(kit);
    // Sign-in can be by phone, so the person record may have no name: use the name on their own card.
    const ownSeat = seats?.items?.find((s) => s.personId && s.personId === me.person?.id);
    setOwnCardName(cards.find((c) => (c.seatId || c.id) === ownSeat?.id)?.name || '');
    apiClient
      .listLeadsPage({ status: 'new', limit: 100 }, tenantId)
      .then((page) => setNewLeads(page.items.length))
      .catch(() => undefined);
    apiClient
      .listConversations({ folder: 'inbox' }, tenantId)
      .then((page) => setUnreadMessages(page.items.reduce((sum, c) => sum + (c.unreadCount || 0), 0)))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    loadProfile()
      .catch(() => router.push('/login'))
      .finally(() => setLoading(false));
    // Poll the unread notification count every 60 seconds.
    const interval = setInterval(() => {
      apiClient
        .getUnreadNotificationCount()
        .then((res) => setUnreadNotifications(res.count))
        .catch(() => undefined);
    }, 60_000);
    return () => clearInterval(interval);
  }, [loadProfile, router]);

  const handleLogout = async () => {
    await apiClient.logout();
    router.push('/login');
  };

  /** Create the company, set its colours and logo, then make the owner's own card live. */
  const handleOnboardingComplete = async (data: OnboardingFormData): Promise<OnboardingResult | null> => {
    setOnboardingBusy(true);
    setOnboardingError(null);
    try {
      const created = await apiClient.createOrganization({
        name: data.name,
        industry: data.industry.trim() || 'Other',
        size: data.size,
        city: data.city,
        gstin: data.gstin || undefined,
        slug: data.slug || undefined,
        plan: data.plan,
      });
      apiClient.setActiveTenantId(created.id);
      const companyUrl = created.slug ? apiClient.publicCompanyUrl(created.slug) : undefined;

      // Colours and logo are a nicety: a failure here must not lose the company that now exists.
      try {
        await apiClient.updateBrandKit(created.id, {
          brandColours: { band: data.brandColours.primary, accent: data.brandColours.accent, text: data.brandColours.text },
        });
        if (data.logoFile) await apiClient.uploadLogo(created.id, data.logoFile);
      } catch {
        // The owner can set them again in the company settings.
      }

      if (data.plan === 'free' || !data.firstCardName.trim()) return { companyUrl };

      const seat = await apiClient.createSeat(created.id, { title: data.firstCardRole || 'Owner', personId: profile?.person?.id });
      // The cards service creates the draft card from seat.created; fill in the owner's details.
      const card = await apiClient.getCard(seat.id, created.id);
      await apiClient.updateCard(
        card.id,
        {
          sections: card.sections.map((s) =>
            s.type === 'about'
              ? {
                  ...s,
                  content: {
                    ...s.content,
                    name: data.firstCardName,
                    designation: data.firstCardRole,
                    phone: data.firstCardPhone.trim() || profile?.person?.phone,
                    email: data.firstCardEmail.trim() || undefined,
                  },
                }
              : s
          ),
        },
        created.id
      );
      const published = await apiClient.publishCard(card.id, created.id);
      return { companyUrl, cardUrl: published.slug ? apiClient.publicCardUrl(published.slug) : undefined };
    } catch (err) {
      if ((err as { code?: string }).code === 'gstin_taken' && data.gstin) {
        setTakenGstin(data.gstin.trim().toUpperCase());
        return null;
      }
      setOnboardingError(err instanceof Error ? err.message : 'Could not create your company. Try again.');
      return null;
    } finally {
      setOnboardingBusy(false);
    }
  };

  const tenantId = profile?.activeTenant?.tenantId || profile?.activeTenant?.id || '';
  const role = profile?.activeTenant?.role || '';
  const isAdmin = role === 'owner' || role === 'admin';
  const plan = (org?.plan as 'free' | 'starter' | 'business' | undefined) || (profile?.activeTenant?.plan as 'starter' | 'business' | undefined) || 'starter';
  const businessId = org?.businessId || profile?.activeTenant?.businessId || '';
  const companyName = org?.name || 'Your company';
  // The greeting uses the person's name, never their phone number.
  const displayName = profile?.person?.name?.trim() || ownCardName || 'there';
  const leadsEnabled = isAdmin;

  const value = useMemo<AdminContextValue | null>(() => {
    if (!profile) return null;
    return {
      profile,
      tenantId,
      role,
      isAdmin,
      isOwner: role === 'owner',
      isWebsiteOnly: plan === 'free',
      plan,
      companyName,
      businessId,
      displayName,
      org,
      setOrg,
      brandKit,
      ownCardName,
      leadsEnabled,
      refresh: loadProfile,
    };
  }, [profile, tenantId, role, isAdmin, plan, companyName, businessId, displayName, org, brandKit, ownCardName, leadsEnabled, loadProfile]);

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-page p-6" aria-busy="true">
        <div className="flex flex-col items-center gap-3">
          <SpanMark />
          <p className="text-sm text-muted">Loading your company...</p>
        </div>
      </main>
    );
  }

  if (!profile || !value) return null;

  // Nobody here has a company yet: set one up first.
  if (!tenantId) {
    return (
      <main className="min-h-screen bg-page text-ink flex flex-col" data-testid="dashboard-onboarding">
        <header className="flex items-center justify-between px-4 md:px-8 h-16 border-b border-line">
          <div className="flex items-center gap-3">
            <SpanMark />
            <span className="font-bold text-sm">OneBridge Grid</span>
          </div>
          <Button variant="ghost" data-testid="logout-button" onClick={handleLogout}>
            Sign out
          </Button>
        </header>
        <div className="max-w-5xl mx-auto px-4 md:px-8 py-8 w-full">
          {features?.has('network_profiles_directory') ? (
            <a
              href="/profile"
              data-testid="member-only-link"
              className="mb-6 flex items-center justify-between gap-4 rounded-panel border border-line bg-surface p-4 hover:bg-selected"
            >
              <span>
                <span className="block font-bold text-ink">Joining as a professional, not a company?</span>
                <span className="block text-sm text-muted">Create your personal profile. You can add a company later.</span>
              </span>
              <CircleUser className="w-6 h-6 shrink-0 text-muted" aria-hidden="true" />
            </a>
          ) : null}
          {takenGstin ? (
            <RequestAccessForm gstin={takenGstin} suggestedName={profile.person?.name} onBack={() => setTakenGstin(null)} />
          ) : (
            <OnboardingFlow
              labels={enOnboardingLabels}
              isLoading={onboardingBusy}
              error={onboardingError}
              onComplete={handleOnboardingComplete}
              onFinish={() => {
                void loadProfile();
                router.replace('/home');
              }}
            />
          )}
        </div>
        <footer className="mt-auto border-t border-line py-6 text-center text-sm text-muted">
          <div className="flex items-center justify-center gap-4">
            <a href={apiClient.publicPageUrl('/terms')} target="_blank" rel="noreferrer" className="inline-flex min-h-[44px] items-center underline">
              Terms of Service
            </a>
            <span aria-hidden="true">•</span>
            <a href={apiClient.publicPageUrl('/privacy')} target="_blank" rel="noreferrer" className="inline-flex min-h-[44px] items-center underline">
              Privacy Policy
            </a>
          </div>
        </footer>
      </main>
    );
  }

  const active = areaFor(pathname);
  const icon = (node: React.ReactNode) => node as NavItem['icon'];
  const item = (id: AreaId, label: string, node: React.ReactNode, extra: Partial<NavItem> = {}): NavItem => ({
    id,
    label,
    href: ROUTES[id],
    icon: icon(node),
    isActive: active === id,
    primary: true,
    ...extra,
  });

  // The five areas, then Settings and Help. An employee sees a smaller menu; a website-only company has no people or leads.
  const navItems: NavItem[] = isAdmin
    ? value.isWebsiteOnly
      ? [
          item('home', 'Home', <LayoutGrid aria-hidden="true" />),
          item('website', 'Company website', <Globe aria-hidden="true" />, { shortLabel: 'Website' }),
          item('messages', 'Messages', <MessageSquare aria-hidden="true" />, { badge: unreadMessages || undefined }),
        ]
      : [
          item('home', 'Home', <LayoutGrid aria-hidden="true" />),
          item('people', 'People and cards', <Users aria-hidden="true" />, { shortLabel: 'People' }),
          ...(leadsEnabled ? [item('leads', 'Leads', <Inbox aria-hidden="true" />, { badge: newLeads || undefined })] : []),
          item('website', 'Company website', <Globe aria-hidden="true" />, { shortLabel: 'Website' }),
          item('messages', 'Messages', <MessageSquare aria-hidden="true" />, { badge: unreadMessages || undefined }),
        ]
    : [
        item('home', 'Home', <LayoutGrid aria-hidden="true" />),
        item('messages', 'Messages', <MessageSquare aria-hidden="true" />, { badge: unreadMessages || undefined }),
        item('leads', 'My leads', <Inbox aria-hidden="true" />, { badge: newLeads || undefined }),
        item('mycard', 'My card', <CreditCard aria-hidden="true" />),
      ];
  if (isAdmin) navItems.push(item('settings', 'Settings', <Settings aria-hidden="true" />, { group: 'secondary', primary: false }));
  navItems.push(item('help', 'Help', <HelpCircle aria-hidden="true" />, { group: 'secondary', primary: false }));

  return (
    <AdminContext.Provider value={value}>
      <AppShell
        companyName={companyName}
        businessId={businessId}
        userName={displayName}
        userRole={role ? role.charAt(0).toUpperCase() + role.slice(1) : 'Member'}
        navItems={navItems}
        onNavigate={(id) => router.push(ROUTES[id as AreaId] || ROUTES.home)}
        onSignOut={handleLogout}
        termsHref={apiClient.publicPageUrl('/terms')}
        privacyHref={apiClient.publicPageUrl('/privacy')}
        notificationCount={unreadNotifications}
        onNotificationsClick={() => router.push('/notifications')}
        userMenuItems={[
          { id: 'notifications', label: 'Notifications', href: '/notifications', icon: <Bell className="w-4 h-4" aria-hidden="true" /> },
          ...(features?.has('network_profiles_directory')
            ? [{ id: 'profile', label: 'My profile', href: '/profile', icon: <CircleUser className="w-4 h-4" aria-hidden="true" /> }]
            : []),
          { id: 'appearance', label: 'Light or dark', href: '/settings/appearance', icon: <Settings className="w-4 h-4" aria-hidden="true" /> },
          { id: 'terms', label: 'Terms of Service', href: apiClient.publicPageUrl('/terms'), icon: <FileText className="w-4 h-4" aria-hidden="true" /> },
          { id: 'privacy', label: 'Privacy Policy', href: apiClient.publicPageUrl('/privacy'), icon: <Shield className="w-4 h-4" aria-hidden="true" /> },
        ]}
      >
        <div data-testid="dashboard-container">
          {/* Stable hooks for end-to-end tests; hidden from everyone (no IDs reach screen readers). */}
          <div hidden>
            <span data-testid="welcome-header">Welcome, {displayName}</span>
            <span data-testid="active-role">Your role: {role}</span>
          </div>

          {isAdmin && !apiClient.getSupportView() ? <SupportAccessPanel tenantId={tenantId} /> : null}
          {role === 'owner' ? <AccessRequestsPanel tenantId={tenantId} /> : null}

          {children}
        </div>
      </AppShell>
    </AdminContext.Provider>
  );
}
