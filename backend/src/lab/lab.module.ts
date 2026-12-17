import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PdfModule } from '../pdf/pdf.module';
import { LabChronicDiseasesService } from './lab-chronic.service';
import { LabOutsideService } from './lab-outside.service';
import { LabReportService } from './lab-report.service';
import { LabService } from './lab.service';
import { LabDayService } from './lab-day.service';
import { LabTestsService } from './lab-tests.service';
import {
  LabStaffController,
  MainLabTestsController,
  MeLabController,
  StaffLabController,
} from './lab.controller';

/** Lab test booking (card 12.2), results (card 12.6) and printable results (card 12.7). */
@Module({
  imports: [AuthModule, PdfModule],
  controllers: [StaffLabController, MeLabController, LabStaffController, MainLabTestsController],
  providers: [
    LabService,
    LabDayService,
    LabReportService,
    LabTestsService,
    LabOutsideService,
    LabChronicDiseasesService,
  ],
})
export class LabModule {}
