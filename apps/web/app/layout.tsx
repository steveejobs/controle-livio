import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { SpeedInsights } from '@vercel/speed-insights/next';
import Script from 'next/script';
import { MotionController } from '../components/motion-controller';
import { PwaRuntime } from '../components/pwa-runtime';
import { PRODUCT_DESCRIPTION, PRODUCT_NAME, PRODUCT_TITLE } from '../lib/product-brand';
import './globals.css';
import '../theme/index.css';

export const metadata: Metadata = {
  title: PRODUCT_TITLE,
  description: PRODUCT_DESCRIPTION,
  applicationName: PRODUCT_NAME,
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: PRODUCT_NAME,
  },
  icons: {
    icon: [{ url: '/favicon.ico', sizes: '16x16 32x32 48x48', type: 'image/x-icon' }],
    apple: [{ url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#173f38',
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body>
        <Script src="/pwa-install.js" strategy="beforeInteractive" />
        {children}
        <PwaRuntime />
        <MotionController />
        <SpeedInsights />
      </body>
    </html>
  );
}
