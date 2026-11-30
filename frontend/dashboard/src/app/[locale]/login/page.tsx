import { setRequestLocale } from 'next-intl/server';
import { StaffLoginForm } from '@/components/dashboard/staff-login-form';

export default async function StaffLoginPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-4">
      <StaffLoginForm />
    </main>
  );
}
