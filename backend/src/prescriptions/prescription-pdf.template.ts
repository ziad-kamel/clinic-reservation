/**
 * The printable prescription (card 4.3, FR-D5). Plain HTML with its own styles, so the PDF looks the same
 * wherever it is printed. Every value is escaped. Arabic gets right-to-left layout and an Arabic font.
 */

export type PdfLocale = 'ar' | 'en';

export interface PrescriptionPdfLine {
  kind: 'structured' | 'free_text';
  medicine: string | null;
  dosage: string | null;
  frequency: string | null;
  duration: string | null;
  freeText: string | null;
}

export interface PrescriptionPdfData {
  locale: PdfLocale;
  clinicName: string;
  doctorName: string;
  doctorSpecialty: string | null;
  patientName: string;
  date: string;
  lines: PrescriptionPdfLine[];
}

const LABELS = {
  en: {
    title: 'Prescription',
    doctor: 'Doctor',
    specialty: 'Specialty',
    patient: 'Patient',
    date: 'Date',
    dose: 'Dose',
    how: 'How often',
    duration: 'Duration',
    empty: 'No medicines.',
  },
  ar: {
    title: 'وصفة طبية',
    doctor: 'الطبيب',
    specialty: 'التخصص',
    patient: 'المريض',
    date: 'التاريخ',
    dose: 'الجرعة',
    how: 'عدد المرات',
    duration: 'المدة',
    empty: 'لا توجد أدوية.',
  },
} as const;

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function cell(value: string | null): string {
  return value ? escapeHtml(value) : '—';
}

export function renderPrescriptionHtml(data: PrescriptionPdfData): string {
  const t = LABELS[data.locale];
  const dir = data.locale === 'ar' ? 'rtl' : 'ltr';
  const font = data.locale === 'ar' ? "'Cairo'" : "'Inter'";
  const lines = data.lines
    .map((line, index) => {
      if (line.kind === 'free_text') {
        return `<li class="free"><span class="num">${index + 1}</span><span class="text">${cell(line.freeText)}</span></li>`;
      }
      return `<li><span class="num">${index + 1}</span>
        <div class="body">
          <div class="medicine">${cell(line.medicine)}</div>
          <div class="meta">${t.dose}: ${cell(line.dosage)} · ${t.how}: ${cell(line.frequency)} · ${t.duration}: ${cell(line.duration)}</div>
        </div>
      </li>`;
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
  ol { list-style: none; padding: 0; margin: 0; }
  li { display: flex; gap: 10px; padding: 10px 0; border-bottom: 1px solid #ddd; }
  .num { min-width: 22px; height: 22px; border-radius: 50%; background: #ccfbf1; color: #0f766e; text-align: center; font-weight: 700; line-height: 22px; }
  .body { flex: 1; }
  .medicine { font-weight: 700; font-size: 13pt; }
  .meta { color: #444; font-size: 11pt; margin-top: 2px; }
  .free .text { font-size: 12pt; padding-top: 2px; }
  .empty { color: #666; }
</style>
</head>
<body>
<header>
  <div>
    <div class="clinic">${escapeHtml(data.clinicName)}</div>
    <h1>${t.title}</h1>
  </div>
  <div>
    <dl>
      <dt>${t.doctor}</dt><dd>${escapeHtml(data.doctorName)}</dd>
      <dt>${t.specialty}</dt><dd>${cell(data.doctorSpecialty)}</dd>
    </dl>
  </div>
</header>
<dl>
  <dt>${t.patient}</dt><dd>${escapeHtml(data.patientName)}</dd>
  <dt>${t.date}</dt><dd>${escapeHtml(data.date)}</dd>
</dl>
<ol>
${lines || `<li class="empty">${t.empty}</li>`}
</ol>
</body>
</html>`;
}
