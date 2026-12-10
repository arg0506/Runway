'use client';

import { useRouter } from 'next/navigation';
import { DocsSection } from '../../components/DocsSection.tsx';

export default function DocsPage() {
  const router = useRouter();

  return (
    <div className="lp-page">
      <DocsSection
        mode="page"
        onEnterApp={() => router.push('/app')}
        onStartSample={() => router.push('/overview?sample=1')}
      />
    </div>
  );
}
