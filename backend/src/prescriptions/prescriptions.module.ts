import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PdfModule } from '../pdf/pdf.module';
import { PrescriptionPdfController } from './prescription-pdf.controller';
import { PrescriptionsController } from './prescriptions.controller';
import { PrescriptionsService } from './prescriptions.service';

/** Prescriptions with the 24-hour author lock (card 4.2) and printing (card 4.3). */
@Module({
  imports: [AuthModule, PdfModule],
  controllers: [PrescriptionsController, PrescriptionPdfController],
  providers: [PrescriptionsService],
})
export class PrescriptionsModule {}
