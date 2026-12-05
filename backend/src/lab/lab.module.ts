import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PdfModule } from '../pdf/pdf.module';
import { LabReportService } from './lab-report.service';
import { LabService } from './lab.service';
import { LabStaffController, MeLabController, StaffLabController } from './lab.controller';

/** Lab test booking (card 12.2), results (card 12.6) and printable results (card 12.7). */
@Module({
  imports: [AuthModule, PdfModule],
  controllers: [StaffLabController, MeLabController, LabStaffController],
  providers: [LabService, LabReportService],
})
export class LabModule {}
