'use client';

import { SectionTitle } from '@/components/dashboard/section-title';
import { UserCog } from 'lucide-react';
import { TableSkeleton } from './loading-shapes';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { useSession } from '@/components/dashboard/dashboard-shell';
import { apiFetch, ApiError } from '@/lib/api';
import type { Role } from '@/lib/roles';

type Specialty = { id: string; nameAr: string; nameEn: string };

type Account = {
  id: string;
  fullName: string;
  email: string;
  role: Role;
  isActive: boolean;
  createdAt: string;
  doctor?: { specialty: Specialty | null } | null;
};

type Issued = { account: Account; temporaryPassword: string };

type Notice = { name: string; password: string; created: boolean };

// Mirrors the backend rules in backend/src/accounts/account-rules.ts (D-48, D-139, D-234).
function creatableRoles(actorRole: Role): Role[] {
  if (actorRole === 'chef_admin') {
    return ['super_admin', 'manager', 'doctor', 'staff', 'marketer', 'lab'];
  }
  if (actorRole === 'super_admin') {
    return ['manager', 'doctor', 'staff', 'marketer', 'lab'];
  }
  if (actorRole === 'manager') {
    return ['doctor', 'staff', 'marketer', 'lab'];
  }
  return [];
}

export function AccountsScreen() {
  const t = useTranslations('accounts');
  const tRoles = useTranslations('roles');
  const locale = useLocale();
  const session = useSession();
  const actorRole = session.role as Role;
  const roleOptions = creatableRoles(actorRole);

  const [accounts, setAccounts] = useState<Account[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [specialties, setSpecialties] = useState<Specialty[]>([]);
  const [specialtyEditId, setSpecialtyEditId] = useState<string | null>(null);
  const [specialtyDraft, setSpecialtyDraft] = useState('');

  const loadAccounts = useCallback(async () => {
    try {
      setAccounts(await apiFetch<Account[]>('/admin/accounts'));
      setSpecialties(await apiFetch<Specialty[]>('/admin/specialties'));
      setLoadError(null);
    } catch {
      setLoadError(t('errors.load'));
    }
  }, [t]);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts]);

  async function onSaveSpecialty(account: Account) {
    setNotice(null);
    setBusy(account.id);
    try {
      await apiFetch(`/admin/doctors/${account.id}/specialty`, {
        method: 'PUT',
        body: { specialtyId: specialtyDraft === '' ? null : specialtyDraft },
      });
      setSpecialtyEditId(null);
      await loadAccounts();
    } catch (err) {
      setLoadError(explain(err));
    } finally {
      setBusy(null);
    }
  }

  function explain(err: unknown): string {
    if (err instanceof ApiError) {
      if (err.status === 409) return t('errors.duplicate');
      if (err.status === 403) return t('errors.forbidden');
      if (err.status === 404) return t('errors.notFound');
    }
    return t('errors.network');
  }

  async function onCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setFormError(null);
    setNotice(null);
    setBusy('create');
    try {
      const result = await apiFetch<Issued>('/admin/accounts', {
        method: 'POST',
        body: {
          fullName: String(data.get('fullName') ?? '').trim(),
          email: String(data.get('email') ?? '').trim(),
          role: String(data.get('role') ?? ''),
        },
      });
      setNotice({ name: result.account.fullName, password: result.temporaryPassword, created: true });
      form.reset();
      await loadAccounts();
    } catch (err) {
      setFormError(explain(err));
    } finally {
      setBusy(null);
    }
  }

  async function onToggle(account: Account) {
    setNotice(null);
    setBusy(account.id);
    try {
      await apiFetch(`/admin/accounts/${account.id}/${account.isActive ? 'disable' : 'enable'}`, { method: 'POST' });
      await loadAccounts();
    } catch (err) {
      setLoadError(explain(err));
    } finally {
      setBusy(null);
    }
  }

  async function onResetPassword(account: Account) {
    setNotice(null);
    setBusy(account.id);
    try {
      const result = await apiFetch<Issued>(`/admin/accounts/${account.id}/reset-password`, { method: 'POST' });
      setNotice({ name: result.account.fullName, password: result.temporaryPassword, created: false });
    } catch (err) {
      setLoadError(explain(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="flex flex-col gap-8">
      <div>
        <SectionTitle as="h1" icon={UserCog}>{t('title')}</SectionTitle>
        <p className="text-muted-foreground">{t('subtitle')}</p>
      </div>

      {notice && (
        <div role="status" className="flex flex-col gap-2 rounded-2xl border border-primary/40 bg-card p-5 text-sm">
          <p className="font-medium">
            {notice.created ? t('issued.created', { name: notice.name }) : t('issued.reset', { name: notice.name })}
          </p>
          <p>
            <code dir="ltr" className="rounded bg-muted px-2 py-1 font-mono text-base">
              {notice.password}
            </code>
          </p>
          <p className="text-muted-foreground">{t('issued.onceOnly')}</p>
        </div>
      )}

      {roleOptions.length > 0 && (
        <form onSubmit={onCreate} className="grid gap-4 rounded-2xl border bg-card p-6 shadow-sm shadow-navy/5 sm:grid-cols-2">
          <h2 className="text-lg font-semibold text-navy sm:col-span-2">{t('newTitle')}</h2>

          <label className="flex flex-col gap-1 text-sm">
            {t('fields.fullName')}
            <input name="fullName" required minLength={2} maxLength={120} className="h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none" />
          </label>

          <label className="flex flex-col gap-1 text-sm">
            {t('fields.email')}
            <input name="email" type="email" dir="ltr" required maxLength={254} className="h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none" />
          </label>

          <label className="flex flex-col gap-1 text-sm">
            {t('fields.role')}
            <select name="role" required defaultValue={roleOptions[0]} className="h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none">
              {roleOptions.map((role) => (
                <option key={role} value={role}>
                  {tRoles(role)}
                </option>
              ))}
            </select>
          </label>

          <div className="flex flex-col justify-end gap-2">
            <Button type="submit" disabled={busy === 'create'}>
              {busy === 'create' ? t('creating') : t('create')}
            </Button>
          </div>

          {formError && (
            <p role="alert" className="text-sm text-destructive sm:col-span-2">
              {formError}
            </p>
          )}
        </form>
      )}

      {loadError && (
        <p role="alert" className="text-sm text-destructive">
          {loadError}
        </p>
      )}

      {accounts === null && !loadError && <TableSkeleton label={t('loading')} columns={5} rows={4} />}

      {accounts && accounts.length === 0 && <p className="text-muted-foreground">{t('empty')}</p>}

      {accounts && accounts.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border bg-card shadow-sm shadow-navy/5">
          <table className="w-full min-w-[40rem] text-start text-sm">
            <thead className="border-b text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-3 text-start font-medium">{t('table.name')}</th>
                <th scope="col" className="px-4 py-3 text-start font-medium">{t('table.email')}</th>
                <th scope="col" className="px-4 py-3 text-start font-medium">{t('table.role')}</th>
                <th scope="col" className="px-4 py-3 text-start font-medium">{t('table.specialty')}</th>
                <th scope="col" className="px-4 py-3 text-start font-medium">{t('table.status')}</th>
                <th scope="col" className="px-4 py-3 text-start font-medium">{t('table.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((account) => {
                const isSelf = account.id === session.subjectId;
                const isDoctor = account.role === 'doctor';
                const editingSpecialty = specialtyEditId === account.id;
                const currentSpecialty = account.doctor?.specialty ?? null;
                return (
                  <tr key={account.id} className="border-b last:border-0">
                    <td className="px-4 py-3">{account.fullName}</td>
                    <td className="px-4 py-3" dir="ltr">{account.email}</td>
                    <td className="px-4 py-3">{tRoles(account.role)}</td>
                    <td className="px-4 py-3">
                      {!isDoctor && <span className="text-muted-foreground">—</span>}
                      {isDoctor && editingSpecialty && (
                        <select
                          value={specialtyDraft}
                          onChange={(e) => setSpecialtyDraft(e.target.value)}
                          aria-label={t('table.specialty')}
                          className="h-10 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
                        >
                          <option value="">{t('noSpecialty')}</option>
                          {specialties.map((s) => (
                            <option key={s.id} value={s.id}>
                              {locale === 'ar' ? s.nameAr : s.nameEn}
                            </option>
                          ))}
                        </select>
                      )}
                      {isDoctor && !editingSpecialty && (
                        <span>
                          {currentSpecialty
                            ? locale === 'ar'
                              ? currentSpecialty.nameAr
                              : currentSpecialty.nameEn
                            : t('noSpecialty')}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">{account.isActive ? t('status.active') : t('status.disabled')}</td>
                    <td className="flex flex-wrap gap-2 px-4 py-3">
                      {isDoctor && editingSpecialty && (
                        <>
                          <Button size="sm" disabled={busy === account.id} onClick={() => onSaveSpecialty(account)}>
                            {t('actions.save')}
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => setSpecialtyEditId(null)}>
                            {t('actions.cancel')}
                          </Button>
                        </>
                      )}
                      {isDoctor && !editingSpecialty && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setSpecialtyDraft(currentSpecialty?.id ?? '');
                            setSpecialtyEditId(account.id);
                          }}
                        >
                          {t('actions.specialty')}
                        </Button>
                      )}
                      {!editingSpecialty && (
                        <>
                          <Button variant="outline" size="sm" disabled={busy === account.id} onClick={() => onResetPassword(account)}>
                            {t('actions.resetPassword')}
                          </Button>
                          {!isSelf && (
                            <Button variant="outline" size="sm" disabled={busy === account.id} onClick={() => onToggle(account)}>
                              {account.isActive ? t('actions.disable') : t('actions.enable')}
                            </Button>
                          )}
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
