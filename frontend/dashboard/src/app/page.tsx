import { Button } from '@/components/ui/button';

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6">
      <h1 className="text-2xl font-semibold">Clinic Reservation: staff dashboard</h1>
      <p className="text-muted-foreground">
        Foundation shell. Login and role menus arrive in card 0.5.
      </p>
      <Button>Sign in</Button>
    </main>
  );
}
