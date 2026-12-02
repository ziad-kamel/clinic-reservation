import ExcelJS from 'exceljs';
import { type ReportDocument } from './report-document';

const MONEY_FORMAT = '#,##0.00';

/** Writes the report as one Excel sheet, with the same rows and totals as the PDF (card 7.4). */
export async function reportXlsx(doc: ReportDocument): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.created = new Date();
  const sheet = workbook.addWorksheet(doc.title.slice(0, 31), {
    views: [{ rightToLeft: doc.lang === 'ar' }],
  });

  sheet.addRow([doc.title]).font = { bold: true, size: 14 };
  for (const item of doc.meta) {
    sheet.addRow([`${item.label}: ${item.value}`]);
  }
  sheet.addRow([]);

  const header = sheet.addRow(doc.columns);
  header.font = { bold: true };
  header.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEEEEEE' } };
  });

  for (const row of doc.rows) {
    sheet.addRow(row);
  }
  const totals = sheet.addRow(doc.totals);
  totals.font = { bold: true };
  for (const sub of doc.subtotals ?? []) {
    sheet.addRow([sub.label, ...sub.cells]);
  }

  doc.columns.forEach((_, index) => {
    const column = sheet.getColumn(index + 1);
    column.width = index === 0 ? 24 : 18;
    if (doc.moneyColumns.includes(index)) {
      column.numFmt = MONEY_FORMAT;
    }
  });

  const data = await workbook.xlsx.writeBuffer();
  return Buffer.from(data as ArrayBuffer);
}
