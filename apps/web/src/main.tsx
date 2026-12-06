import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ConnectionProvider, WalletProvider } from '@solana/wallet-adapter-react';
import { App } from './App.tsx';
import './styles.css';

const endpoint =
  (import.meta.env.VITE_SOLANA_RPC_URL as string | undefined) ??
  'https://api.mainnet-beta.solana.com';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ConnectionProvider endpoint={endpoint}>
      <WalletProvider wallets={[]} autoConnect={false}>
        <App />
      </WalletProvider>
    </ConnectionProvider>
  </StrictMode>,
);
