import { DoctorPatientScreen } from '@/components/dashboard/doctor-patient-screen';

// One patient's record for the doctor: history, visits with complaints, and test results (card 4.1).
export default async function DoctorPatientPage({
  params,
}: {
  params: Promise<{ patientId: string }>;
}) {
  const { patientId } = await params;
  return <DoctorPatientScreen patientId={patientId} />;
}
