import type { Metadata, Viewport } from 'next';
import '../styles.css';

const FAVICON_DATA_URI =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 512 512' fill='none'%3E%3Crect width='512' height='512' rx='124' fill='%230D0E13'/%3E%3Cg transform='translate(56 56) scale(0.78)'%3E%3Cpath d='M164 92H340C386 92 424 130 424 176C424 222 386 258 340 258C314 258 292 246 274 228L184 140C170 126 146 128 136 144C126 160 130 182 146 196L236 276C254 294 264 316 264 342C264 385 225 420 176 420C127 420 88 380 88 330V168C88 126 122 92 164 92Z' fill='%23FFFFFF'/%3E%3Ccircle cx='362' cy='354' r='62' fill='%23FFFFFF'/%3E%3C/g%3E%3C/svg%3E";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://runway-nine-sooty.vercel.app';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'Runway — Solana Treasury & Payroll Intelligence',
  description:
    'Separate Stable Runway (USDC/USDT) from volatile SOL and detect payroll shortfall dates weeks ahead. Powered by CoinGecko & Solana.',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: FAVICON_DATA_URI,
  },
  openGraph: {
    type: 'website',
    url: SITE_URL,
    title: 'Runway — Solana Treasury & Payroll Intelligence',
    description:
      'Separate Stable Runway (USDC/USDT) from volatile SOL and catch exact payroll shortfall dates before payday.',
    images: [
      {
        url: '/screenshots/landing-hero.png',
        width: 1280,
        height: 720,
        alt: 'Runway Treasury dashboard and dual-runway solvency guard',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Runway — Solana Treasury & Payroll Intelligence',
    description:
      'Separate Stable Runway (USDC/USDT) from SOL volatility and size exact Jupiter rebalances.',
    images: ['/screenshots/landing-hero.png'],
  },
};

export const viewport: Viewport = {
  themeColor: '#07090d',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link
          rel="preload"
          href="/fonts/anton-400-0.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/fonts/plus-jakarta-sans-400-2.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
