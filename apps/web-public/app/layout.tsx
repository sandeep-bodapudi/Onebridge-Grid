import React from 'react';
import '@onebridge/ui-kit/src/styles/tokens.css';
import type { Metadata, Viewport } from 'next';
import { fontManrope, fontNoto } from './fonts';
import { THEME_INIT_SCRIPT } from '@onebridge/ui-kit/src/theme/init-script';
import { ThemeProvider } from '@onebridge/ui-kit/src/theme/ThemeProvider';

export const metadata: Metadata = {
  title: 'OneBridge Grid | Verified Digital Business Card',
  description: 'Instant verified digital business identity platform for Indian businesses.',
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${fontManrope.variable} ${fontNoto.variable}`} suppressHydrationWarning>
      <head>
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen flex flex-col items-center bg-page text-ink font-body antialiased">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
