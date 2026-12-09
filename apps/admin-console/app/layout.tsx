import React from 'react';
import '@onebridge/ui-kit/src/styles/tokens.css';

export const metadata = {
  title: 'OneBridge Operations Console',
  description: 'Internal operations, KYB, NFC fulfilment, and moderation',
};

export default function OpsRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark" data-theme="dark" style={{ colorScheme: 'dark' }}>
      <body className="min-h-screen bg-[#131213] text-[#f2efe9] antialiased">
        {children}
      </body>
    </html>
  );
}
