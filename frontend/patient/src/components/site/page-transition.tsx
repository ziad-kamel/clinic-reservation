'use client';

import { usePathname } from '@/i18n/navigation';

// Fades each page in when the route changes (V1.1-5a). Reduced motion turns the fade off in CSS.
export function PageTransition({ children }: Readonly<{ children: React.ReactNode }>) {
  const pathname = usePathname();
  return (
    <div key={pathname} className="page-enter">
      {children}
    </div>
  );
}
