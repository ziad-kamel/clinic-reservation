import { setRequestLocale } from 'next-intl/server';
import { ChangePasswordForm } from '@/components/site/change-password-form';

export default async function ChangePasswordPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <div className="mx-auto max-w-sm">
      <ChangePasswordForm />
    </div>
  );
}
