'use client';

import { useEffect, useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { DeskButton } from '@/components/dashboard/desk-button';
import { apiFetch, ApiError, CLINIC_ID } from '@/lib/api';
import { PatientTypeFilter } from '@/components/dashboard/patient-type-filter';
import { WipeCurtain } from '@/components/dashboard/wipe-curtain';
import { SectionTitle } from '@/components/dashboard/section-title';
import { ReceiptSheet, type Receipt } from '@/components/dashboard/payment-dialog';
import { CalendarPlus } from 'lucide-react';

type Specialty = { id: string; nameAr: string; nameEn: string; emoji: string | null };

// The emoji comes from the specialty record (D-301). A specialty with no emoji shows a stethoscope.
function specialtyEmoji(s: Specialty): string {
  return s.emoji || '🩺';
}
type PublicDoctor = {
  id: string;
  fullName: string;
  specialty: Specialty | null;
  price: number | null;
  consultationPrice: number | null;
  bookable: boolean;
};
type Found = { id: string; fullName: string; phone: string };
type Slot = { startsAt: string; endsAt: string; free: boolean };
type DayWindow = { startsAt: string; endsAt: string; free: boolean };
type SlotsResponse = { timeZone: string; slots: Slot[]; windows: DayWindow[] };
// window is the working window the desk picked; the visit itself takes the first free slot in it (D-326).
type Booked = {
  id: string;
  queueNumber: number | null;
  startsAt: string;
  window: { startsAt: string; endsAt: string } | null;
  kind: string;
  timeZone: string;
  patientName: string;
};

// Front desk booking (card 10.7, D-212, D-205, D-206): pick a specialty, then a side panel finds or adds the
// patient, picks a doctor, day and time, and books. The desk sees the queue number at once.
export function DeskBooking() {
  const t = useTranslations('desk');
  const locale = useLocale();
  const [doctors, setDoctors] = useState<PublicDoctor[] | null>(null);
  const [specialty, setSpecialty] = useState<Specialty | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!CLINIC_ID) {
      setError(t('errors.config'));
      return;
    }
    apiFetch<PublicDoctor[]>(`/doctors?clinicId=${CLINIC_ID}`)
      .then(setDoctors)
      .catch(() => setError(t('errors.load')));
  }, [t]);

  const specialties = useMemo(() => {
    const map = new Map<string, Specialty>();
    for (const d of doctors ?? []) if (d.specialty) map.set(d.specialty.id, d.specialty);
    return [...map.values()];
  }, [doctors]);

  const name = (s: Specialty) => (locale === 'ar' ? s.nameAr : s.nameEn);

  return (
    <div className="flex flex-col gap-3">
      <SectionTitle icon={CalendarPlus}>{t('title')}</SectionTitle>
      <p className="text-sm text-muted-foreground">{t('hint')}</p>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap gap-2">
        {specialties.map((s) => (
          <DeskButton key={s.id} variant={specialty?.id === s.id ? 'default' : 'outline'} onClick={() => setSpecialty(s)}>
            <span aria-hidden="true">{specialtyEmoji(s)}</span> {name(s)}
          </DeskButton>
        ))}
      </div>
      {specialty && doctors && (
        <WipeCurtain key={specialty.id}>
          <DeskPanel
            specialty={specialty}
            doctors={doctors.filter((d) => d.specialty?.id === specialty.id && d.bookable)}
            onClose={() => setSpecialty(null)}
          />
        </WipeCurtain>
      )}
    </div>
  );
}

