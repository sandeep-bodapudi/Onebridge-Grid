'use client';

import React, { useState } from 'react';
import {
  AppShell,
  Avatar,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  FormField,
  IconButton,
  Input,
  PageHeader,
  SegmentedControl,
  Select,
  Skeleton,
  SlideOverPanel,
  SpanCard,
  StatTile,
  StatusChip,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  Textarea,
  Toast,
  TrendBars,
  VerifiedBadge,
  useTheme,
} from '@onebridge/ui-kit';
import { Plus } from 'lucide-react';

const NAV = [
  { id: 'home', label: 'Home', href: '/', isActive: true, primary: true },
  { id: 'people', label: 'People and cards', href: '/people', primary: true },
  { id: 'leads', label: 'Leads', href: '/leads', badge: 3, primary: true },
  { id: 'site', label: 'Company website', href: '/site' },
  { id: 'messages', label: 'Messages', href: '/messages', primary: true },
  { id: 'settings', label: 'Settings', href: '/settings', group: 'secondary' as const },
  { id: 'help', label: 'Help', href: '/help', group: 'secondary' as const },
];

const TREND = [
  { date: '2026-12-01', primary: 4, secondary: 1 },
  { date: '2026-12-02', primary: 7, secondary: 2 },
  { date: '2026-12-03', primary: 5, secondary: 3 },
  { date: '2026-12-04', primary: 9, secondary: 4 },
];

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={title} className="rounded-panel border border-line bg-surface p-5 space-y-3">
      <h2 className="text-base font-bold text-ink">{title}</h2>
      {children}
    </div>
  );
}

