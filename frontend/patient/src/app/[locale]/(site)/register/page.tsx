import { setRequestLocale } from 'next-intl/server';
import { PatientRegisterForm } from '@/components/site/patient-register-form';

export default async function PatientRegisterPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <div className="mx-auto max-w-sm">
      <PatientRegisterForm />
    </div>
  );
}
