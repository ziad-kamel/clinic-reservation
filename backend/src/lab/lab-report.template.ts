import { escapeHtml, type PdfLocale } from '../prescriptions/prescription-pdf.template';
import type { LabGender, LabResultFlag } from './lab.rules';

/**
 * The printable lab results report (card 12.7). Plain HTML with its own styles, like the prescription (card 4.3).
 * It shows each test with its value, its normal range for the patient's gender (card 12.12) and its flag.
 * Every value is escaped. Arabic gets right-to-left layout and an Arabic font.
 */

export interface LabReportTest {
  nameAr: string;
  nameEn: string;
  value: string;
  flag: LabResultFlag | null;
  /** The normal range for the patient's gender (card 12.12). Null when none is set. */
  normalRange: string | null;
}

export interface LabReportData {
  locale: PdfLocale;
  clinicName: string;
  patientName: string;
  patientPhone: string;
  patientGender: LabGender | null;
  bookingDate: string;
  resultsDate: string;
  tests: LabReportTest[];
}

const LABELS = {
  en: {
    title: 'Laboratory results',
    patient: 'Patient',
    phone: 'Phone',
    gender: 'Gender',
    bookedOn: 'Booked on',
    resultsOn: 'Results published',
    test: 'Test',
    result: 'Result',
    range: 'Normal range',
    flag: 'Flag',
    male: 'Male',
    female: 'Female',
    flags: { high: 'High', normal: 'Normal', low: 'Low' },
  },
  ar: {
    title: 'نتائج التحاليل',
    patient: 'المريض',
    phone: 'الهاتف',
    gender: 'النوع',
    bookedOn: 'تاريخ الحجز',
    resultsOn: 'تاريخ نشر النتائج',
    test: 'التحليل',
    result: 'النتيجة',
    range: 'المدى الطبيعي',
    flag: 'الدلالة',
    male: 'ذكر',
    female: 'أنثى',
    flags: { high: 'مرتفع', normal: 'طبيعي', low: 'منخفض' },
  },
} as const;

const dash = '—';

export function renderLabReportHtml(data: LabReportData): string {
  const t = LABELS[data.locale];
  const dir = data.locale === 'ar' ? 'rtl' : 'ltr';
  const font = data.locale === 'ar' ? "'Cairo'" : "'Inter'";
  const gender = data.patientGender ? t[data.patientGender] : dash;

  const rows = data.tests
    .map((test) => {
      const name = data.locale === 'ar' ? test.nameAr : test.nameEn;
      const flag = test.flag
        ? `<span class="flag ${test.flag}">${t.flags[test.flag]}</span>`
        : dash;
      return `<tr>
        <td class="name">${escapeHtml(name)}</td>
        <td class="value">${test.value ? `<span dir="ltr">${escapeHtml(test.value)}</span>` : dash}</td>
        <td class="range">${test.normalRange ? `<span dir="ltr">${escapeHtml(test.normalRange)}</span>` : dash}</td>
        <td class="flagcell">${flag}</td>
      </tr>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="${data.locale}" dir="${dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;700&family=Inter:wght@400;600;700&display=swap">
<style>
  body { font-family: ${font}, sans-serif; color: #111; margin: 0; font-size: 12pt; }
  header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f766e; padding-bottom: 10px; }
  h1 { font-size: 20pt; margin: 0; color: #0f766e; }
  .clinic { font-size: 14pt; font-weight: 700; }
  dl { display: grid; grid-template-columns: auto 1fr; gap: 4px 12px; margin: 16px 0; }
  dt { color: #555; }
  dd { margin: 0; font-weight: 600; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th { text-align: start; color: #555; font-weight: 600; border-bottom: 2px solid #ccc; padding: 6px 8px; }
  td { border-bottom: 1px solid #ddd; padding: 8px; vertical-align: top; }
  .name { font-weight: 700; }
  .value { white-space: pre-wrap; font-variant-numeric: tabular-nums; }
  .range { color: #555; white-space: pre-wrap; }
  .flag { font-weight: 700; }
  .flag.high { color: #b91c1c; }
  .flag.low { color: #1d4ed8; }
  .flag.normal { color: #166534; }
</style>
</head>
<body>
<header>
  <div>
    <div class="clinic">${escapeHtml(data.clinicName)}</div>
    <h1>${t.title}</h1>
  </div>
</header>
<dl>
  <dt>${t.patient}</dt><dd>${escapeHtml(data.patientName)}</dd>
  <dt>${t.phone}</dt><dd><span dir="ltr">${escapeHtml(data.patientPhone)}</span></dd>
  <dt>${t.gender}</dt><dd>${gender}</dd>
  <dt>${t.bookedOn}</dt><dd>${escapeHtml(data.bookingDate)}</dd>
  <dt>${t.resultsOn}</dt><dd>${escapeHtml(data.resultsDate)}</dd>
</dl>
<table>
  <thead>
    <tr><th>${t.test}</th><th>${t.result}</th><th>${t.range}</th><th>${t.flag}</th></tr>
  </thead>
  <tbody>
${rows}
  </tbody>
</table>
</body>
</html>`;
}
