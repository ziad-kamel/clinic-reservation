import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/auth.types';
import { DailyReportDto, MonthlyReportDto } from './dto/financial-range.dto';
import { ReportRangeDto } from './dto/report-range.dto';
import { ReportsService } from './reports.service';

/** Manager dashboard and reports (card 7.1). Super-admin and manager, as the menu shows (D-136). */
@ApiTags('manager-reports')
@Roles('super_admin', 'chef_admin', 'manager')
@Controller('manager')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('dashboard')
  dashboard(@CurrentUser() actor: AuthUser, @Query() query: ReportRangeDto) {
    return this.reports.dashboard(actor.clinicId, query);
  }

  @Get('reports/daily')
  daily(@CurrentUser() actor: AuthUser, @Query() query: DailyReportDto) {
    return this.reports.daily(actor.clinicId, query.date);
  }

  @Get('reports/monthly')
  monthly(@CurrentUser() actor: AuthUser, @Query() query: MonthlyReportDto) {
    return this.reports.monthly(actor.clinicId, query.month);
  }

  @Get('reports/offers')
  offers(@CurrentUser() actor: AuthUser, @Query() query: ReportRangeDto) {
    return this.reports.offers(actor.clinicId, query);
  }
}
