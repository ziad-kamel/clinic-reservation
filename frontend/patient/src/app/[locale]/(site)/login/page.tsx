import { setRequestLocale } from 'next-intl/server';
import { PatientLoginForm } from '@/components/site/patient-login-form';

export default async function PatientLoginPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <div className="mx-auto max-w-sm">
      <PatientLoginForm />
    </div>
  );
}
