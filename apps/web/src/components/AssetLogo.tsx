'use client';

import { useId, useState } from 'react';

const MINT_TO_KEY: Record<string, string> = {
  So11111111111111111111111111111111111111112: 'SOL',
  '11111111111111111111111111111111': 'SOL',
  EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: 'USDC',
  Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB: 'USDT',
  '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo': 'PYUSD',
  HzwqbKZw8HxMN6bF2yFZNrht3c2iXXzpKcFu7uBEDKtr: 'EURC',
  A1KLoBrKBde8Ty9qtNQUtq3C2ortoC3u7twggz7sEto6: 'USDY',
  USDSwr9ApdHk5bvJKMjzff41FfuX8bSxdKcR81vTwcA: 'USDS',
  '2u1tszSeqZ3qBWF3uNGPFc8TzMk2tdiwknnRMWGWjGWH': 'USDG',
  mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So: 'MSOL',
  J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn: 'JITOSOL',
  bSo13r4TkiE4KumL71LsHTPpL2euBYLFx6h9HP3piy1: 'BSOL',
  JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN: 'JUP',
  '27G8MtK7VtTcCHkpASjSDdkWWYfoqT6ggEuKidVJidD4': 'JLP',
  DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263: 'BONK',
  '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R': 'RAY',
  orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE: 'ORCA',
  HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3: 'PYTH',
  EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm: 'WIF',
  rndrizKT3MK1iimdxRdWabcF7Zg7AR5T4nud4EkHBof: 'RENDER',
  hntyVP6YFm1Hg25TN9WGLqM12b8TQmcknKrdu1oxWux: 'HNT',
  '3NZ9JMVBmGAqocybic2c7LQCJScmgsAZ6vQqTDzcqmJh': 'WBTC',
  '7vfCXTUXx5WJV5JADk17DUJ4ksgau7utNKj4b963voxs': 'WETH',
};

function resolveCanonicalKey(symbol?: string, mint?: string): string {
  if (mint && MINT_TO_KEY[mint]) return MINT_TO_KEY[mint];
  const clean = (symbol ?? '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (clean === 'WSOL') return 'SOL';
  if (clean === 'RNDR') return 'RENDER';
  if (clean === 'BTC') return 'WBTC';
  if (clean === 'ETH') return 'WETH';
  return clean;
}

function hashHue(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) % 360;
}

