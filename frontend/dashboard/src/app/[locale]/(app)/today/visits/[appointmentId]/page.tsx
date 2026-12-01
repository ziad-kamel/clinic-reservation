import { PrescriptionEditorScreen } from '@/components/dashboard/prescription-editor-screen';

// The prescription for one visit: write it, or change it within 24 hours as its author (card 4.2).
export default async function VisitPrescriptionPage({
  params,
}: {
  params: Promise<{ appointmentId: string }>;
}) {
  const { appointmentId } = await params;
  return <PrescriptionEditorScreen appointmentId={appointmentId} />;
}
