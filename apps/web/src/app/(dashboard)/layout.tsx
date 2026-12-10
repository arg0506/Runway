import { Providers } from '../../components/Providers.tsx';

export default function DashboardGroupLayout({ children }: { children: React.ReactNode }) {
  return <Providers>{children}</Providers>;
}
