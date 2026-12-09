import React from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import {
  AppShell,
  Button,
  EmptyState,
  ErrorState,
  FormField,
  IconButton,
  Input,
  PageHeader,
  Select,
  StatusChip,
  Tabs,
  Textarea,
  Toast,
  VerifiedBadge,
} from './index';

const meta = {
  title: 'UI Kit/Phase 4 components',
  parameters: { layout: 'padded' },
  globals: { theme: 'light' },
} satisfies Meta;

export default meta;

export const Buttons: StoryObj = {
  render: () => (
    <div className="flex flex-wrap gap-3 bg-page p-6">
      <Button>Share your card</Button>
      <Button variant="secondary">Add person</Button>
      <Button variant="quiet">Cancel</Button>
      <Button variant="danger">Remove person</Button>
      <Button isLoading>Saving</Button>
      <Button disabled>Not available</Button>
      <IconButton label="Close">x</IconButton>
    </div>
  ),
};

export const Fields: StoryObj = {
  render: () => (
    <div className="grid gap-4 max-w-sm bg-page p-6">
      <FormField id="s-name" label="Company name" required hint="As it appears on your card">
        {(p) => <Input {...p} />}
      </FormField>
      <FormField id="s-phone" label="Phone number" error="Enter a 10 digit phone number">
        {(p) => <Input {...p} defaultValue="98765" />}
      </FormField>
      <FormField id="s-city" label="City">
        {(p) => <Select {...p} options={[{ value: 'hyd', label: 'Hyderabad' }, { value: 'blr', label: 'Bengaluru' }]} />}
      </FormField>
      <FormField id="s-note" label="Note">
        {(p) => <Textarea {...p} />}
      </FormField>
    </div>
  ),
};

export const Statuses: StoryObj = {
  render: () => (
    <div className="flex flex-wrap gap-2 bg-page p-6">
      {(['new', 'contacted', 'won', 'lost', 'live', 'invited', 'left'] as const).map((s) => (
        <StatusChip key={s} status={s} />
      ))}
      <VerifiedBadge />
    </div>
  ),
};

export const States: StoryObj = {
  render: () => (
    <div className="grid gap-4 max-w-xl bg-page p-6">
      <EmptyState title="No leads yet" description="Leads appear when someone shares their details with you." actionLabel="Share your card" onAction={() => undefined} />
      <ErrorState onRetry={() => undefined} />
      <Toast message="Saved" type="success" />
    </div>
  ),
};

export const FilterChips: StoryObj = {
  render: () => <Tabs tabs={[{ id: 'all', label: 'All', badge: 12 }, { id: 'new', label: 'New', badge: 3 }, { id: 'won', label: 'Won', badge: 2 }]} activeTab="new" onChange={() => undefined} />,
};

export const Shell: StoryObj = {
  parameters: { layout: 'fullscreen' },
  render: () => (
    <AppShell
      companyName="Apex Solutions"
      businessId="OB-1042"
      userName="Asha Rao"
      userRole="Owner"
      navItems={[
        { id: 'home', label: 'Home', href: '/', isActive: true, primary: true },
        { id: 'people', label: 'People and cards', href: '/people', primary: true },
        { id: 'leads', label: 'Leads', href: '/leads', badge: 3, primary: true },
        { id: 'site', label: 'Company website', href: '/site' },
        { id: 'messages', label: 'Messages', href: '/messages', primary: true },
        { id: 'settings', label: 'Settings', href: '/settings', group: 'secondary' },
        { id: 'help', label: 'Help', href: '/help', group: 'secondary' },
      ]}
    >
      <PageHeader title="Home" subtitle="What needs your attention today." actions={<Button>Share your card</Button>} />
    </AppShell>
  ),
};
