'use client';

import { useCallback } from 'react';
import type { Adapter, WalletError } from '@solana/wallet-adapter-base';
import { ConnectionProvider, WalletProvider } from '@solana/wallet-adapter-react';
import { TreasuryProvider } from '../context/TreasuryContext.tsx';

const endpoint =
  process.env.NEXT_PUBLIC_SOLANA_RPC_URL ?? 'https://api.mainnet-beta.solana.com';

export function Providers({ children }: { children: React.ReactNode }) {
  // Handle WalletAdapter errors here so WalletProviderBase does not log console.error
  // (which triggers Next.js dev error overlays) or open popups unexpectedly.
  const handleWalletError = useCallback((error: WalletError, adapter?: Adapter) => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('runway:wallet-error', {
          detail: { error, adapterName: adapter?.name },
        }),
      );
    }
  }, []);

  return (
    <ConnectionProvider endpoint={endpoint}>
      <WalletProvider wallets={[]} autoConnect={false} onError={handleWalletError}>
        <TreasuryProvider>{children}</TreasuryProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
