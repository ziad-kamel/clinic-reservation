import { Skeleton } from '@/components/ui/skeleton';

// Loading placeholders for the staff dashboard. Each shape copies the outline of the content it replaces,
// so the screen does not jump when data arrives. `label` is read by screen readers while the block shows.

function Label({ label }: { label: string }) {
  return <span className="sr-only">{label}</span>;
}

/** Whole-app shell while the session is checked: sidebar with menu bars, then a page title and two cards. */
export function ShellSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-busy="true" className="flex min-h-screen">
      <Label label={label} />
      <aside className="flex w-64 shrink-0 flex-col gap-4 border-e bg-card p-4">
        <Skeleton className="h-6 w-32" />
        <div className="flex flex-col gap-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-9 w-full rounded-md" />
          ))}
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col gap-6 p-6">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <Skeleton className="h-40 w-full rounded-2xl" />
        <Skeleton className="h-40 w-full rounded-2xl" />
      </div>
    </div>
  );
}

/** Stat tiles (today's figures, report totals): a small label line over a large number. */
export function StatTilesSkeleton({ label, count = 3 }: { label: string; count?: number }) {
  return (
    <div role="status" aria-busy="true" className={`grid gap-4 ${count === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}>
      <Label label={label} />
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex flex-col gap-3 rounded-2xl border bg-card p-6 shadow-sm shadow-navy/5">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-9 w-28" />
        </div>
      ))}
    </div>
  );
}

/** A chart card: title line, then bars of differing heights standing on a baseline. */
export function ChartSkeleton({ label }: { label: string }) {
  const heights = ['h-16', 'h-28', 'h-12', 'h-24', 'h-20', 'h-32'];
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-4 rounded-2xl border bg-card p-6 shadow-sm shadow-navy/5">
      <Label label={label} />
      <Skeleton className="h-5 w-40" />
      <div className="flex h-40 items-end gap-3 border-b pb-1">
        {heights.map((h, i) => (
          <Skeleton key={i} className={`${h} flex-1 rounded-b-none rounded-t-md`} />
        ))}
      </div>
    </div>
  );
}

/** Report page while figures load: stat tiles, one chart card, then a short ranked list. */
export function ReportSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-8">
      <Label label={label} />
      <StatTilesSkeleton label={label} count={2} />
      <ChartSkeleton label={label} />
      <ListRowsSkeleton label={label} count={3} />
    </div>
  );
}

/** Plain list of rows, each with a bold name line and a muted detail line on the start side and a pill on the end. */
export function ListRowsSkeleton({ label, count = 4 }: { label: string; count?: number }) {
  return (
    <div role="status" aria-busy="true">
      <Label label={label} />
      <ul aria-hidden="true" className="flex flex-col divide-y rounded-2xl border bg-card shadow-sm shadow-navy/5">
      {Array.from({ length: count }).map((_, i) => (
        <li key={i} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-3 w-2/3" />
          </div>
          <Skeleton className="h-7 w-20 rounded-full" />
        </li>
      ))}
    </ul>
    </div>
  );
}

/** Data table: header row of column bars, then body rows. Same border and radius as the real tables. */
export function TableSkeleton({ label, columns = 4, rows = 5, minWidth = 'min-w-[40rem]' }: { label: string; columns?: number; rows?: number; minWidth?: string }) {
  return (
    <div role="status" aria-busy="true" className="overflow-x-auto rounded-2xl border bg-card shadow-sm shadow-navy/5">
      <Label label={label} />
      <div className={`grid gap-4 border-b px-4 py-3 ${minWidth}`} style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {Array.from({ length: columns }).map((_, i) => (
          <Skeleton key={i} className="h-3 w-20" />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, r) => (
        <div
          key={r}
          className={`grid gap-4 border-b px-4 py-4 last:border-b-0 ${minWidth}`}
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: columns }).map((_, c) => (
            <Skeleton key={c} className={c === 0 ? 'h-4 w-3/4' : 'h-4 w-full'} />
          ))}
        </div>
      ))}
    </div>
  );
}

/** Small pick-list grid: a square checkbox, a name line and a price on the end side (lab tests). */
export function PickListSkeleton({ label, count = 6 }: { label: string; count?: number }) {
  return (
    <div role="status" aria-busy="true">
      <Label label={label} />
      <ul aria-hidden="true" className="grid gap-2 sm:grid-cols-2">
      {Array.from({ length: count }).map((_, i) => (
        <li key={i} className="flex items-center gap-3 rounded-xl border bg-card px-4 py-3">
          <Skeleton className="h-5 w-5 flex-none rounded-sm" />
          <Skeleton className="h-4 flex-1" />
          <Skeleton className="h-4 w-16" />
        </li>
      ))}
    </ul>
    </div>
  );
}

/** Record or profile page: a title, then label and value pairs stacked in a card. */
export function DetailSkeleton({ label, fields = 5 }: { label: string; fields?: number }) {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-6">
      <Label label={label} />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-7 w-52" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <div className="flex flex-col gap-4 rounded-2xl border bg-card p-6 shadow-sm shadow-navy/5">
        {Array.from({ length: fields }).map((_, i) => (
          <div key={i} className="grid gap-2 sm:grid-cols-[10rem_1fr] sm:items-center">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-5 w-2/3" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Schedule grid: a time column and rows of booking blocks, shaped like the day timeline. */
export function TimelineSkeleton({ label, rows = 6 }: { label: string; rows?: number }) {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-3">
      <Label label={label} />
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4">
          <Skeleton className="h-4 w-14 flex-none" />
          <Skeleton className={`h-10 flex-1 rounded-xl ${i % 3 === 1 ? 'w-2/3' : 'w-full'}`} />
        </div>
      ))}
    </div>
  );
}