/** Every shared component in every look and state. Shown at /dev/components while developing. */
export function ComponentGallery() {
  const { choice, setChoice } = useTheme();
  const [tab, setTab] = useState('new');
  const [segment, setSegment] = useState('list');
  const [panelOpen, setPanelOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  return (
    <div className="min-h-screen bg-page text-ink p-4 md:p-8 max-w-5xl mx-auto space-y-6">
      <section aria-label="Component gallery" className="space-y-6">
      <PageHeader
        title="Component gallery"
        subtitle="Every shared component, in the light and dark looks."
        actions={
          <SegmentedControl
            name="gallery-theme"
            value={choice === 'dark' ? 'dark' : 'light'}
            onChange={(v) => setChoice(v === 'dark' ? 'dark' : 'light')}
            options={[
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
            ]}
          />
        }
      />

      <Block title="Buttons">
        <div className="flex flex-wrap gap-3">
          <Button>
            <Plus className="w-4 h-4 mr-1.5" aria-hidden="true" />
            Share your card
          </Button>
          <Button variant="secondary">Add person</Button>
          <Button variant="quiet">Cancel</Button>
          <Button variant="danger">Remove person</Button>
          <Button isLoading>Saving</Button>
          <Button disabled>Not available</Button>
          <IconButton label="Add person" variant="secondary">
            <Plus className="w-5 h-5" aria-hidden="true" />
          </IconButton>
        </div>
      </Block>

      <Block title="Form fields">
        <div className="grid gap-4 md:grid-cols-2">
          <FormField id="g-name" label="Company name" required hint="As it appears on your card">
            {(p) => <Input {...p} />}
          </FormField>
          <FormField id="g-phone" label="Phone number" error="Enter a 10 digit phone number">
            {(p) => <Input {...p} defaultValue="98765" />}
          </FormField>
          <FormField id="g-city" label="City">
            {(p) => <Select {...p} options={[{ value: 'hyd', label: 'Hyderabad' }, { value: 'blr', label: 'Bengaluru' }]} />}
          </FormField>
          <FormField id="g-note" label="Note">
            {(p) => <Textarea {...p} />}
          </FormField>
          <Input aria-label="Disabled field" disabled placeholder="Disabled" />
        </div>
      </Block>

      <Block title="Status chips">
        <div className="flex flex-wrap gap-2">
          {(['new', 'contacted', 'won', 'lost', 'live', 'invited', 'left'] as const).map((s) => (
            <StatusChip key={s} status={s} />
          ))}
          <VerifiedBadge />
        </div>
      </Block>

      <Block title="Filter chips and switches">
        <Tabs
          tabs={[
            { id: 'all', label: 'All', badge: 12 },
            { id: 'new', label: 'New', badge: 3 },
            { id: 'won', label: 'Won', badge: 2 },
          ]}
          activeTab={tab}
          onChange={setTab}
        />
        <SegmentedControl
          name="gallery-view"
          value={segment}
          onChange={setSegment}
          options={[
            { value: 'list', label: 'List' },
            { value: 'cards', label: 'Cards' },
          ]}
        />
      </Block>

      <Block title="Table">
        <Table aria-label="Example leads">
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>Asha Rao</TableCell>
              <TableCell>
                <StatusChip status="new" />
              </TableCell>
            </TableRow>
            <TableRow data-selected="true">
              <TableCell>Ravi Kumar</TableCell>
              <TableCell>
                <StatusChip status="won" />
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </Block>

      <Block title="Empty, error, loading and message states">
        <div className="grid gap-4 md:grid-cols-2">
          <EmptyState title="No leads yet" description="Leads appear when someone shares their details with you." actionLabel="Share your card" onAction={() => undefined} />
          <ErrorState onRetry={() => undefined} />
          <div className="space-y-2" role="status" aria-label="Loading example">
            <Skeleton height={16} width="60%" />
            <Skeleton height={16} />
            <Skeleton height={16} width="80%" />
          </div>
          <div className="space-y-2">
            <Toast message="Saved" type="success" />
            <Toast message="Could not send. Try again." type="error" />
            <Toast message="Your plan renews on 1 January." type="warning" />
            <Toast message="Card link copied" />
          </div>
        </div>
      </Block>

      <Block title="Numbers and charts">
        <div className="grid gap-4 md:grid-cols-3">
          <StatTile label="Card views" value={128} subtext="Last 7 days" />
          <StatTile label="Leads" value={9} highlight />
          <SpanCard>
            <div className="flex items-center gap-3">
              <Avatar name="Asha Rao" />
              <span className="text-sm font-semibold text-ink">Asha Rao</span>
              <VerifiedBadge />
            </div>
          </SpanCard>
        </div>
        <TrendBars points={TREND} primaryLabel="Views" secondaryLabel="Saves" title="Card views and saves per day, last 4 days" />
      </Block>

      <Block title="Panels and dialogs">
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => setPanelOpen(true)}>
            Open side panel
          </Button>
          <Button variant="danger" onClick={() => setConfirmOpen(true)}>
            Remove person
          </Button>
        </div>
        <SlideOverPanel isOpen={panelOpen} onClose={() => setPanelOpen(false)} title="Edit person" footer={<Button onClick={() => setPanelOpen(false)}>Save</Button>}>
          <FormField id="g-panel-name" label="Full name">
            {(p) => <Input {...p} />}
          </FormField>
        </SlideOverPanel>
        <ConfirmDialog
          isOpen={confirmOpen}
          onClose={() => setConfirmOpen(false)}
          onConfirm={() => setConfirmOpen(false)}
          title="Remove person"
          itemName="Asha Rao"
          explanation="Their card stops working. Leads they collected stay with the company."
          confirmLabel="Remove Asha Rao"
          isDestructive
        />
      </Block>

      <h2 className="text-base font-bold text-ink">Side menu and page frame</h2>
      </section>
      <div>
        <div className="rounded-panel border border-line overflow-hidden h-[640px] relative">
          <AppShell
            companyName="Apex Solutions"
            businessId="OB-1042"
            userName="Asha Rao"
            userRole="Owner"
            navItems={NAV}
            companies={[{ id: 'a', name: 'Apex Solutions' }, { id: 'b', name: 'Apex Foods' }]}
            activeCompanyId="a"
            onSwitchCompany={() => undefined}
          >
            <PageHeader title="Home" subtitle="What needs your attention today." actions={<Button>Share your card</Button>} />
          </AppShell>
        </div>
      </div>
    </div>
  );
}
