import { PatientScreen } from '@/components/dashboard/patient-screen';

// One patient on the staff desk: type, temporary password and test results (cards 3.2 to 3.4).
export default async function PatientPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PatientScreen id={id} />;
}
