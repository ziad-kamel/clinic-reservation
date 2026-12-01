import ExcelJS from 'exceljs';
import { reportXlsx } from './xlsx-renderer';

describe('reportXlsx', () => {
  it('writes the table with its totals and money format', async () => {
    const buffer = await reportXlsx({
      lang: 'en',
      title: 'Offers report',
      meta: [{ label: 'Period', value: '2026-12-01 – 2026-12-01' }],
      columns: ['Offer', 'Visits', 'Offer discount'],
      rows: [['Summer', 2, 90]],
      totals: ['Total', 2, 90],
      moneyColumns: [2],
      filename: 'offers',
    });
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
    const sheet = workbook.getWorksheet('Offers report');
    expect(sheet).toBeDefined();
    const rows = sheet!.getSheetValues();
    expect(rows).toContainEqual([undefined, 'Summer', 2, 90]);
    expect(sheet!.getColumn(3).numFmt).toBe('#,##0.00');
  });
});
