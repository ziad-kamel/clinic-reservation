import { PatientPrescriptionsScreen } from '@/components/dashboard/patient-prescriptions-screen';

// Every prescription the clinic has written for one patient (card 4.2).
export default async function PatientPrescriptionsPage({
  params,
}: {
  params: Promise<{ patientId: string }>;
}) {
  const { patientId } = await params;
  return <PatientPrescriptionsScreen patientId={patientId} />;
}
