import { LabResultsScreen } from '@/components/dashboard/lab-results-screen';

// The results page for one lab booking (card 12.6). Opened from the booked-tests list, only once the booking is paid.
export default async function LabResultsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <LabResultsScreen bookingId={id} />;
}
