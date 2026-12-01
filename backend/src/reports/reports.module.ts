import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PdfModule } from '../pdf/pdf.module';
import { ReportsController } from './reports.controller';
import { ReportsExportController } from './export/reports-export.controller';
import { ReportsExportService } from './export/reports-export.service';
import { ReportsService } from './reports.service';

/** Manager statistics and financial reports, all computed from stored snapshots (card 7.1, D-195). */
@Module({
  imports: [AuthModule, PdfModule],
  controllers: [ReportsController, ReportsExportController],
  providers: [ReportsService, ReportsExportService],
})
export class ReportsModule {}
