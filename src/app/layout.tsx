import type { Metadata, Viewport } from 'next';
import './globals.css';
import { KhataProvider } from '@/context/KhataContext';

export const metadata: Metadata = {
  title: 'R Books',
  description: 'Personal finance tracker — income, expenses & loans',
  manifest: '/manifest.json',
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'R Books' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#1a3a5c',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <KhataProvider>
          {children}
        </KhataProvider>
      </body>
    </html>
  );
}
