'use client';

import { useTreasury } from '../context/TreasuryContext.tsx';
import { LandingView } from '../views/LandingView.tsx';

export default function HomePage() {
  const { setConnectInitialTab, navigateTab, handleStartSample } = useTreasury();

  return (
    <LandingView
      onEnterApp={() => {
        setConnectInitialTab('wallet');
        navigateTab('connect');
      }}
      onStartWatchFlow={() => {
        setConnectInitialTab('watch');
        navigateTab('connect');
      }}
      onStartSample={handleStartSample}
    />
  );
}
