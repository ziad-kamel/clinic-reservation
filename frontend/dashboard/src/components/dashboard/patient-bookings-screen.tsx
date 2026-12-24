'use client';

import { useEffect, useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { CalendarCheck } from 'lucide-react';
import { SectionTitle } from '@/components/dashboard/section-title';
import { JumpingDots } from '@/components/dashboard/jumping-dots';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { apiFetch } from '@/lib/api';

type Counts = { active: number; cancelled: number };

type DoctorBookings = Counts & {
  doctorId: string;
  doctorName: string;
  specialtyId: string | null;
  specialtyNameAr: string | null;
  specialtyNameEn: string | null;
};

type SpecialtyBookings = Counts & {
  specialtyId: string | null;
  specialtyNameAr: string | null;
  specialtyNameEn: string | null;
};

type Report = {
  totals: Counts;
  doctors: DoctorBookings[];
  specialties: SpecialtyBookings[];
  other: { labBookings: number; generalOfferBookings: number };
  allBookings: number;
  period: { from: string; to: string } | null;
};

type PeriodMode = 'all' | 'day' | 'month';

const FIELD =
  'h-11 rounded-2xl border border-primary/30 bg-card px-3 text-navy shadow-sm shadow-navy/5 transition hover:border-primary focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/15 focus-visible:outline-none';

const pad = (n: number) => String(n).padStart(2, '0');

// Today from the browser's clock, as YYYY-MM-DD and YYYY-MM.
function todayString(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
function thisMonthString(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
}

// The first and last day of a YYYY-MM month, as YYYY-MM-DD.
function monthRange(month: string): { from: string; to: string } {
  const [year, monthNumber] = month.split('-').map(Number);
  const lastDay = new Date(year, monthNumber, 0).getDate();
  return { from: `${month}-01`, to: `${month}-${pad(lastDay)}` };
}

// The period as inclusive days, or null for all time.
function periodRange(mode: PeriodMode, day: string, month: string): { from: string; to: string } | null {
  if (mode === 'day') return { from: day, to: day };
  if (mode === 'month') return monthRange(month);
  return null;
}


// One number on the summary row.
function Tile({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-primary/30 bg-card p-5 shadow-sm shadow-navy/5">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="text-3xl font-semibold text-navy">{value}</p>
    </div>
  );
}

/**
 * Card 4 (24 Dec): how many patients booked, per doctor and per specialization. Active and cancelled bookings
 * are separate counts. Pick all time, one day or one month (by the day the booking was made), and filter the
 * tables by doctor or specialization.
 */
export function PatientBookingsScreen() {
  const t = useTranslations('patientBookings');
  const locale = useLocale();
  const [mode, setMode] = useState<PeriodMode>('all');
  const [day, setDay] = useState(todayString());
  const [month, setMonth] = useState(thisMonthString());
  const [specialtyFilter, setSpecialtyFilter] = useState('all');
  const [doctorFilter, setDoctorFilter] = useState('all');
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setReport(null);
    const range = periodRange(mode, day, month);
    const query = range ? `?from=${range.from}&to=${range.to}` : '';
    apiFetch<Report>(`/manager/patient-bookings${query}`)
      .then((res) => {
        setReport(res);
        setError(null);
      })
      .catch(() => setError(t('errors.load')));
  }, [mode, day, month, t]);

  const specialtyName = (row: { specialtyNameAr: string | null; specialtyNameEn: string | null }) => {
    if (!row.specialtyNameEn && !row.specialtyNameAr) return t('noSpecialty');
    return locale === 'ar' ? (row.specialtyNameAr ?? row.specialtyNameEn) : (row.specialtyNameEn ?? row.specialtyNameAr);
  };

  // Doctors after the doctor and specialization filters. Totals and the specialization table follow them.
  const filteredDoctors = useMemo(
    () =>
      (report?.doctors ?? []).filter((row) => {
        if (doctorFilter !== 'all' && row.doctorId !== doctorFilter) return false;
        if (specialtyFilter !== 'all' && (row.specialtyId ?? 'none') !== specialtyFilter) return false;
        return true;
      }),
    [report, doctorFilter, specialtyFilter],
  );

  const totals = useMemo(
    () =>
      filteredDoctors.reduce(
        (sum, row) => ({ active: sum.active + row.active, cancelled: sum.cancelled + row.cancelled }),
        { active: 0, cancelled: 0 },
      ),
    [filteredDoctors],
  );

  const specialties = useMemo(() => {
    const byKey = new Map<string, SpecialtyBookings>();
    for (const row of filteredDoctors) {
      const key = row.specialtyId ?? 'none';
      const entry = byKey.get(key) ?? {
        specialtyId: row.specialtyId,
        specialtyNameAr: row.specialtyNameAr,
        specialtyNameEn: row.specialtyNameEn,
        active: 0,
        cancelled: 0,
      };
      entry.active += row.active;
      entry.cancelled += row.cancelled;
      byKey.set(key, entry);
    }
    return [...byKey.values()];
  }, [filteredDoctors]);

  const filtersOn = doctorFilter !== 'all' || specialtyFilter !== 'all';

  // Every booking on the system. Lab and general offer bookings are not per doctor, so they count only with no doctor filter.
  const allTotal = totals.active + totals.cancelled + (filtersOn ? 0 : (report?.other.labBookings ?? 0) + (report?.other.generalOfferBookings ?? 0));

  return (
    <section className="flex flex-col gap-6">
      <div>
        <SectionTitle as="h1" icon={CalendarCheck}>
          {t('title')}
        </SectionTitle>
        <p className="text-muted-foreground">{t('subtitle')}</p>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1.5 text-sm font-medium text-navy">
          {t('filters.period')}
          <select value={mode} onChange={(e) => setMode(e.target.value as PeriodMode)} className={cn(FIELD, 'cursor-pointer')}>
            <option value="all">{t('filters.periodAll')}</option>
            <option value="day">{t('filters.periodDay')}</option>
            <option value="month">{t('filters.periodMonth')}</option>
          </select>
        </label>
        {mode === 'day' && (
          <label className="flex flex-col gap-1.5 text-sm font-medium text-navy">
            {t('filters.day')}
            <input
              type="date"
              dir="ltr"
              value={day}
              onChange={(e) => e.target.value && setDay(e.target.value)}
              className={cn(FIELD, 'w-56 cursor-pointer')}
            />
          </label>
        )}
        {mode === 'month' && (
          <label className="flex flex-col gap-1.5 text-sm font-medium text-navy">
            {t('filters.month')}
            <input
              type="month"
              dir="ltr"
              value={month}
              onChange={(e) => e.target.value && setMonth(e.target.value)}
              className={cn(FIELD, 'w-56 cursor-pointer')}
            />
          </label>
        )}
        {report && (
          <>
            <label className="flex flex-col gap-1.5 text-sm font-medium text-navy">
              {t('filters.doctor')}
              <select value={doctorFilter} onChange={(e) => setDoctorFilter(e.target.value)} className={cn(FIELD, 'cursor-pointer')}>
                <option value="all">{t('filters.all')}</option>
                {report.doctors.map((row) => (
                  <option key={row.doctorId} value={row.doctorId}>
                    {row.doctorName}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium text-navy">
              {t('filters.specialization')}
              <select
                value={specialtyFilter}
                onChange={(e) => setSpecialtyFilter(e.target.value)}
                className={cn(FIELD, 'cursor-pointer')}
              >
                <option value="all">{t('filters.all')}</option>
                {report.specialties.map((row) => (
                  <option key={row.specialtyId ?? 'none'} value={row.specialtyId ?? 'none'}>
                    {specialtyName(row)}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      {report === null && !error && <JumpingDots label={t('loading')} />}

      {report && (
        <>
          <p className="text-sm text-muted-foreground">
            {report.period ? t('showingPeriod', { from: report.period.from, to: report.period.to }) : t('showingAll')}
            {filtersOn && ` · ${t('filters.filtered')}`}
          </p>

          <div className="grid gap-4 sm:grid-cols-3">
            <Tile label={t('totals.all')} value={allTotal} />
            <Tile label={t('totals.active')} value={totals.active} />
            <Tile label={t('totals.cancelled')} value={totals.cancelled} />
            <Tile label={t('totals.lab')} value={filtersOn ? 0 : report.other.labBookings} />
            <Tile label={t('totals.offers')} value={filtersOn ? 0 : report.other.generalOfferBookings} />
          </div>
          {filtersOn && <p className="text-sm text-muted-foreground">{t('totalNote')}</p>}

          <h2 className="text-lg font-semibold text-navy">{t('byDoctor')}</h2>
          {filteredDoctors.length === 0 ? (
            <p className="py-8 text-center text-muted-foreground">{t('filters.noMatches')}</p>
          ) : (
            <Table className="min-w-[36rem]">
              <TableHeader>
                <TableRow>
                  <TableHead>{t('columns.doctor')}</TableHead>
                  <TableHead>{t('columns.specialization')}</TableHead>
                  <TableHead>{t('columns.active')}</TableHead>
                  <TableHead>{t('columns.cancelled')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredDoctors.map((row) => (
                  <TableRow key={row.doctorId} className="hover:bg-primary/15">
                    <TableCell className="font-medium">{row.doctorName}</TableCell>
                    <TableCell>{specialtyName(row)}</TableCell>
                    <TableCell>{row.active}</TableCell>
                    <TableCell>{row.cancelled}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          <h2 className="text-lg font-semibold text-navy">{t('bySpecialization')}</h2>
          <Table className="min-w-[24rem]">
            <TableHeader>
              <TableRow>
                <TableHead>{t('columns.specialization')}</TableHead>
                <TableHead>{t('columns.active')}</TableHead>
                <TableHead>{t('columns.cancelled')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {specialties.map((row) => (
                <TableRow key={row.specialtyId ?? 'none'} className="hover:bg-primary/15">
                  <TableCell className="font-medium">{specialtyName(row)}</TableCell>
                  <TableCell>{row.active}</TableCell>
                  <TableCell>{row.cancelled}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </>
      )}
    </section>
  );
}
