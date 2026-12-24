'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { CalendarCheck } from 'lucide-react';
import { SectionTitle } from '@/components/dashboard/section-title';
import { JumpingDots } from '@/components/dashboard/jumping-dots';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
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
};

/**
 * Card 4 (24 Dec): how many patients booked, per doctor and per specialization. Active and cancelled bookings
 * are separate counts. All-time for now; a date range filter is a later note on the card.
 */
export function PatientBookingsScreen() {
  const t = useTranslations('patientBookings');
  const locale = useLocale();
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<Report>('/manager/patient-bookings')
      .then((res) => {
        setReport(res);
        setError(null);
      })
      .catch(() => setError(t('errors.load')));
  }, [t]);

  const specialtyName = (row: { specialtyNameAr: string | null; specialtyNameEn: string | null }) => {
    if (!row.specialtyNameEn && !row.specialtyNameAr) return t('noSpecialty');
    return locale === 'ar' ? (row.specialtyNameAr ?? row.specialtyNameEn) : (row.specialtyNameEn ?? row.specialtyNameAr);
  };

  return (
    <section className="flex flex-col gap-6">
      <div>
        <SectionTitle as="h1" icon={CalendarCheck}>
          {t('title')}
        </SectionTitle>
        <p className="text-muted-foreground">{t('subtitle')}</p>
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      {report === null && !error && <JumpingDots label={t('loading')} />}

      {report && (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-primary/30 bg-card p-5 shadow-sm shadow-navy/5">
              <p className="text-sm text-muted-foreground">{t('totals.active')}</p>
              <p className="text-3xl font-semibold text-navy">{report.totals.active}</p>
            </div>
            <div className="rounded-2xl border border-primary/30 bg-card p-5 shadow-sm shadow-navy/5">
              <p className="text-sm text-muted-foreground">{t('totals.cancelled')}</p>
              <p className="text-3xl font-semibold text-navy">{report.totals.cancelled}</p>
            </div>
          </div>

          <h2 className="text-lg font-semibold text-navy">{t('byDoctor')}</h2>
          {report.doctors.length === 0 ? (
            <p className="text-muted-foreground">{t('empty')}</p>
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
                {report.doctors.map((row) => (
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
              {report.specialties.map((row) => (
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
