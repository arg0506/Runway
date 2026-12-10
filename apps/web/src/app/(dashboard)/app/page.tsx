'use client';

import { useTreasury } from '../../../context/TreasuryContext.tsx';
import { ConnectView } from '../../../views/ConnectView.tsx';

export default function AppEntryPage() {
  const {
    connectInitialTab,
    setError,
    navigateTab,
    handleConnectOwner,
    handleConnectMock,
    handleStartWatch,
    handleStartSample,
    savedWallets,
    busy,
    error,
  } = useTreasury();

  return (
    <ConnectView
      initialTab={connectInitialTab}
      onBackLanding={() => {
        setError(null);
        navigateTab('landing');
      }}
      onConnectOwner={handleConnectOwner}
      onConnectMock={handleConnectMock}
      onStartWatch={handleStartWatch}
      onStartSample={handleStartSample}
      savedWallets={savedWallets}
      busy={busy}
      error={error}
    />
  );
}
