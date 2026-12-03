import { type ReportDocument } from './report-document';

/** Escapes a value for HTML. Every cell goes through this, so names cannot inject markup. */
export function escapeHtml(value: string | number): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const formatCell = (value: string | number, money: boolean) =>
  money && typeof value === 'number' ? value.toFixed(2) : escapeHtml(value);

/** The A4 page for a report. Arabic is right-to-left with the Cairo font (as the prescription page does). */
export function reportHtml(doc: ReportDocument): string {
  const rtl = doc.lang === 'ar';
  const font = rtl ? "'Cairo'" : "'Inter'";
  const isMoney = (index: number) => doc.moneyColumns.includes(index);
  const head = doc.columns
    .map((c, i) => `<th class="${isMoney(i) ? 'num' : ''}">${escapeHtml(c)}</th>`)
    .join('');
  const body = doc.rows
    .map(
      (row) =>
        `<tr>${row.map((c, i) => `<td class="${isMoney(i) ? 'num' : ''}">${formatCell(c, isMoney(i))}</td>`).join('')}</tr>`,
    )
    .join('');
  const foot = doc.totals
    .map((c, i) => `<td class="${isMoney(i) ? 'num' : ''}">${formatCell(c, isMoney(i))}</td>`)
    .join('');
  const subFoot = (doc.subtotals ?? [])
    .map(
      (sub) =>
        `<tr><td>${escapeHtml(sub.label)}</td>${sub.cells
          .map(
            (c, i) =>
              `<td class="${isMoney(i + 1) ? 'num' : ''}">${formatCell(c, isMoney(i + 1))}</td>`,
          )
          .join('')}</tr>`,
    )
    .join('');
  const listing = doc.listing;
  const listingHtml = listing
    ? `<h2>${escapeHtml(listing.title)}</h2>
<table>
  <thead><tr>${listing.columns
    .map((c, i) => `<th class="${listing.moneyColumns.includes(i) ? 'num' : ''}">${escapeHtml(c)}</th>`)
    .join('')}</tr></thead>
  <tbody>${listing.rows
    .map(
      (row) =>
        `<tr>${row
          .map(
            (c, i) =>
              `<td class="${listing.moneyColumns.includes(i) ? 'num' : ''}">${formatCell(c, listing.moneyColumns.includes(i))}</td>`,
          )
          .join('')}</tr>`,
    )
    .join('')}</tbody>
</table>`
    : '';
  const meta = doc.meta
    .map((m) => `<p><strong>${escapeHtml(m.label)}:</strong> ${escapeHtml(m.value)}</p>`)
    .join('');
  return `<!doctype html>
<html lang="${rtl ? 'ar' : 'en'}" dir="${rtl ? 'rtl' : 'ltr'}">
<head>
<meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;700&family=Inter:wght@400;600;700&display=swap">
<style>
  body { font-family: ${font}, sans-serif; color: #111; font-size: 11px; }
  h1 { font-size: 18px; margin: 0 0 6px; }
  p { margin: 2px 0; }
  table { width: 100%; border-collapse: collapse; margin-top: 12px; }
  th, td { border: 1px solid #999; padding: 4px 6px; vertical-align: top; }
  th { background: #eee; text-align: start; }
  td.num, th.num { text-align: end; white-space: nowrap; }
  tfoot td { font-weight: 700; background: #f6f6f6; }
  h2 { font-size: 14px; margin: 18px 0 0; }
</style>
</head>
<body>
<h1>${escapeHtml(doc.title)}</h1>
${meta}
<table>
  <thead><tr>${head}</tr></thead>
  <tbody>${body}</tbody>
  <tfoot><tr>${foot}</tr>${subFoot}</tfoot>
</table>
${listingHtml}
</body>
</html>`;
}
