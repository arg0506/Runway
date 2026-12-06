'use client';

import { ConnectionProvider, WalletProvider } from '@solana/wallet-adapter-react';
import { TreasuryProvider } from '../context/TreasuryContext.tsx';

const endpoint =
  process.env.NEXT_PUBLIC_SOLANA_RPC_URL ?? 'https://api.mainnet-beta.solana.com';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ConnectionProvider endpoint={endpoint}>
      <WalletProvider wallets={[]} autoConnect={false}>
        <TreasuryProvider>{children}</TreasuryProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
