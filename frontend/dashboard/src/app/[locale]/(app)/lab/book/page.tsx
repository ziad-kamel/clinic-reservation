import { LabBookingForm, LAB_LAB_BOOKING_PATHS } from '@/components/dashboard/lab-booking-screen';

// The lab books tests for a stored patient, or registers a new patient first (card 12.4). Lab role only.
export default function LabBookPage() {
  return <LabBookingForm paths={LAB_LAB_BOOKING_PATHS} />;
}
