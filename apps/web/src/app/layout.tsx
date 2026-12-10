import type { Metadata, Viewport } from 'next';
import { Providers } from '../components/Providers.tsx';
import '../styles.css';

const FAVICON_DATA_URI =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 512 512' fill='none'%3E%3Cdefs%3E%3ClinearGradient id='n' x1='134' y1='66' x2='384' y2='439' gradientUnits='userSpaceOnUse'%3E%3Cstop stop-color='%23FFFFFF'/%3E%3Cstop offset='.48' stop-color='%23F2DFE3'/%3E%3Cstop offset='1' stop-color='%23B7B3D6'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='512' height='512' rx='124' fill='%23090A0F'/%3E%3Cg transform='translate(41 41) scale(0.84)'%3E%3Cpath d='M155 227 111 95c-5-15 13-26 24-14l101 110M357 227l44-132c5-15-13-26-24-14L276 191' stroke='url(%23n)' stroke-width='25' stroke-linecap='square' stroke-linejoin='bevel'/%3E%3Cpath d='m256 164 48 37 91 20-24 113-115 104-115-104-24-113 91-20 48-37Z' fill='url(%23n)'/%3E%3Cpath d='m169 245 70 16-45 43-38-10 13-49ZM343 245l-70 16 45 43 38-10-13-49Z' fill='%23090A0F'/%3E%3Cpath d='m244 291 12-14 12 14-12 50-12-50Z' fill='%23090A0F'/%3E%3Cpath d='m211 346 45 28 45-28-45 58-45-58Z' fill='%23090A0F'/%3E%3C/g%3E%3C/svg%3E";

export const metadata: Metadata = {
  title: 'Runway — Onchain Payroll Intelligence & Runway Guard',
  description:
    'Early-warning treasury and payroll runway dashboard for Solana-native teams.',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: FAVICON_DATA_URI,
  },
};

export const viewport: Viewport = {
  themeColor: '#07090d',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=DotGothic16&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Space+Mono:wght@400;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