export function AssetLogo({
  symbol,
  mint,
  logoUrl,
  size = 38,
  className = '',
}: {
  symbol: string;
  mint?: string;
  logoUrl?: string;
  size?: number;
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const [imgFailed, setImgFailed] = useState(false);
  const key = resolveCanonicalKey(symbol, mint);

  const svgProps = {
    width: size,
    height: size,
    viewBox: '0 0 40 40',
    fill: 'none' as const,
    role: 'img' as const,
    'aria-label': `${symbol} logo`,
    className: `rw-asset-logo-svg ${className}`.trim(),
    style: { display: 'block', flexShrink: 0, borderRadius: '50%' } as const,
  };

  if (key === 'USDC') {
    return (
      <svg {...svgProps}>
        <circle cx="20" cy="20" r="20" fill="#2775CA" />
        <circle cx="20" cy="20" r="18.2" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
        <path
          d="M14.3 9.7C10.5 11.7 8.4 15.6 8.4 20C8.4 24.4 10.5 28.3 14.3 30.3"
          stroke="#FFFFFF"
          strokeWidth="2.35"
          strokeLinecap="round"
        />
        <path
          d="M25.7 9.7C29.5 11.7 31.6 15.6 31.6 20C31.6 24.4 29.5 28.3 25.7 30.3"
          stroke="#FFFFFF"
          strokeWidth="2.35"
          strokeLinecap="round"
        />
        <path
          d="M20 10.8V29.2M23.7 15.5C23.5 13.7 21.9 12.8 19.9 12.8C17.6 12.8 16.1 14 16.1 15.7C16.1 17.5 17.4 18.4 20.1 19C22.9 19.6 24.1 20.6 24.1 22.6C24.1 24.6 22.4 25.9 19.9 25.9C17.5 25.9 16 24.7 15.8 22.9"
          stroke="#FFFFFF"
          strokeWidth="2.35"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (key === 'SOL') {
    return (
      <svg {...svgProps}>
        <defs>
          <linearGradient id={`${uid}-sol-bg`} x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
            <stop stopColor="#1A1D29" />
            <stop offset="1" stopColor="#0B0D13" />
          </linearGradient>
          <linearGradient id={`${uid}-sol-mark`} x1="10" y1="29" x2="30" y2="11" gradientUnits="userSpaceOnUse">
            <stop stopColor="#00FFA3" />
            <stop offset="0.52" stopColor="#03E1FF" />
            <stop offset="1" stopColor="#DC1FFF" />
          </linearGradient>
        </defs>
        <circle cx="20" cy="20" r="20" fill={`url(#${uid}-sol-bg)`} />
        <circle cx="20" cy="20" r="18.8" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
        {/* Solana 3 isometric bars */}
        <path
          d="M12.4 25.4C12.7 25.1 13.1 24.9 13.5 24.9H28.8C29.4 24.9 29.7 25.6 29.3 26.1L26.7 28.8C26.4 29.1 26 29.3 25.6 29.3H10.3C9.7 29.3 9.4 28.6 9.8 28.1L12.4 25.4Z"
          fill={`url(#${uid}-sol-mark)`}
        />
        <path
          d="M12.4 11.2C12.7 10.9 13.1 10.7 13.5 10.7H28.8C29.4 10.7 29.7 11.4 29.3 11.9L26.7 14.6C26.4 14.9 26 15.1 25.6 15.1H10.3C9.7 15.1 9.4 14.4 9.8 13.9L12.4 11.2Z"
          fill={`url(#${uid}-sol-mark)`}
        />
        <path
          d="M26.7 18.2C26.4 17.9 26 17.7 25.6 17.7H10.3C9.7 17.7 9.4 18.4 9.8 18.9L12.4 21.6C12.7 21.9 13.1 22.1 13.5 22.1H28.8C29.4 22.1 29.7 21.4 29.3 20.9L26.7 18.2Z"
          fill={`url(#${uid}-sol-mark)`}
        />
      </svg>
    );
  }

  if (key === 'USDT') {
    return (
      <svg {...svgProps}>
        <circle cx="20" cy="20" r="20" fill="#26A17B" />
        <circle cx="20" cy="20" r="18.2" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
        <path d="M12 11.8H28V15.4H22V28.8H18V15.4H12V11.8Z" fill="#FFFFFF" />
        <ellipse
          cx="20"
          cy="18.9"
          rx="9.8"
          ry="2.6"
          stroke="#FFFFFF"
          strokeWidth="2.1"
          fill="none"
        />
        <rect x="18" y="16" width="4" height="4.4" fill="#FFFFFF" />
      </svg>
    );
  }

  if (key === 'PYUSD') {
    return (
      <svg {...svgProps}>
        <defs>
          <linearGradient id={`${uid}-py`} x1="6" y1="6" x2="34" y2="34" gradientUnits="userSpaceOnUse">
            <stop stopColor="#003087" />
            <stop offset="1" stopColor="#0070E0" />
          </linearGradient>
        </defs>
        <circle cx="20" cy="20" r="20" fill={`url(#${uid}-py)`} />
        <path
          d="M15.8 10.5H23.2C26.4 10.5 28.4 12.2 27.9 15.6C27.4 19 24.8 21.1 21.2 21.1H18L16.8 27.6H12.7L15.8 10.5Z"
          fill="#FFFFFF"
        />
        <path
          d="M18.2 14.2H24.2C26.8 14.2 28.4 15.6 28 18.4C27.5 21.2 25.3 23 22.3 23H19.6L18.6 28.8H15.3L18.2 14.2Z"
          fill="#7AD3FF"
          fillOpacity="0.88"
        />
      </svg>
    );
  }

  if (key === 'EURC') {
    return (
      <svg {...svgProps}>
        <circle cx="20" cy="20" r="20" fill="#2775CA" />
        <path d="M13.5 10.2C10 12.2 8.2 15.9 8.2 20C8.2 24.1 10 27.8 13.5 29.8" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M26.5 10.2C30 12.2 31.8 15.9 31.8 20C31.8 24.1 30 27.8 26.5 29.8" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
        <path
          d="M24.2 14.5C22.9 13.4 21.2 12.9 19.4 13.1C16.4 13.5 14.4 16.4 14.4 20C14.4 23.6 16.4 26.5 19.4 26.9C21.2 27.1 22.9 26.6 24.2 25.5M12.6 18.2H21.2M12.6 21.8H20.4"
          stroke="#FFFFFF"
          strokeWidth="2.25"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (key === 'MSOL') {
    return (
      <svg {...svgProps}>
        <defs>
          <linearGradient id={`${uid}-msol`} x1="5" y1="5" x2="35" y2="35" gradientUnits="userSpaceOnUse">
            <stop stopColor="#1D5D56" />
            <stop offset="1" stopColor="#2EA597" />
          </linearGradient>
        </defs>
        <circle cx="20" cy="20" r="20" fill={`url(#${uid}-msol)`} />
        <path d="M10.5 15.5C13.5 12.5 17 12.5 20 15.5C23 18.5 26.5 18.5 29.5 15.5" stroke="#D1FAE5" strokeWidth="3" strokeLinecap="round" />
        <path d="M10.5 21.5C13.5 18.5 17 18.5 20 21.5C23 24.5 26.5 24.5 29.5 21.5" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
        <path d="M12.5 27.2C15 25.2 17.5 25.2 20 27.2C22.5 29.2 25 29.2 27.5 27.2" stroke="#99F6E4" strokeWidth="2.6" strokeLinecap="round" />
      </svg>
    );
  }

  if (key === 'JITOSOL') {
    return (
      <svg {...svgProps}>
        <circle cx="20" cy="20" r="20" fill="#10151C" />
        <circle cx="20" cy="20" r="18.2" stroke="#9DFF6E" strokeOpacity="0.35" strokeWidth="1.2" />
        <path d="M20 8.5L29.5 18L20 23.5L10.5 18L20 8.5Z" fill="#9DFF6E" />
        <path d="M10.5 22L20 27.5L29.5 22L20 31.5L10.5 22Z" fill="#4DE6B1" />
      </svg>
    );
  }

  if (key === 'BSOL') {
    return (
      <svg {...svgProps}>
        <defs>
          <linearGradient id={`${uid}-bsol`} x1="6" y1="6" x2="34" y2="34" gradientUnits="userSpaceOnUse">
            <stop stopColor="#FF5A1F" />
            <stop offset="1" stopColor="#FFB020" />
          </linearGradient>
        </defs>
        <circle cx="20" cy="20" r="20" fill={`url(#${uid}-bsol)`} />
        <path
          d="M20.8 9.2C21.5 14 26.8 16.4 26.8 21.8C26.8 26 23.7 29.4 20 29.4C16.3 29.4 13.2 26 13.2 21.8C13.2 18.6 15.2 16 17.2 14.3C17 16.8 18.3 18.2 19.6 18.4C18.8 15.6 19.3 12 20.8 9.2Z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  if (key === 'JUP' || key === 'JLP') {
    return (
      <svg {...svgProps}>
        <defs>
          <linearGradient id={`${uid}-jup`} x1="8" y1="30" x2="32" y2="10" gradientUnits="userSpaceOnUse">
            <stop stopColor="#00D18C" />
            <stop offset="0.55" stopColor="#5BE9B9" />
            <stop offset="1" stopColor="#C7F284" />
          </linearGradient>
        </defs>
        <circle cx="20" cy="20" r="20" fill="#131B24" />
        <circle cx="20" cy="20" r="18.2" stroke={`url(#${uid}-jup)`} strokeOpacity="0.45" strokeWidth="1" />
        <ellipse cx="20" cy="14" rx="8.5" ry="3.2" transform="rotate(-14 20 14)" fill={`url(#${uid}-jup)`} />
        <ellipse cx="20" cy="20" rx="11.4" ry="3.6" transform="rotate(-14 20 20)" fill={`url(#${uid}-jup)`} />
        <ellipse cx="20" cy="26" rx="8.5" ry="3" transform="rotate(-14 20 26)" fill={`url(#${uid}-jup)`} />
      </svg>
    );
  }

  if (key === 'BONK') {
    return (
      <svg {...svgProps}>
        <defs>
          <linearGradient id={`${uid}-bonk`} x1="6" y1="6" x2="34" y2="34" gradientUnits="userSpaceOnUse">
            <stop stopColor="#FF8800" />
            <stop offset="1" stopColor="#FFC107" />
          </linearGradient>
        </defs>
        <circle cx="20" cy="20" r="20" fill={`url(#${uid}-bonk)`} />
        {/* Shiba silhouette */}
        <path
          d="M11.5 18L13.6 11L17.4 14.8C18.2 14.5 19.1 14.4 20 14.4C20.9 14.4 21.8 14.5 22.6 14.8L26.4 11L28.5 18C29.4 19.5 29.8 21.3 29.4 23.2C28.6 27.1 24.7 29.5 20 29.5C15.3 29.5 11.4 27.1 10.6 23.2C10.2 21.3 10.6 19.5 11.5 18Z"
          fill="#FFE0A3"
        />
        <ellipse cx="20" cy="24.2" rx="4.6" ry="3.4" fill="#FFFFFF" />
        <circle cx="16.4" cy="20" r="1.4" fill="#1F160E" />
        <circle cx="23.6" cy="20" r="1.4" fill="#1F160E" />
        <ellipse cx="20" cy="22.8" rx="1.6" ry="1.1" fill="#1F160E" />
      </svg>
    );
  }

  if (key === 'RAY') {
    return (
      <svg {...svgProps}>
        <defs>
          <linearGradient id={`${uid}-ray`} x1="7" y1="33" x2="33" y2="7" gradientUnits="userSpaceOnUse">
            <stop stopColor="#4BC8F4" />
            <stop offset="0.5" stopColor="#6D5DF6" />
            <stop offset="1" stopColor="#C200FB" />
          </linearGradient>
        </defs>
        <circle cx="20" cy="20" r="20" fill="#131836" />
        <polygon
          points="20,8 30.4,14 30.4,26 20,32 9.6,26 9.6,14"
          stroke={`url(#${uid}-ray)`}
          strokeWidth="2.4"
          fill="none"
        />
        <path
          d="M15.6 26V14.2H21.2C23.5 14.2 24.9 15.5 24.9 17.7C24.9 19.5 23.8 20.8 21.9 21.1L25.2 26H22.2L19.2 21.3H18.1V26H15.6ZM18.1 19.2H20.8C21.8 19.2 22.4 18.6 22.4 17.7C22.4 16.8 21.8 16.3 20.8 16.3H18.1V19.2Z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  if (key === 'ORCA') {
    return (
      <svg {...svgProps}>
        <circle cx="20" cy="20" r="20" fill="#FFD15C" />
        <path
          d="M9.5 23.5C12.5 15.5 20.5 11.5 28.5 13.5C25.5 16.8 25 20.5 28.8 24C22.5 28.2 14.5 27.6 9.5 23.5Z"
          fill="#1B2236"
        />
        <ellipse cx="18.2" cy="18.6" rx="2.4" ry="1.4" transform="rotate(-18 18.2 18.6)" fill="#FFFFFF" />
      </svg>
    );
  }

  if (key === 'PYTH') {
    return (
      <svg {...svgProps}>
        <circle cx="20" cy="20" r="20" fill="#1C1434" />
        <path
          d="M15.2 28.5V12.5C15.2 11.4 16.1 10.5 17.2 10.5H21.8C25.2 10.5 27.5 12.6 27.5 15.8C27.5 19 25.2 21.1 21.8 21.1H18.2V28.5H15.2Z"
          fill="#E2C7FF"
        />
        <circle cx="21.4" cy="15.8" r="2.1" fill="#1C1434" />
      </svg>
    );
  }

  if (key === 'USDY' || key === 'USDS' || key === 'USDG') {
    const bg = key === 'USDY' ? '#0F172A' : key === 'USDS' ? '#0E7C7B' : '#125E4C';
    const accent = key === 'USDY' ? '#60A5FA' : key === 'USDS' ? '#FDE68A' : '#6EE7B7';
    return (
      <svg {...svgProps}>
        <circle cx="20" cy="20" r="20" fill={bg} />
        <circle cx="20" cy="20" r="13.5" stroke={accent} strokeWidth="2.2" fill="none" />
        <circle cx="20" cy="20" r="8" stroke="#FFFFFF" strokeWidth="2.2" fill="none" />
        <circle cx="20" cy="20" r="3" fill={accent} />
      </svg>
    );
  }

  if (key === 'WIF') {
    return (
      <svg {...svgProps}>
        <circle cx="20" cy="20" r="20" fill="#B57B5A" />
        <path d="M12 20.5C12 14.5 15.4 11 20 11C24.6 11 28 14.5 28 20.5H12Z" fill="#EC8C97" />
        <rect x="11" y="19" width="18" height="4.2" rx="2.1" fill="#F4A8B1" />
        <circle cx="16.5" cy="26" r="1.3" fill="#2A1B12" />
        <circle cx="23.5" cy="26" r="1.3" fill="#2A1B12" />
      </svg>
    );
  }

  if (key === 'RENDER') {
    return (
      <svg {...svgProps}>
        <circle cx="20" cy="20" r="20" fill="#DF3A2F" />
        <path
          d="M20 10.5C14.8 10.5 10.5 14.8 10.5 20C10.5 25.2 14.8 29.5 20 29.5C23.5 29.5 26.6 27.6 28.2 24.7L24.5 22.8C23.6 24.4 21.9 25.4 20 25.4C17 25.4 14.6 23 14.6 20C14.6 17 17 14.6 20 14.6C23 14.6 25.4 17 25.4 20H29.5C29.5 14.8 25.2 10.5 20 10.5Z"
          fill="#FFFFFF"
        />
        <circle cx="20" cy="20" r="2.8" fill="#FFFFFF" />
      </svg>
    );
  }

  if (key === 'HNT') {
    return (
      <svg {...svgProps}>
        <circle cx="20" cy="20" r="20" fill="#474DFF" />
        <circle cx="20" cy="20" r="11.5" stroke="#FFFFFF" strokeWidth="2.2" fill="none" />
        <circle cx="16" cy="16" r="2.5" fill="#FFFFFF" />
        <circle cx="24" cy="24" r="2.5" fill="#FFFFFF" />
        <circle cx="24" cy="16" r="1.6" fill="#A5B4FC" />
        <circle cx="16" cy="24" r="1.6" fill="#A5B4FC" />
      </svg>
    );
  }

  if (key === 'WBTC') {
    return (
      <svg {...svgProps}>
        <circle cx="20" cy="20" r="20" fill="#F7931A" />
        <g transform="rotate(14 20 20)">
          <path
            d="M17.2 11.2V28.8M21.2 11.2V28.8M15 13.6H22.2C24.4 13.6 25.9 14.9 25.9 16.9C25.9 18.6 24.8 19.6 23.1 20C25.2 20.4 26.5 21.7 26.5 23.7C26.5 25.9 24.8 27.3 22.4 27.3H15"
            stroke="#FFFFFF"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </svg>
    );
  }

  if (key === 'WETH') {
    return (
      <svg {...svgProps}>
        <circle cx="20" cy="20" r="20" fill="#627EEA" />
        <polygon points="20,8 27.5,20.2 20,24.6" fill="#FFFFFF" fillOpacity="0.92" />
        <polygon points="20,8 12.5,20.2 20,24.6" fill="#FFFFFF" fillOpacity="0.68" />
        <polygon points="20,26.2 27.5,21.8 20,32" fill="#FFFFFF" fillOpacity="0.92" />
        <polygon points="20,26.2 12.5,21.8 20,32" fill="#FFFFFF" fillOpacity="0.68" />
      </svg>
    );
  }

  if (logoUrl && !imgFailed) {
    return (
      <img
        src={logoUrl}
        alt={`${symbol} logo`}
        width={size}
        height={size}
        onError={() => setImgFailed(true)}
        className={`rw-asset-logo-img ${className}`.trim()}
        style={{
          width: size,
          height: size,
          borderRadius: '50%',
          objectFit: 'cover',
          flexShrink: 0,
          display: 'block',
          background: '#eef1f6',
        }}
      />
    );
  }

  const hue = hashHue(mint || symbol || 'SPL');
  const initials = (symbol || 'TK').replace(/[^A-Za-z0-9]/g, '').slice(0, 3).toUpperCase() || 'SPL';

  return (
    <svg {...svgProps}>
      <circle cx="20" cy="20" r="20" fill={`hsl(${hue} 58% 24%)`} />
      <circle cx="20" cy="20" r="17.8" stroke={`hsl(${hue} 78% 74%)`} strokeOpacity="0.45" strokeWidth="1.2" />
      <text
        x="20"
        y="23.5"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize={initials.length <= 2 ? '12' : '9.5'}
        fontWeight="700"
        fontFamily="ui-sans-serif, system-ui, -apple-system, sans-serif"
      >
        {initials}
      </text>
    </svg>
  );
}
