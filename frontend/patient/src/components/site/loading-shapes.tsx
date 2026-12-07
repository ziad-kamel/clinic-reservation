import { Skeleton } from '@/components/ui/skeleton';

// Loading placeholders for the patient app. Each one copies the outline of the real content it replaces,
// so the page does not jump when data arrives. `label` is read by screen readers while the block shows.

function Label({ label }: { label: string }) {
  return <span className="sr-only">{label}</span>;
}

/** Doctor cards on the browse page: photo square, name and specialty lines, price box, rating footer. */
export function DoctorCardsSkeleton({ label, count = 4 }: { label: string; count?: number }) {
  return (
    <div role="status" aria-busy="true">
      <Label label={label} />
      <ul aria-hidden="true" className="grid gap-4 sm:grid-cols-2">
      {Array.from({ length: count }).map((_, i) => (
        <li key={i} className="flex flex-col gap-4 rounded-lg border bg-card p-4">
          <div className="flex gap-4">
            <Skeleton className="h-20 w-20 flex-none rounded-md" />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          </div>
          <Skeleton className="h-16 w-full rounded-md" />
          <Skeleton className="h-4 w-2/3" />
          <div className="mt-auto flex items-center justify-between gap-2 border-t pt-3">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-8 w-20 rounded-md" />
          </div>
        </li>
      ))}
    </ul>
    </div>
  );
}

/** Offer cards in the carousel: a badge, a title, a discount line and an end date. */
export function OfferCardsSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-busy="true" className="grid gap-4 sm:grid-cols-3">
      <Label label={label} />
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="flex flex-col gap-3 rounded-2xl border bg-card p-5">
          <Skeleton className="h-5 w-20 rounded-full" />
          <Skeleton className="h-6 w-4/5" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      ))}
    </div>
  );
}

/** Appointment rows: a status badge and date on top, doctor name, detail lines, and a cancel area. */
export function AppointmentsSkeleton({ label, count = 3 }: { label: string; count?: number }) {
  return (
    <div role="status" aria-busy="true">
      <Label label={label} />
      <ul aria-hidden="true" className="flex flex-col gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <li key={i} className="flex flex-col gap-3 rounded-2xl border bg-card p-6 shadow-sm shadow-navy/5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Skeleton className="h-6 w-24 rounded-full" />
            <Skeleton className="h-4 w-40" />
          </div>
          <Skeleton className="h-6 w-1/2" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-1/3" />
        </li>
      ))}
    </ul>
    </div>
  );
}

/** Lab result cards: a published-on heading, then a row of result lines and a download button. */
export function LabResultsSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-4">
      <Label label={label} />
      {Array.from({ length: 2 }).map((_, i) => (
        <div key={i} className="flex flex-col gap-3 rounded-2xl border bg-card p-6 shadow-sm shadow-navy/5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Skeleton className="h-5 w-56" />
            <Skeleton className="h-8 w-24 rounded-md" />
          </div>
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      ))}
    </div>
  );
}

/** Doctor page header: photo, name, specialty, and a short bio block. */
export function DoctorPageSkeleton({ label }: { label: string }) {
  return (
    <section role="status" aria-busy="true" className="flex flex-col gap-6">
      <Label label={label} />
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <Skeleton className="h-28 w-28 flex-none rounded-2xl" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-7 w-56" />
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-4 w-48" />
        </div>
      </div>
      <Skeleton className="h-24 w-full rounded-2xl" />
    </section>
  );
}

/** Booking calendar: weekday row and a 5 by 7 grid of day cells, then a row of time slots. */
export function CalendarSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-4">
      <Label label={label} />
      <div className="grid grid-cols-7 gap-1.5">
        {Array.from({ length: 7 }).map((_, i) => (
          <Skeleton key={`w-${i}`} className="mx-auto h-3 w-6" />
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {Array.from({ length: 35 }).map((_, i) => (
          <Skeleton key={i} className="h-11 rounded-xl" />
        ))}
      </div>
    </div>
  );
}

/** Free time slots: a row of pill buttons. */
export function SlotsSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-busy="true" className="flex flex-wrap gap-2">
      <Label label={label} />
      {Array.from({ length: 6 }).map((_, i) => (
        <Skeleton key={i} className="h-9 w-20 rounded-full" />
      ))}
    </div>
  );
}

/** Form fields with labels and input boxes: used for medical history and the profile-style forms. */
export function FormFieldsSkeleton({ label, fields = 4 }: { label: string; fields?: number }) {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-5">
      <Label label={label} />
      {Array.from({ length: fields }).map((_, i) => (
        <div key={i} className="flex flex-col gap-2">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-11 w-full rounded-xl" />
        </div>
      ))}
      <Skeleton className="h-11 w-32 rounded-xl" />
    </div>
  );
}

/** Lab test picker rows: a checkbox square, a name line and a price on the end side. */
export function LabTestRowsSkeleton({ label, count = 5 }: { label: string; count?: number }) {
  return (
    <div role="status" aria-busy="true">
      <Label label={label} />
      <ul aria-hidden="true" className="grid gap-2 sm:grid-cols-2">
      {Array.from({ length: count }).map((_, i) => (
        <li key={i} className="flex items-center gap-3 rounded-xl border bg-card p-3">
          <Skeleton className="h-5 w-5 flex-none rounded-sm" />
          <Skeleton className="h-4 flex-1" />
          <Skeleton className="h-4 w-16" />
        </li>
      ))}
    </ul>
    </div>
  );
}
