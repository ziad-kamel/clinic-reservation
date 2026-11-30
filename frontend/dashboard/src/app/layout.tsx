import type { Metadata } from 'next';
import './globals.css';

// Arabic/English switching and the Arabic font arrive in card 0.5.
export const metadata: Metadata = {
  title: 'Clinic Reservation: staff dashboard',
  description: 'Clinic reservation and management system',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
