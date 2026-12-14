import { DashboardShell } from '@/components/dashboard/dashboard-shell';

// Every page inside (app) needs a signed-in staff member. The shell checks that.
export default function AppLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <DashboardShell>{children}</DashboardShell>;
}
