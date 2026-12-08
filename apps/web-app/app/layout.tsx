import React from 'react';
import '@onebridge/ui-kit/src/styles/tokens.css';
import { fontManrope, fontNoto } from './fonts';
import { SupportViewBanner } from '../src/features/support-access/SupportViewBanner';

export const metadata = {
  title: 'OneBridge Grid',
  description: 'Company-owned digital business cards',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`dark ${fontManrope.variable} ${fontNoto.variable}`} style={{ colorScheme: 'dark' }}>
      <body className="min-h-screen bg-warm-paper text-charcoal font-body antialiased dark:bg-charcoal-deep dark:text-warm-paper">
        <SupportViewBanner />
        {children}
      </body>
    </html>
  );
}
