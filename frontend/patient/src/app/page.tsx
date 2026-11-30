import { Button } from '@/components/ui/button';

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6">
      <h1 className="text-2xl font-semibold">Clinic Reservation: patient site</h1>
      <p className="text-muted-foreground">Foundation shell. Features arrive in later phases.</p>
      <Button>Get started</Button>
    </main>
  );
}
