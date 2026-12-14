'use client';

import { SectionTitle } from '@/components/dashboard/section-title';
import { UserRound } from 'lucide-react';
import { DetailSkeleton } from './loading-shapes';
import { useCallback, useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { apiFetch, ApiError } from '@/lib/api';
import type { PatientSummary } from '@/components/dashboard/patients-screen';
import { TestResultsSection } from '@/components/dashboard/test-results-section';
import { HIDE_1_1_FEATURES } from '@/lib/version';

type PatientType = {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  discountPercent: number;
  requiresOrganizationName: boolean;
};

// organizationName is the stored organization of a patient of a type that requires one (D-219).
type PatientDetail = PatientSummary & {
  consentWhatsapp: boolean;
  createdAt: string;
  organizationName: string | null;
};

export function PatientScreen({ id }: Readonly<{ id: string }>) {
  const t = useTranslations('patients');
  const locale = useLocale();
  const [patient, setPatient] = useState<PatientDetail | null>(null);
  const [types, setTypes] = useState<PatientType[]>([]);
  const [selectedType, setSelectedType] = useState('');
  const [organization, setOrganization] = useState('');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [issuedPassword, setIssuedPassword] = useState<string | null>(null);
  const [passwordBusy, setPasswordBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [detail, typeList] = await Promise.all([
        apiFetch<PatientDetail>(`/staff/patients/${id}`),
        apiFetch<PatientType[]>('/staff/patient-types'),
      ]);
      setPatient(detail);
      setTypes(typeList);
      setSelectedType(detail.patientType.id);
      setOrganization(detail.organizationName ?? '');
      setLoadError(null);
    } catch (err) {
      setLoadError(
        err instanceof ApiError && err.status === 404 ? t('errors.notFound') : t('errors.network'),
      );
    }
  }, [id, t]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onSaveType() {
    setNotice(null);
    setBusy(true);
    try {
      const res = await apiFetch<{ repricedAppointments: number }>(`/staff/patients/${id}/type`, {
        method: 'PUT',
        body: {
          patientTypeId: selectedType,
          // Sent only for a type that needs it. Any other type clears the stored name (D-219).
          ...(selectedRequiresOrganization ? { organizationName: organization.trim() } : {}),
        },
      });
      setNotice(t('type.saved', { count: res.repricedAppointments }));
      await load();
    } catch (err) {
      setLoadError(
        err instanceof ApiError && err.status === 403
          ? t('errors.forbidden')
          : err instanceof ApiError && err.status === 400
            ? t('errors.organizationRequired')
            : t('errors.network'),
      );
    } finally {
      setBusy(false);
    }
  }

  async function onTemporaryPassword() {
    setNotice(null);
    setPasswordBusy(true);
    try {
      const res = await apiFetch<{ temporaryPassword: string }>(
        `/staff/patients/${id}/temporary-password`,
        {
          method: 'POST',
        },
      );
      setIssuedPassword(res.temporaryPassword);
    } catch (err) {
      setLoadError(
        err instanceof ApiError && err.status === 403 ? t('errors.forbidden') : t('errors.network'),
      );
    } finally {
      setPasswordBusy(false);
    }
  }

  if (loadError && !patient) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {loadError}
      </p>
    );
  }
  if (!patient) {
    return <DetailSkeleton label={t('loading')} />;
  }

  const typeName = (type: PatientType) => (locale === 'ar' ? type.nameAr : type.nameEn);
  const selectedRequiresOrganization =
    types.find((type) => type.id === selectedType)?.requiresOrganizationName ?? false;
  const organizationMissing = selectedRequiresOrganization && organization.trim() === '';
  const typeChanged = selectedType !== patient.patientType.id;
  const organizationChanged =
    selectedRequiresOrganization && organization.trim() !== (patient.organizationName ?? '');

  return (
    <section className="flex flex-col gap-8">
      <div>
        <SectionTitle as="h1" icon={UserRound}>{patient.fullName}</SectionTitle>
        <p className="text-muted-foreground" dir="ltr">
          {patient.phone}
        </p>
        {patient.organizationName && (
          <p className="text-sm">
            {t('organization.label')}: {patient.organizationName}
          </p>
        )}
      </div>

      {notice && (
        <p role="status" className="rounded-md border border-primary/40 bg-card p-3 text-sm">
          {notice}
        </p>
      )}
      {loadError && (
        <p role="alert" className="text-sm text-destructive">
          {loadError}
        </p>
      )}

      <section
        aria-labelledby="type-title"
        className="flex flex-col gap-4 rounded-2xl border bg-card p-6 shadow-sm shadow-navy/5"
      >
        <h2 id="type-title" className="text-lg font-semibold text-navy">
          {t('type.title')}
        </h2>
        <p className="text-sm text-muted-foreground">{t('type.hint')}</p>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-sm">
            {t('type.label')}
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
            >
              {types.map((type) => (
                <option key={type.id} value={type.id}>
                  {typeName(type)} ({type.discountPercent}%)
                </option>
              ))}
            </select>
          </label>
          {selectedRequiresOrganization && (
            <label className="flex flex-col gap-1 text-sm">
              {t('organization.input')}
              <input
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                required
                maxLength={120}
                aria-invalid={organizationMissing}
                className="h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
              />
              <span className="text-xs text-muted-foreground">{t('organization.hint')}</span>
            </label>
          )}
          <Button
            onClick={onSaveType}
            disabled={busy || organizationMissing || (!typeChanged && !organizationChanged)}
          >
            {busy ? t('type.saving') : t('type.save')}
          </Button>
        </div>
      </section>
      <section
        aria-labelledby="password-title"
        className="flex flex-col gap-4 rounded-2xl border bg-card p-6 shadow-sm shadow-navy/5"
      >
        <h2 id="password-title" className="text-lg font-semibold text-navy">
          {t('password.title')}
        </h2>
        <p className="text-sm text-muted-foreground">{t('password.hint')}</p>
        {issuedPassword && (
          <div
            role="status"
            className="flex flex-col gap-2 rounded-xl border border-primary/40 bg-accent p-4 text-sm"
          >
            <p className="font-medium">{t('password.issued')}</p>
            <p>
              <code dir="ltr" className="rounded bg-muted px-2 py-1 font-mono text-base">
                {issuedPassword}
              </code>
            </p>
            <p className="text-muted-foreground">{t('password.onceOnly')}</p>
          </div>
        )}
        <div>
          <Button variant="outline" onClick={onTemporaryPassword} disabled={passwordBusy}>
            {passwordBusy ? t('password.busy') : t('password.button')}
          </Button>
        </div>
      </section>
      {/* Test result upload and view are hidden in 1.1 with the lab results (D-277). */}
      {!HIDE_1_1_FEATURES && <TestResultsSection patientId={patient.id} />}
    </section>
  );
}
