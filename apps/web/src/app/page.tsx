'use client';

import { useRouter } from 'next/navigation';
import { LandingView } from '../views/LandingView.tsx';

export default function HomePage() {
  const router = useRouter();

  return (
    <LandingView
      onEnterApp={() => router.push('/app')}
      onStartWatchFlow={() => router.push('/app?tab=watch')}
      onStartSample={() => router.push('/overview?sample=1')}
    />
  );
}
