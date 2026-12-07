'use client';

import { DetailSkeleton } from './loading-shapes';
import { useCallback, useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { apiFetch, ApiError } from '@/lib/api';
import { TestResultUploadForm } from '@/components/dashboard/test-result-upload-form';

type RecordResponse = {
  timeZone: string;
  patient: { id: string; fullName: string };
  medicalHistory: {
    id: string;
    version: number;
    savedAt: string;
    content: Record<HistorySection, string>;
  } | null;
  visits: { id: string; startsAt: string; status: string; complaint: string }[];
};

type TestResult = { id: string; fileName: string; createdAt: string; appointmentId: string | null };

type HistorySection =
  'allergies' | 'chronicConditions' | 'currentMedications' | 'pastSurgeries' | 'notes';
const SECTIONS: HistorySection[] = [
  'allergies',
  'chronicConditions',
  'currentMedications',
  'pastSurgeries',
  'notes',
];

type Tab = 'history' | 'visits' | 'tests';
const TABS: Tab[] = ['history', 'visits', 'tests'];

// One patient's record for the doctor: history, this doctor's visits with complaints, and test results (card 4.1).
// Every view is recorded in the audit log by the backend.
export function DoctorPatientScreen({ patientId }: Readonly<{ patientId: string }>) {
  const t = useTranslations('doctor');
  const tBookings = useTranslations('bookings');
  const locale = useLocale();
  const [tab, setTab] = useState<Tab>('history');
  const [record, setRecord] = useState<RecordResponse | null>(null);
  const [tests, setTests] = useState<TestResult[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [openError, setOpenError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [detail, results] = await Promise.all([
        apiFetch<RecordResponse>(`/doctor/patients/${patientId}`),
        apiFetch<{ items: TestResult[] }>(`/doctor/patients/${patientId}/test-results`),
      ]);
      setRecord(detail);
      setTests(results.items);
      setLoadError(null);
    } catch (err) {
      setLoadError(
        err instanceof ApiError && err.status === 404 ? t('errors.notFound') : t('errors.network'),
      );
    }
  }, [patientId, t]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onOpen(id: string) {
    setOpenError(null);
    setBusy(id);
    // Open the tab now, while the click is still a user action, then point it at the link.
    const win = window.open('', '_blank');
    if (win) win.opener = null;
    try {
      const res = await apiFetch<{ url: string }>(`/doctor/test-results/${id}/signed-url`);
      if (win) {
        win.location.href = res.url;
      } else {
        window.location.href = res.url;
      }
    } catch {
      win?.close();
      setOpenError(t('errors.network'));
    } finally {
      setBusy(null);
    }
  }

  const dateFormat = (iso: string, zone: string) =>
    new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
      dateStyle: 'medium',
      timeStyle: 'short', hour12: true,
      timeZone: zone,
    }).format(new Date(iso));

  if (loadError) {
    return (
      <section className="flex flex-col gap-4">
        <Link href="/today" className="text-sm text-primary underline">
          {t('record.back')}
        </Link>
        <p role="alert" className="text-sm text-destructive">
          {loadError}
        </p>
      </section>
    );
  }

  if (!record) {
    return <DetailSkeleton label={t('record.loading')} />;
  }

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link href="/today" className="text-sm text-primary underline">
          {t('record.back')}
        </Link>
        <h1 className="text-2xl font-semibold">{record.patient.fullName}</h1>
        <Link
          href={`/today/${record.patient.id}/prescriptions`}
          className="w-fit text-sm text-primary underline"
        >
          {t('record.prescriptionsLink')}
        </Link>
      </div>

      <div
        role="tablist"
        aria-label={t('record.tabsLabel')}
        className="flex flex-wrap gap-2 border-b"
      >
        {TABS.map((key) => (
          <button
            key={key}
            role="tab"
            type="button"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm ${
              tab === key
                ? 'border-primary font-medium'
                : 'border-transparent text-muted-foreground'
            }`}
          >
            {t(`record.tabs.${key}`)}
          </button>
        ))}
      </div>

      {tab === 'history' && (
        <div role="tabpanel" className="flex flex-col gap-4">
          {!record.medicalHistory && (
            <p className="text-muted-foreground">{t('record.history.empty')}</p>
          )}
          {record.medicalHistory && (
            <>
              <p className="text-sm text-muted-foreground">
                {t('record.history.version', {
                  version: record.medicalHistory.version,
                  date: dateFormat(record.medicalHistory.savedAt, record.timeZone),
                })}
              </p>
              <dl className="grid gap-4 sm:grid-cols-2">
                {SECTIONS.map((section) => (
                  <div key={section} className="rounded-lg border bg-card p-4">
                    <dt className="text-sm font-medium">{t(`record.history.${section}`)}</dt>
                    <dd className="mt-1 whitespace-pre-line text-sm">
                      {record.medicalHistory?.content[section] || t('record.history.none')}
                    </dd>
                  </div>
                ))}
              </dl>
            </>
          )}
        </div>
      )}

      {tab === 'visits' && (
        <div role="tabpanel">
          {record.visits.length === 0 && (
            <p className="text-muted-foreground">{t('record.visits.empty')}</p>
          )}
          {record.visits.length > 0 && (
            <ul className="flex flex-col divide-y rounded-lg border bg-card">
              {record.visits.map((visit) => (
                <li key={visit.id} className="flex flex-col gap-1 px-4 py-3 text-sm">
                  <span className="font-medium">{dateFormat(visit.startsAt, record.timeZone)}</span>
                  <span className="text-muted-foreground">
                    {tBookings(`status.${visit.status === 'no_show' ? 'noShow' : visit.status}`)}
                  </span>
                  <span>
                    {t('record.visits.complaint')}: {visit.complaint}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === 'tests' && (
        <div role="tabpanel" className="flex flex-col gap-3">
          <TestResultUploadForm
            patientId={patientId}
            visits={record.visits.map((visit) => ({ id: visit.id, label: dateFormat(visit.startsAt, record.timeZone) }))}
            onUploaded={load}
          />
          {openError && (
            <p role="alert" className="text-sm text-destructive">
              {openError}
            </p>
          )}
          {tests && tests.length === 0 && (
            <p className="text-muted-foreground">{t('record.tests.empty')}</p>
          )}
          {tests && tests.length > 0 && (
            <ul className="flex flex-col divide-y rounded-lg border bg-card">
              {tests.map((test) => (
                <li
                  key={test.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                >
                  <div className="flex flex-col gap-1">
                    <span className="font-medium" dir="ltr">
                      {test.fileName}
                    </span>
                    <span className="text-muted-foreground">
                      {dateFormat(test.createdAt, record.timeZone)}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={busy === test.id}
                    onClick={() => onOpen(test.id)}
                    className="rounded-md border px-3 py-1.5 text-sm hover:bg-muted disabled:opacity-50"
                  >
                    {t('record.tests.open')}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
