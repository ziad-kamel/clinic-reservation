import { Module } from '@nestjs/common';
import { PDF_RENDERER, PuppeteerPdfRenderer } from './pdf-renderer';

/** One shared headless Chromium for every PDF in the API (prescriptions, reports). */
@Module({
  providers: [{ provide: PDF_RENDERER, useClass: PuppeteerPdfRenderer }],
  exports: [PDF_RENDERER],
})
export class PdfModule {}
