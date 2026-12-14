import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

// Title for a page or a section on the staff dashboard: large, navy. With an icon, the icon sits in a soft teal tile
// before the text; without one, a teal bar does. Both sit on the start side, so they follow the reading direction.
export function SectionTitle({
  as: Tag = 'h2',
  id,
  icon: Icon,
  children,
}: Readonly<{ as?: 'h1' | 'h2'; id?: string; icon?: LucideIcon; children: ReactNode }>) {
  return (
    <Tag id={id} className="flex items-center gap-3 text-2xl font-semibold tracking-tight text-navy">
      {Icon ? (
        <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
          <Icon className="size-5" />
        </span>
      ) : (
        <span aria-hidden="true" className="h-7 w-1.5 shrink-0 rounded-full bg-primary" />
      )}
      {children}
    </Tag>
  );
}
