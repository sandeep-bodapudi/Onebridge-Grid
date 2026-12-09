import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Check } from 'lucide-react';
import { AVATAR_COLOURS, DEFAULT_BRAND } from '@onebridge/ui-kit/src/components/visitor-card-templates';
import { COPY, type Lang } from '../src/landing/copy';

const WEB_PUBLIC_URL = process.env.NEXT_PUBLIC_WEB_PUBLIC_URL ?? 'http://localhost:3001';
const SUPPORT_EMAIL = 'support@onebridgecard.com';

type SearchParams = Promise<{ lang?: string | string[] }>;

function pickLang(value: string | string[] | undefined): Lang {
  return (Array.isArray(value) ? value[0] : value) === 'hi' ? 'hi' : 'en';
}

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const copy = COPY[pickLang((await searchParams).lang)];
  return { title: copy.seoTitle, description: copy.seoDescription };
}

/** The OneBridge mark: a dark tile with an orange span (orange is a fill here, never text). */
function Mark({ className = 'w-[34px] h-[34px]' }: { className?: string }) {
  return (
    <span aria-hidden="true" className={`inline-flex shrink-0 items-center justify-center rounded-[10px] bg-ink ${className}`}>
      <span className="h-[3px] w-4 rounded-sm bg-action" />
    </span>
  );
}

const primary =
  'inline-flex min-h-[48px] items-center justify-center rounded-[12px] bg-action px-5 text-base font-bold text-on-action hover:bg-action-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink';
const secondary =
  'inline-flex min-h-[48px] items-center justify-center rounded-[12px] border border-line-strong bg-surface px-5 text-base font-bold text-ink hover:bg-selected focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink';

