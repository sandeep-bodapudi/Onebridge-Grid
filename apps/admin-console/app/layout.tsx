import React from 'react';
import '@onebridge/ui-kit/src/styles/tokens.css';
import { THEME_INIT_SCRIPT } from '@onebridge/ui-kit/src/theme/init-script';
import { ThemeProvider } from '@onebridge/ui-kit/src/theme/ThemeProvider';

export const metadata = {
  title: 'OneBridge Operations Console',
  description: 'Internal operations: business verification, companies, feature switches and message delivery',
};

export default function OpsRootLayout({ children }: { children: React.ReactNode }) {
  return (
    // Light is the default; the script sets the look before the page paints.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-page text-ink antialiased">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
