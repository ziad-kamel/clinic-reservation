import { escapeHtml, type PdfLocale } from '../prescriptions/prescription-pdf.template';
import type { LabGender } from './lab.rules';

/**
 * The lab-to-lab sheet (card 12.11). It goes with the blood to the other lab. Each test name is a heading, and under it
 * is a row per patient with the patient's name, phone, gender and the note saved for that patient. Every value is escaped.
 * Arabic gets right-to-left layout and an Arabic font.
 */

export interface OutsideReportPatient {
  fullName: string;
  phone: string;
  gender: LabGender | null;
  note: string | null;
}

export interface OutsideReportGroup {
  nameAr: string;
  nameEn: string;
  patients: OutsideReportPatient[];
}

export interface OutsideReportData {
  locale: PdfLocale;
  clinicName: string;
  dayLabel: string;
  groups: OutsideReportGroup[];
}

const LABELS = {
  en: {
    title: 'Lab-to-lab tests',
    day: 'Date',
    test: 'Test',
    patient: 'Patient',
    phone: 'Phone',
    gender: 'Gender',
    note: 'Note',
    male: 'Male',
    female: 'Female',
    none: 'No tests on this day.',
  },
  ar: {
    title: 'تحاليل تُرسل إلى معمل آخر',
    day: 'التاريخ',
    test: 'التحليل',
    patient: 'المريض',
    phone: 'الهاتف',
    gender: 'النوع',
    note: 'ملاحظة',
    male: 'ذكر',
    female: 'أنثى',
    none: 'لا توجد تحاليل في هذا اليوم.',
  },
} as const;

const dash = '—';

export function renderOutsideReportHtml(data: OutsideReportData): string {
  const t = LABELS[data.locale];
  const dir = data.locale === 'ar' ? 'rtl' : 'ltr';
  const font = data.locale === 'ar' ? "'Cairo'" : "'Inter'";

  const sections = data.groups
    .map((group) => {
      const name = data.locale === 'ar' ? group.nameAr : group.nameEn;
      const rows = group.patients
        .map(
          (patient) => `<tr>
        <td>${escapeHtml(patient.fullName)}</td>
        <td><span dir="ltr">${escapeHtml(patient.phone)}</span></td>
        <td>${patient.gender ? t[patient.gender] : dash}</td>
        <td class="note">${patient.note ? escapeHtml(patient.note) : ''}</td>
      </tr>`,
        )
        .join('\n');
      return `<section>
  <h2>${escapeHtml(name)} <span class="count">${group.patients.length}</span></h2>
  <table>
    <thead><tr><th>${t.patient}</th><th>${t.phone}</th><th>${t.gender}</th><th>${t.note}</th></tr></thead>
    <tbody>
${rows}
    </tbody>
  </table>
</section>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="${data.locale}" dir="${dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;700&family=Inter:wght@400;600;700&display=swap">
<style>
  body { font-family: ${font}, sans-serif; color: #111; margin: 0; font-size: 11pt; }
  header { border-bottom: 2px solid #0f766e; padding-bottom: 10px; margin-bottom: 14px; }
  h1 { font-size: 18pt; margin: 0; color: #0f766e; }
  .clinic { font-size: 13pt; font-weight: 700; }
  .day { color: #555; margin-top: 4px; }
  section { margin-bottom: 18px; break-inside: avoid; }
  h2 { font-size: 13pt; margin: 0 0 6px; }
  .count { color: #555; font-weight: 400; font-size: 10pt; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: start; color: #555; font-weight: 600; border-bottom: 2px solid #ccc; padding: 5px 8px; }
  td { border-bottom: 1px solid #ddd; padding: 7px 8px; vertical-align: top; }
  .note { min-width: 30%; }
</style>
</head>
<body>
<header>
  <div class="clinic">${escapeHtml(data.clinicName)}</div>
  <h1>${t.title}</h1>
  <div class="day">${t.day}: ${escapeHtml(data.dayLabel)}</div>
</header>
${sections || `<p>${t.none}</p>`}
</body>
</html>`;
}
