import { notFound } from 'next/navigation';

// Any path inside the shell that has no screen yet. The shell's role check runs first:
// a role without access is sent home, and an allowed path with no screen shows the 404 page.
export default function MissingScreenPage() {
  notFound();
}
