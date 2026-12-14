import type { ReactNode } from 'react';

// Title for a page or a section on the staff dashboard: large, navy, with a teal bar before it.
// The bar sits on the start side, so it follows the reading direction in Arabic and English.
export function SectionTitle({
  as: Tag = 'h2',
  id,
  children,
}: Readonly<{ as?: 'h1' | 'h2'; id?: string; children: ReactNode }>) {
  return (
    <Tag id={id} className="flex items-center gap-3 text-2xl font-semibold tracking-tight text-navy">
      <span aria-hidden="true" className="h-7 w-1.5 shrink-0 rounded-full bg-primary" />
      {children}
    </Tag>
  );
}
