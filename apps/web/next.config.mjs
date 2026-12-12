import { PHASE_PRODUCTION_BUILD } from 'next/constants.js';

/** @type {import('next').NextConfig} */
export default function nextConfig(phase) {
  const staticExport =
    process.env.NEXT_OUTPUT_EXPORT === '1' && !process.env.VERCEL && !process.env.VERCEL_ENV;

  return {
    ...(staticExport
      ? {
          output: 'export',
          distDir: phase === PHASE_PRODUCTION_BUILD ? 'dist' : '.next',
        }
      : {}),
    images: {
      unoptimized: true,
    },
    transpilePackages: ['@runway/engine'],
    webpack: (config) => {
      config.resolve.extensionAlias = {
        '.js': ['.ts', '.tsx', '.js'],
        '.mjs': ['.mts', '.mjs'],
        '.cjs': ['.cts', '.cjs'],
      };
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
        crypto: false,
      };
      return config;
    },
  };
}
