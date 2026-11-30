import { AccountsScreen } from '@/components/dashboard/accounts-screen';

// Staff account administration: super-admin and manager only (the menu and the backend both enforce this).
export default function AccountsPage() {
  return <AccountsScreen />;
}
