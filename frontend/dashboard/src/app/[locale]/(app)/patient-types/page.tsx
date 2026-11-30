import { PatientTypesScreen } from '@/components/dashboard/patient-types-screen';

// Patient types and discounts: super-admin and manager only (the menu and the backend both enforce this).
export default function PatientTypesPage() {
  return <PatientTypesScreen />;
}
