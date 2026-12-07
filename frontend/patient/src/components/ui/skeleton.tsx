import * as React from 'react';

import { cn } from '@/lib/utils';

// shadcn/ui skeleton: a pulsing placeholder block shown while data loads. Hidden from screen readers;
// the loading region around it carries the text.
function Skeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn('animate-pulse rounded-md bg-muted', className)}
      {...props}
    />
  );
}

export { Skeleton };