function DeskPanel({
  specialty,
  doctors,
  onClose,
}: {
  specialty: Specialty;
  doctors: PublicDoctor[];
  onClose: () => void;
}) {
  const t = useTranslations('desk');
  const [patient, setPatient] = useState<Found | null>(null);
  // Every patient the search matched; staff click the right one (several can share a name).
  const [results, setResults] = useState<Found[] | null>(null);
  const [newPatient, setNewPatient] = useState(false);
  const [doctorId, setDoctorId] = useState(doctors[0]?.id ?? '');
  const [month, setMonth] = useState(todayMonth);
  const [bookable, setBookable] = useState<string[] | null>(null);
  const [date, setDate] = useState('');
  const [slots, setSlots] = useState<SlotsResponse | null>(null);
  const [startsAt, setStartsAt] = useState(''); // the start of the window picked
  const [kind, setKind] = useState<'appointment' | 'consultation'>('appointment');
  const [complaint, setComplaint] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [booked, setBooked] = useState<Booked | null>(null);
  const [createdNote, setCreatedNote] = useState(false);
  // The receipt of the booked visit, shown to print from the booked view (not the payment flow).
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [printBusy, setPrintBusy] = useState(false);
  const [printError, setPrintError] = useState<string | null>(null);

  // Free times for the chosen doctor and day come from the public availability endpoint.
  // Days this doctor works and has free time, for the month shown. Other days are dimmed (D-205, 10.7 follow-up).
  useEffect(() => {
    setBookable(null);
    if (!doctorId || !CLINIC_ID) return;
    apiFetch<{ dates: string[] }>(`/doctors/${doctorId}/bookable-dates?clinicId=${CLINIC_ID}&month=${month}`)
      .then((r) => setBookable(r.dates))
      .catch(() => setError(t('errors.slots')));
  }, [doctorId, month, t]);

  useEffect(() => {
    setSlots(null);
    setStartsAt('');
    if (!doctorId || !date || !CLINIC_ID) return;
    apiFetch<SlotsResponse>(`/doctors/${doctorId}/availability?clinicId=${CLINIC_ID}&date=${date}`)
      .then(setSlots)
      .catch(() => setError(t('errors.slots')));
  }, [doctorId, date, t]);

  async function openReceipt(appointmentId: string) {
    setPrintError(null);
    setPrintBusy(true);
    try {
      setReceipt(await apiFetch<Receipt>(`/staff/appointments/${appointmentId}/receipt`));
    } catch {
      setPrintError(t('booked.printError'));
    } finally {
      setPrintBusy(false);
    }
  }

  if (booked && receipt) {
    return (
      <Panel title={t('booked.title')} onClose={onClose}>
        <ReceiptSheet receipt={receipt} />
        <div className="flex gap-2 print:hidden">
          <DeskButton onClick={() => window.print()}>{t('booked.printNow')}</DeskButton>
          <DeskButton variant="outline" onClick={() => setReceipt(null)}>{t('booked.back')}</DeskButton>
        </div>
      </Panel>
    );
  }

  if (booked) {
    return (
      <Panel title={t('booked.title')} onClose={onClose}>
        <p>{booked.patientName}</p>
        <p>
          {new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: booked.timeZone }).format(new Date(booked.startsAt))},{' '}
          {booked.window
            ? t('visit.windowRange', {
                from: new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: booked.timeZone }).format(new Date(booked.window.startsAt)),
                to: new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: booked.timeZone }).format(new Date(booked.window.endsAt)),
              })
            : new Intl.DateTimeFormat('en-GB', { timeStyle: 'short', hour12: true, timeZone: booked.timeZone }).format(new Date(booked.startsAt))}
        </p>
        <p>{t(`kind.${booked.kind}`)}</p>
        {booked.queueNumber !== null && <p className="text-2xl font-semibold">{t('booked.queue', { number: booked.queueNumber })}</p>}
        {createdNote && <p className="text-sm text-muted-foreground">{t('booked.newPatientNote')}</p>}
        {printError && <p role="alert" className="text-sm text-destructive">{printError}</p>}
        <div className="flex flex-wrap gap-2">
          <DeskButton variant="outline" disabled={printBusy} onClick={() => openReceipt(booked.id)}>
            {printBusy ? t('booked.printing') : t('booked.printReceipt')}
          </DeskButton>
          <DeskButton onClick={onClose}>{t('booked.done')}</DeskButton>
        </div>
      </Panel>
    );
  }

  async function findPatient(q: string, typeId: string) {
    setError(null);
    setResults(null);
    const params = new URLSearchParams({ q });
    if (typeId) params.set('patientTypeId', typeId);
    try {
      const res = await apiFetch<{ items: Found[] }>(`/staff/patients?${params.toString()}`);
      setResults(res.items);
      if (res.items.length === 0) setError(t('errors.notFound'));
    } catch {
      setError(t('errors.network'));
    }
  }

  async function addPatient(fullName: string, phone: string) {
    setError(null);
    setBusy(true);
    try {
      const created = await apiFetch<Found>('/staff/patients', { method: 'POST', body: { fullName, phone } });
      setPatient(created);
      setNewPatient(false);
      setCreatedNote(true);
    } catch (err) {
      setError(err instanceof ApiError && err.status === 409 ? t('errors.phoneTaken') : t('errors.invalidPhone'));
    } finally {
      setBusy(false);
    }
  }

  async function book() {
    if (!patient || !startsAt) return;
    setError(null);
    setBusy(true);
    try {
      const body: Record<string, unknown> = { patientId: patient.id, doctorId, startsAt, kind };
      if (kind === 'appointment') body.complaint = complaint.trim();
      const res = await apiFetch<{
        appointment: { id: string; kind: string; queueNumber: number | null; startsAt: string; window: { startsAt: string; endsAt: string } | null };
        timeZone?: string;
      }>(
        '/staff/bookings',
        { method: 'POST', body },
      );
      setBooked({
        id: res.appointment.id,
        queueNumber: res.appointment.queueNumber,
        startsAt: res.appointment.startsAt,
        window: res.appointment.window,
        kind: res.appointment.kind,
        timeZone: slots?.timeZone ?? 'UTC',
        patientName: patient.fullName,
      });
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) setError(t('errors.taken'));
      else if (err instanceof ApiError && err.status === 400) setError(t('errors.invalid'));
      else setError(t('errors.network'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel title={`${t('panelTitle')} · ${specialty.nameEn}`} onClose={onClose}>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

      <section className="flex flex-col gap-2">
        <h3 className="font-medium">{t('patient.title')}</h3>
        {patient ? (
          <p className="text-sm">
            {patient.fullName} · {patient.phone}{' '}
            <button type="button" className="text-primary underline" onClick={() => { setPatient(null); setResults(null); }}>{t('patient.change')}</button>
          </p>
        ) : newPatient ? (
          <NewPatientForm busy={busy} onSubmit={addPatient} onCancel={() => setNewPatient(false)} />
        ) : (
          <>
            <SearchPatient onSearch={findPatient} />
            {results && results.length > 0 && (
              <ul className="flex flex-col gap-1">
                {results.map((r) => (
                  <li key={r.id}>
                    <button
                      type="button"
                      className="w-full rounded-md border px-3 py-2 text-start text-sm hover:bg-muted"
                      onClick={() => {
                        setPatient(r);
                        setResults(null);
                      }}
                    >
                      <span className="font-medium">{r.fullName}</span> · <span dir="ltr">{r.phone}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <button type="button" className="w-fit text-sm text-primary underline" onClick={() => setNewPatient(true)}>
              {t('patient.new')}
            </button>
          </>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="font-medium">{t('visit.title')}</h3>
        <select value={doctorId} onChange={(e) => { setDoctorId(e.target.value); setDate(''); }} className="rounded-md border border-input bg-background px-3 py-2 text-sm">
          {doctors.map((d) => (
            <option key={d.id} value={d.id}>{d.fullName}</option>
          ))}
        </select>
        {bookable === null ? (
          <p className="text-sm text-muted-foreground">{t('visit.loadingDays')}</p>
        ) : (
          <MonthGrid
            month={month}
            bookable={bookable}
            selected={date}
            onPick={(d) => { setDate(d); setStartsAt(''); }}
            onMonth={setMonth}
          />
        )}
        {slots && (
          slots.slots.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('visit.noSlots')}</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {slots.windows.map((w) => (
                // The desk picks a working window, not a time inside it (D-326). A window with no free time is dimmed.
                <DeskButton
                  key={w.startsAt}
                  size="sm"
                  variant={startsAt === w.startsAt ? 'default' : 'outline'}
                  disabled={!w.free}
                  className={w.free ? undefined : 'opacity-40'}
                  onClick={() => setStartsAt(w.startsAt)}
                >
                  {t('visit.windowRange', {
                    from: new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: slots.timeZone }).format(new Date(w.startsAt)),
                    to: new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: slots.timeZone }).format(new Date(w.endsAt)),
                  })}
                </DeskButton>
              ))}
            </div>
          )
        )}
        <fieldset className="flex gap-4 text-sm">
          <label className="flex items-center gap-2">
            <input type="radio" checked={kind === 'appointment'} onChange={() => setKind('appointment')} />
            {t('kind.appointment')}
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" checked={kind === 'consultation'} onChange={() => setKind('consultation')} />
            {t('kind.consultation')}
          </label>
        </fieldset>
        {kind === 'appointment' && (
          <textarea value={complaint} onChange={(e) => setComplaint(e.target.value)} rows={2} maxLength={1000} placeholder={t('visit.complaint')} className="rounded-md border border-input bg-background px-3 py-2 text-sm" />
        )}
        <DeskButton onClick={book} disabled={busy || !patient || !startsAt || (kind === 'appointment' && complaint.trim().length < 2)}>
          {busy ? t('visit.booking') : t('visit.book')}
        </DeskButton>
      </section>
    </Panel>
  );
}

function SearchPatient({ onSearch }: { onSearch: (q: string, typeId: string) => void }) {
  const t = useTranslations('desk');
  const [q, setQ] = useState('');
  const [typeId, setTypeId] = useState('');
  return (
    <form
      className="flex flex-wrap gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (q.trim().length >= 2) onSearch(q.trim(), typeId);
      }}
    >
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('patient.searchHint')} className="min-w-40 flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm" />
      <PatientTypeFilter value={typeId} onChange={setTypeId} />
      <DeskButton type="submit" size="sm">{t('patient.search')}</DeskButton>
    </form>
  );
}

