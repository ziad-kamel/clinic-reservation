import { escapeHtml, reportHtml } from './report-html';

describe('escapeHtml', () => {
  it('escapes markup in names so they cannot inject HTML', () => {
    expect(escapeHtml('<img src=x onerror="alert(1)">&')).toBe(
      '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;&amp;',
    );
  });
});

describe('reportHtml', () => {
  const doc = {
    lang: 'ar' as const,
    title: 'التقرير اليومي',
    meta: [{ label: 'الفترة', value: '2026-12-01' }],
    columns: ['المريض', 'الصافي'],
    rows: [['<b>سارة</b>', 360]],
    totals: ['الإجمالي العام', 360],
    moneyColumns: [1],
    filename: 'x',
  };

  it('is right-to-left for Arabic and escapes cells', () => {
    const html = reportHtml(doc);
    expect(html).toContain('dir="rtl"');
    expect(html).toContain('&lt;b&gt;سارة&lt;/b&gt;');
    expect(html).not.toContain('<b>سارة</b>');
    expect(html).toContain('360.00');
  });
});
