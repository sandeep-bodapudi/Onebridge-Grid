// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, fireEvent, screen, waitFor, act } from '@testing-library/react';
import React from 'react';
import { VisitorCard, VisitorCardProps } from '../src/components/VisitorCard';

const card: VisitorCardProps['data'] = {
  cardId: 'OB-ABC123-E0001',
  slug: 'acme-steels/sneha-reddy',
  status: 'published',
  templateId: 'classic-charcoal',
  language: 'en',
  verifiedBadge: true,
  person: { name: 'Sneha Reddy', designation: 'Sales', phone: '+919876543210' },
  company: { id: 'org_acme', businessId: 'OB-ABC123', name: 'Acme Steels', brandColours: { band: '#1B2A4A', accent: '#F68713', text: '#FFFFFF' } },
  branch: { id: 'b', name: 'Head office', address: 'Pune' },
  sections: [{ type: 'about', order: 0, content: { text: 'Steel supplier.' } }],
  actions: { saveContactUrl: '/v', callUrl: 'tel:+919876543210' },
} as unknown as VisitorCardProps['data'];

function fillAndSend() {
  fireEvent.click(screen.getByRole('button', { name: /share your details with/i }));
  fireEvent.change(screen.getByLabelText(/your name/i), { target: { value: 'Ravi Kumar' } });
  fireEvent.change(screen.getByLabelText(/mobile number/i), { target: { value: '+919123456789' } });
  fireEvent.click(screen.getByLabelText(/i agree to share my details/i));
  fireEvent.click(screen.getByRole('button', { name: /send contact/i }));
}

describe('Spam check on the share-your-details form', () => {
  afterEach(() => {
    delete (window as { turnstile?: unknown }).turnstile;
    document.head.querySelectorAll('script[src*="turnstile"]').forEach((s) => s.remove());
  });

  it('shows no check and sends normally when no site key is set (local development)', async () => {
    const onSubmit = vi.fn().mockResolvedValue({ success: true });
    render(<VisitorCard data={card} onSharebackSubmit={onSubmit} />);
    fillAndSend();
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0].turnstileToken).toBeUndefined();
  });

  it('holds the form until the check gives a token, then sends the token', async () => {
    let callback: (t: string) => void = () => undefined;
    (window as unknown as { turnstile: unknown }).turnstile = {
      render: vi.fn((_el: HTMLElement, opts: { callback: (t: string) => void }) => {
        callback = opts.callback;
        return 'w1';
      }),
      reset: vi.fn(),
      remove: vi.fn(),
    };
    const onSubmit = vi.fn().mockResolvedValue({ success: true });
    render(<VisitorCard data={card} turnstileSiteKey="1x00000000000000000000AA" onSharebackSubmit={onSubmit} />);
    fireEvent.click(screen.getByRole('button', { name: /share your details with/i }));
    await waitFor(() => expect((window as unknown as { turnstile: { render: ReturnType<typeof vi.fn> } }).turnstile.render).toHaveBeenCalled());
    expect(screen.getByText(/protected by a bot check/i)).toBeDefined();

    fireEvent.change(screen.getByLabelText(/your name/i), { target: { value: 'Ravi Kumar' } });
    fireEvent.change(screen.getByLabelText(/mobile number/i), { target: { value: '+919123456789' } });
    fireEvent.click(screen.getByLabelText(/i agree to share my details/i));
    fireEvent.click(screen.getByRole('button', { name: /send contact/i }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getAllByText(/could not run the bot check/i).length).toBeGreaterThan(0);

    act(() => callback('XXXX.DUMMY.TOKEN.XXXX'));
    fireEvent.click(screen.getByRole('button', { name: /send contact/i }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0].turnstileToken).toBe('XXXX.DUMMY.TOKEN.XXXX');
  });

  it('says so plainly when the check cannot load, and keeps the form usable for a retry', async () => {
    (window as unknown as { turnstile: unknown }).turnstile = {
      render: vi.fn((_el: HTMLElement, opts: { 'error-callback': () => void }) => {
        opts['error-callback']();
        return 'w1';
      }),
      reset: vi.fn(),
      remove: vi.fn(),
    };
    render(<VisitorCard data={card} turnstileSiteKey="1x00000000000000000000AA" onSharebackSubmit={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /share your details with/i }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/could not run the bot check/i));
    expect(screen.getByRole('button', { name: /send contact/i })).toBeDefined();
  });
});
