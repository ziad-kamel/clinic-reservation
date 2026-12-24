import { PatientBookingsScreen } from '@/components/dashboard/patient-bookings-screen';

// Patient bookings per doctor and per specialization: super-admin and manager only (the menu and the backend both enforce this).
export default function PatientBookingsPage() {
  return <PatientBookingsScreen />;
}
