import { Controller, Get, Param, Query, Res, StreamableFile } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import type { AuthUser } from '../../auth/auth.types';
import { ExportReportDto } from './export-report.dto';
import { ReportsExportService } from './reports-export.service';

/** Report exports as PDF or Excel (card 7.4). Super-admin and manager, as the reports (D-198). */
@ApiTags('manager-reports')
@Roles('super_admin', 'manager')
@Controller('manager')
export class ReportsExportController {
  constructor(private readonly exports: ReportsExportService) {}

  @Get('reports/:type/export')
  async export(
    @CurrentUser() actor: AuthUser,
    @Param('type') type: string,
    @Query() query: ExportReportDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const file = await this.exports.export(actor.clinicId, { ...query, type });
    res.setHeader('Content-Type', file.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    return new StreamableFile(file.body);
  }
}