function NewPatientForm({ busy, onSubmit, onCancel }: { busy: boolean; onSubmit: (name: string, phone: string) => void; onCancel: () => void }) {
  const t = useTranslations('desk');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(fullName.trim(), phone.trim());
      }}
    >
      <input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder={t('patient.name')} required minLength={2} className="rounded-md border border-input bg-background px-3 py-2 text-sm" />
      <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={t('patient.phone')} required className="rounded-md border border-input bg-background px-3 py-2 text-sm" />
      <p className="text-xs text-muted-foreground">{t('patient.passwordNote')}</p>
      <div className="flex gap-2">
        <DeskButton type="submit" size="sm" disabled={busy}>{t('patient.create')}</DeskButton>
        <DeskButton type="button" size="sm" variant="outline" onClick={onCancel}>{t('patient.cancel')}</DeskButton>
      </div>
    </form>
  );
}

export function Panel({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const t = useTranslations('desk');
  return (
    <aside role="dialog" aria-label={title} className="fixed inset-y-0 end-0 z-40 flex w-full max-w-md flex-col gap-4 overflow-y-auto border-s bg-background p-5 shadow-lg">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">{title}</h2>
        <DeskButton variant="outline" size="sm" onClick={onClose}>{t('close')}</DeskButton>
      </div>
      {children}
    </aside>
  );
}

/** Today's month in the browser's clock, as YYYY-MM. */
function todayMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

// A month of days. Only the days the doctor works and has free time are clickable; the rest are dimmed.
function MonthGrid({
  month,
  bookable,
  selected,
  onPick,
  onMonth,
}: {
  month: string;
  bookable: string[];
  selected: string;
  onPick: (date: string) => void;
  onMonth: (month: string) => void;
}) {
  const t = useTranslations('desk');
  const locale = useLocale();
  const [y, m] = month.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const offset = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const open = new Set(bookable);
  const tag = locale === 'ar' ? 'ar-EG' : 'en-GB';
  const weekday = new Intl.DateTimeFormat(tag, { weekday: 'short', timeZone: 'UTC' });
  const label = new Intl.DateTimeFormat(tag, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, 1)));
  const cells: (number | null)[] = [
    ...Array.from({ length: offset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between text-sm">
        <DeskButton type="button" size="sm" variant="outline" aria-label={t('calendar.prev')} onClick={() => onMonth(shiftMonth(month, -1))}>‹</DeskButton>
        <span className="font-medium">{label}</span>
        <DeskButton type="button" size="sm" variant="outline" aria-label={t('calendar.next')} onClick={() => onMonth(shiftMonth(month, 1))}>›</DeskButton>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs">
        {Array.from({ length: 7 }, (_, i) => (
          <span key={i} className="text-muted-foreground">{weekday.format(new Date(Date.UTC(2026, 0, 4 + i)))}</span>
        ))}
        {cells.map((day, i) => {
          if (day === null) return <span key={`blank-${i}`} />;
          const iso = `${month}-${String(day).padStart(2, '0')}`;
          const isOpen = open.has(iso);
          const isSelected = selected === iso;
          return (
            <button
              key={iso}
              type="button"
              disabled={!isOpen}
              aria-pressed={isSelected}
              onClick={() => onPick(iso)}
              className={[
                'rounded-md border py-1.5',
                isSelected ? 'border-primary bg-primary text-primary-foreground' : isOpen ? 'bg-card hover:border-primary' : 'opacity-40',
              ].join(' ')}
            >
              {day}
            </button>
          );
        })}
      </div>
      {bookable.length === 0 && <p className="text-sm text-muted-foreground">{t('visit.noDays')}</p>}
    </div>
  );
}
