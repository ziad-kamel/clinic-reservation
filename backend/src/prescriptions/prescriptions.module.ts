import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PDF_RENDERER, PuppeteerPdfRenderer } from '../pdf/pdf-renderer';
import { PrescriptionPdfController } from './prescription-pdf.controller';
import { PrescriptionsController } from './prescriptions.controller';
import { PrescriptionsService } from './prescriptions.service';

/** Prescriptions with the 24-hour author lock (card 4.2) and printing (card 4.3). */
@Module({
  imports: [AuthModule],
  controllers: [PrescriptionsController, PrescriptionPdfController],
  providers: [PrescriptionsService, { provide: PDF_RENDERER, useClass: PuppeteerPdfRenderer }],
})
export class PrescriptionsModule {}
