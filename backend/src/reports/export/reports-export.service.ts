import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { PDF_RENDERER, type PdfRenderer } from '../../pdf/pdf-renderer';
import { ReportsService } from '../reports.service';
import {
  dailyDocument,
  monthlyDocument,
  offersDocument,
  type DailyResult,
  type Lang,
  type MonthlyResult,
  type OffersResult,
  type ReportDocument,
} from './report-document';
import { reportHtml } from './report-html';
import { reportXlsx } from './xlsx-renderer';

export type ReportType = 'daily' | 'monthly' | 'offers';

export interface ExportRequest {
  type: string;
  format: 'pdf' | 'xlsx' | 'html';
  lang?: Lang;
  date?: string;
  month?: string;
  from?: string;
  to?: string;
}

export interface ExportFile {
  body: Buffer;
  contentType: string;
  filename: string;
}

/**
 * Exports every report (card 7.4, FR-M6, D-200). Each export asks the same service method the screen uses
 * and draws the PDF or the Excel file from the same table, so the figures always match.
 */
@Injectable()
export class ReportsExportService {
  constructor(
    private readonly reports: ReportsService,
    @Inject(PDF_RENDERER) private readonly pdf: PdfRenderer,
  ) {}

  async export(clinicId: string, request: ExportRequest): Promise<ExportFile> {
    const lang: Lang = request.lang ?? 'en';
    const doc = await this.document(clinicId, request, lang);
    if (request.format === 'html') {
      // The print view: the same HTML the PDF is made from, opened in the browser's print dialog (D-201).
      return {
        body: Buffer.from(reportHtml(doc), 'utf8'),
        contentType: 'text/html; charset=utf-8',
        filename: `${doc.filename}.html`,
      };
    }
    if (request.format === 'xlsx') {
      return {
        body: await reportXlsx(doc),
        contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        filename: `${doc.filename}.xlsx`,
      };
    }
    return {
      body: await this.pdf.render(reportHtml(doc)),
      contentType: 'application/pdf',
      filename: `${doc.filename}.pdf`,
    };
  }

  private async document(
    clinicId: string,
    request: ExportRequest,
    lang: Lang,
  ): Promise<ReportDocument> {
    switch (request.type as ReportType) {
      case 'daily':
        return dailyDocument(
          (await this.reports.daily(clinicId, request.date)) as DailyResult,
          lang,
        );
      case 'monthly':
        return monthlyDocument(
          (await this.reports.monthly(clinicId, request.month)) as MonthlyResult,
          lang,
        );
      case 'offers': {
        if (!request.from || !request.to) {
          throw new BadRequestException('The offers report needs from and to dates.');
        }
        const result = await this.reports.offers(clinicId, { from: request.from, to: request.to });
        return offersDocument(result as OffersResult, lang);
      }
      default:
        throw new NotFoundException('Unknown report.');
    }
  }
}
