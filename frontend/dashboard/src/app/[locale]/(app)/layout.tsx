import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { PageMotion } from '@/components/dashboard/page-motion';

// Every page inside (app) needs a signed-in staff member. The shell checks that.
export default function AppLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <DashboardShell>
      <PageMotion>{children}</PageMotion>
    </DashboardShell>
  );
}
