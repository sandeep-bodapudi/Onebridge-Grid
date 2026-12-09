import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { axe, toHaveNoViolations } from 'jest-axe';
import { AppShell, Button, EmptyState, ErrorState, FormField, Input, PageHeader, StatusChip, Tabs, Textarea, Toast, VerifiedBadge } from '../src';

expect.extend(toHaveNoViolations);

async function expectNoViolations(el: HTMLElement) {
  const results = await axe(el);
  // @ts-expect-error - axe matcher is added with expect.extend above
  expect(results).toHaveNoViolations();
}

const themes = ['light', 'dark'] as const;

describe.each(themes)('Phase 4 components (%s theme)', (theme) => {
  const wrap = (node: React.ReactNode) => (
    <div className={theme === 'dark' ? 'dark' : ''} data-theme={theme}>
      {node}
    </div>
  );

  it('Button has four looks, keeps the old names, and shows loading and disabled', async () => {
    const { container, rerender } = render(wrap(<Button>Save</Button>));
    expect(container.querySelector('button')!.className).toContain('bg-action');
    rerender(wrap(<Button variant="quiet">Cancel</Button>));
    expect(container.querySelector('button')!.className).toContain('bg-transparent');
    rerender(wrap(<Button variant="ghost">Cancel</Button>));
    expect(container.querySelector('button')!.className).toContain('bg-transparent');
    rerender(wrap(<Button variant="destructive">Remove</Button>));
    expect(container.querySelector('button')!.className).toContain('text-status-lost-text');
    rerender(wrap(<Button isLoading>Save</Button>));
    const b = container.querySelector('button')!;
    expect(b.disabled).toBe(true);
    expect((b).getAttribute('aria-busy')).toBe('true');
    expect(b.className).toContain('min-h-[44px]');
    await expectNoViolations(container);
  });

  it('StatusChip names every state in words and never relies on colour alone', async () => {
    const states = ['new', 'contacted', 'won', 'lost', 'live', 'invited', 'left', 'verified'] as const;
    const { container } = render(wrap(<div>{states.map((s) => <StatusChip key={s} status={s} />)}</div>));
    for (const label of ['New', 'Contacted', 'Won', 'Lost', 'Live', 'Invited', 'Left', 'Verified']) {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    }
    expect(container.querySelector('[data-status="verified"] svg')).not.toBeNull();
    await expectNoViolations(container);
  });

  it('VerifiedBadge shows the word Verified', () => {
    render(wrap(<VerifiedBadge />));
    expect(screen.getByText('Verified')).toBeTruthy();
  });

  it('FormField shows an error with an icon after blur and clears it on edit', async () => {
    const { container } = render(
      wrap(
        <FormField id="phone" label="Phone number" required validate={(v) => (v ? undefined : 'Enter your phone number')}>
          {(p) => <Input {...p} />}
        </FormField>
      )
    );
    const input = screen.getByLabelText(/Phone number/);
    fireEvent.blur(input);
    const alert = screen.getByRole('alert');
    expect((alert).textContent).toContain('Enter your phone number');
    expect(alert.querySelector('svg')).not.toBeNull();
    expect((input).getAttribute('aria-invalid')).toBe('true');
    await expectNoViolations(container);
    fireEvent.change(input, { target: { value: '9' } });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('Textarea is at least as tall as a field and carries an error look', () => {
    render(wrap(<Textarea aria-label="Message" hasError />));
    const t = screen.getByLabelText('Message');
    expect(t.className).toContain('min-h-[44px]');
    expect(t.className).toContain('border-status-lost-text');
  });

  it('EmptyState and ErrorState say what happened and what to do', async () => {
    const onAction = vi.fn();
    const onRetry = vi.fn();
    const { container } = render(
      wrap(
        <>
          <EmptyState title="No leads yet" description="Leads appear when someone shares their details." actionLabel="Share your card" onAction={onAction} />
          <ErrorState onRetry={onRetry} />
        </>
      )
    );
    fireEvent.click(screen.getByRole('button', { name: 'Share your card' }));
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect((screen.getByRole('alert')).textContent).toContain('We could not load this');
    await expectNoViolations(container);
  });

  it('Tabs are filter chips with counts and a chosen state', async () => {
    const onChange = vi.fn();
    const { container } = render(
      wrap(<Tabs tabs={[{ id: 'all', label: 'All', badge: 12 }, { id: 'new', label: 'New', badge: 3 }]} activeTab="new" onChange={onChange} />)
    );
    expect((screen.getByRole('tab', { name: /New/ })).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tab', { name: /All/ }).className).toContain('min-h-[44px]');
    fireEvent.click(screen.getByRole('tab', { name: /All/ }));
    expect(onChange).toHaveBeenCalledWith('all');
    await expectNoViolations(container);
  });

  it('PageHeader gives a title, one sentence and the main action', () => {
    render(wrap(<PageHeader title="Leads" subtitle="People who shared their details with you." actions={<Button>Share your card</Button>} />));
    expect(screen.getByRole('heading', { level: 1, name: 'Leads' })).toBeTruthy();
    expect(screen.getByText('People who shared their details with you.')).toBeTruthy();
  });

  it('Toast can be dismissed with a 44 px button', () => {
    const onDismiss = vi.fn();
    render(wrap(<Toast message="Saved" type="success" onDismiss={onDismiss} />));
    const close = screen.getByRole('button', { name: 'Dismiss notification' });
    expect(close.className).toContain('min-h-[44px]');
    fireEvent.click(close);
    expect(onDismiss).toHaveBeenCalled();
  });

  it('AppShell shows five areas, Settings and Help below, and a company switcher for more than one company', async () => {
    const onSwitch = vi.fn();
    const items = [
      { id: 'home', label: 'Home', href: '/', isActive: true, primary: true },
      { id: 'people', label: 'People and cards', href: '/people', primary: true },
      { id: 'leads', label: 'Leads', href: '/leads', badge: 3, primary: true },
      { id: 'site', label: 'Company website', href: '/site' },
      { id: 'messages', label: 'Messages', href: '/messages', primary: true },
      { id: 'settings', label: 'Settings', href: '/settings', group: 'secondary' as const },
      { id: 'help', label: 'Help', href: '/help', group: 'secondary' as const },
    ];
    const { container } = render(
      wrap(
        <AppShell
          companyName="Apex Solutions"
          businessId="OB-1"
          userName="Asha Rao"
          navItems={items}
          companies={[{ id: 'a', name: 'Apex Solutions' }, { id: 'b', name: 'Apex Foods' }]}
          activeCompanyId="a"
          onSwitchCompany={onSwitch}
        >
          <PageHeader title="Home" />
        </AppShell>
      )
    );
    expect((screen.getByTestId('nav-leads')).textContent).toContain('3');
    expect((screen.getByTestId('nav-home')).getAttribute('aria-current')).toBe('page');
    const rail = screen.getByRole('navigation', { name: 'Main navigation' });
    const lists = rail.querySelectorAll('ul');
    expect(lists).toHaveLength(2);
    expect(lists[1].textContent).toContain('Settings');
    expect(lists[1].textContent).toContain('Help');
    fireEvent.change(screen.getByTestId('company-switcher'), { target: { value: 'b' } });
    expect(onSwitch).toHaveBeenCalledWith('b');
    await expectNoViolations(container);
  });
});