export default async function HomePage({ searchParams }: { searchParams: SearchParams }) {
  const lang = pickLang((await searchParams).lang);
  const t = COPY[lang];
  const other = lang === 'en' ? '/?lang=hi' : '/';

  return (
    <div lang={t.htmlLang} className="min-h-screen bg-page text-ink">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-3 focus:text-ink">
        {t.skip}
      </a>

      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-6 gap-y-1 px-4 py-3 sm:px-6">
          <Link href={lang === 'hi' ? '/?lang=hi' : '/'} className="flex min-h-[44px] items-center gap-2.5 text-ink">
            <Mark />
            <span className="text-[17px] font-extrabold">{t.brand}</span>
          </Link>
          <nav aria-label="Main" className="order-last flex w-full flex-wrap text-sm font-semibold text-muted md:order-none md:w-auto">
            <a href="#how" className="flex min-h-[44px] items-center px-2.5 hover:text-ink">
              {t.nav.how}
            </a>
            <a href="#promises" className="flex min-h-[44px] items-center px-2.5 hover:text-ink">
              {t.nav.promises}
            </a>
            <a href="#pricing" className="flex min-h-[44px] items-center px-2.5 hover:text-ink">
              {t.nav.pricing}
            </a>
          </nav>
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <Link href={other} hrefLang={lang === 'en' ? 'hi' : 'en'} className="flex min-h-[44px] items-center px-2.5 text-sm font-semibold text-muted hover:text-ink">
              {t.switchTo.short}
            </Link>
            <Link href="/login" data-testid="home-sign-in" className="flex min-h-[44px] items-center px-3 text-sm font-bold text-ink hover:underline">
              {t.signIn}
            </Link>
            <Link href="/signup" data-testid="home-sign-up-header" className="flex min-h-[44px] items-center rounded-[10px] bg-action px-4 text-sm font-bold text-on-action hover:bg-action-hover">
              {t.start}
            </Link>
          </div>
        </div>
      </header>

      <main id="main">
        <section className="mx-auto grid max-w-[1200px] items-center gap-12 px-4 pb-14 pt-12 sm:px-6 lg:grid-cols-2 lg:gap-14 lg:pb-16 lg:pt-[72px]">
          <div className="flex flex-col gap-5">
            <span className="inline-flex items-center gap-2 self-start rounded-full bg-selected px-3 py-1.5 text-[13px] font-bold text-link">
              <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
              {t.badge}
            </span>
            <h1 className="text-[36px] font-extrabold leading-[1.08] tracking-[-0.03em] sm:text-5xl lg:text-[56px]">{t.title}</h1>
            <p className="max-w-[560px] text-lg leading-relaxed text-muted">{t.lead}</p>
            <div className="flex flex-wrap gap-2.5">
              <Link href="/signup" data-testid="home-sign-up" className={primary}>
                {t.start}
              </Link>
              <a href="#how" className={secondary}>
                {t.seeHow}
              </a>
            </div>
            <p className="text-sm text-muted">{t.reassure}</p>
            <p className="text-sm text-muted">{t.invited}</p>
          </div>

          <figure aria-hidden="true" className="relative mx-auto flex w-full max-w-[420px] justify-center pb-24 pt-5 sm:pb-16">
            <div className="w-[300px] overflow-hidden rounded-[28px] border border-line bg-surface shadow-overlay">
              <div className="flex flex-col gap-2.5 px-5 pb-5 pt-[22px]" style={{ backgroundColor: DEFAULT_BRAND.editorBand, color: DEFAULT_BRAND.textOnBand }}>
                <div className="flex items-center justify-between text-xs font-bold">
                  <span>{t.card.company}</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-surface px-2 py-0.5 text-link">
                    <Check className="h-2.5 w-2.5" strokeWidth={3.5} />
                    {t.card.verified}
                  </span>
                </div>
                <span
                  className="mt-1.5 flex h-14 w-14 items-center justify-center rounded-2xl font-extrabold"
                  style={{ backgroundColor: AVATAR_COLOURS[4], color: DEFAULT_BRAND.darkInk }}
                >
                  MI
                </span>
                <span className="text-[22px] font-extrabold tracking-[-0.02em]">{t.card.person}</span>
                <span className="text-[13px] opacity-85">{t.card.role}</span>
              </div>
              <div className="flex flex-col gap-2.5 p-4">
                <span className="rounded-[10px] bg-action py-3 text-center text-sm font-bold text-on-action">{t.card.save}</span>
                <div className="grid grid-cols-3 gap-2 text-center text-xs font-bold">
                  <span className="rounded-[10px] bg-page py-2.5">{t.card.call}</span>
                  <span className="rounded-[10px] bg-page py-2.5">{t.card.whatsapp}</span>
                  <span className="rounded-[10px] bg-page py-2.5">{t.card.directions}</span>
                </div>
                <span className="rounded-[10px] border border-line-strong p-[11px] text-center text-[13px] font-bold">{t.card.share}</span>
              </div>
            </div>
            <div className="absolute bottom-0 right-0 flex w-[260px] max-w-[92%] flex-col gap-1.5 rounded-2xl border border-line bg-surface px-4 py-3.5 shadow-overlay">
              <span className="text-xs font-semibold text-muted">{t.leadNote.when}</span>
              <span className="text-[15px] font-bold">{t.leadNote.who}</span>
              <span className="text-[13px] text-muted">{t.leadNote.need}</span>
              <span className="text-xs font-bold text-link">{t.leadNote.sent}</span>
            </div>
          </figure>
        </section>

        <section id="how" aria-labelledby="how-title" className="scroll-mt-4 border-y border-line bg-surface">
          <div className="mx-auto flex max-w-[1200px] flex-col gap-8 px-4 py-16 sm:px-6 lg:py-[72px]">
            <div className="flex max-w-[640px] flex-col gap-2.5">
              <h2 id="how-title" className="text-[28px] font-extrabold tracking-[-0.03em] sm:text-[34px]">
                {t.how.title}
              </h2>
              <p className="text-[17px] leading-relaxed text-muted">{t.how.intro}</p>
            </div>
            <ol className="grid list-none gap-5 p-0 md:grid-cols-3">
              {t.how.steps.map((step, i) => (
                <li key={step.title} className="flex flex-col gap-2.5 rounded-2xl border border-line bg-page p-6">
                  <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-ink font-extrabold text-page">{i + 1}</span>
                  <h3 className="text-[19px] font-bold">{step.title}</h3>
                  <p className="text-[15px] leading-relaxed text-muted">{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="promises" aria-labelledby="promises-title" className="mx-auto flex max-w-[1200px] scroll-mt-4 flex-col gap-8 px-4 py-16 sm:px-6 lg:py-[72px]">
          <h2 id="promises-title" className="max-w-[720px] text-[28px] font-extrabold tracking-[-0.03em] sm:text-[34px]">
            {t.promises.title}
          </h2>
          <div className="grid gap-5 md:grid-cols-3">
            {t.promises.items.map((item) => (
              <div key={item.title} className="flex flex-col gap-2.5 rounded-2xl border border-line bg-surface p-7">
                <h3 className="text-xl font-bold">{item.title}</h3>
                <p className="text-[15px] leading-relaxed text-muted">{item.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="pricing" aria-labelledby="pricing-title" className="scroll-mt-4 border-t border-line bg-surface">
          <div className="mx-auto flex max-w-[1200px] flex-col gap-7 px-4 py-16 sm:px-6 lg:py-[72px]">
            <div className="flex flex-col gap-2.5">
              <h2 id="pricing-title" className="text-[28px] font-extrabold tracking-[-0.03em] sm:text-[34px]">
                {t.pricing.title}
              </h2>
              <p className="text-[17px] text-muted">{t.pricing.intro}</p>
            </div>
            <div className="grid gap-5 md:grid-cols-3">
              {t.pricing.plans.map((plan, i) => (
                <div key={plan.name} className={`flex flex-col gap-3 rounded-2xl p-7 ${i === 1 ? 'border-2 border-ink' : 'border border-line'}`}>
                  <h3 className="text-[19px] font-bold">{plan.name}</h3>
                  <span className="text-2xl font-extrabold">{t.pricing.soon}</span>
                  <span className="text-sm text-muted">{plan.body}</span>
                </div>
              ))}
              <div className="flex flex-col gap-3 rounded-2xl border border-line p-7">
                <h3 className="text-[19px] font-bold">Enterprise</h3>
                <span className="text-2xl font-extrabold">{t.pricing.enterprise}</span>
                <span className="text-sm text-muted">
                  <a className="font-semibold text-link underline" href={`mailto:${SUPPORT_EMAIL}`}>
                    {SUPPORT_EMAIL}
                  </a>
                </span>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-ink text-page">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-6 gap-y-1 px-4 py-6 text-sm sm:px-6">
          <span className="font-extrabold">{t.brand}</span>
          <a href={`${WEB_PUBLIC_URL}/terms`} className="flex min-h-[44px] items-center underline">
            {t.footer.terms}
          </a>
          <a href={`${WEB_PUBLIC_URL}/privacy`} className="flex min-h-[44px] items-center underline">
            {t.footer.privacy}
          </a>
          <a href={`mailto:${SUPPORT_EMAIL}`} className="flex min-h-[44px] items-center underline">
            {t.footer.contact}
          </a>
          <span className="ml-auto text-page/70">{t.footer.made}</span>
        </div>
      </footer>
    </div>
  );
}
