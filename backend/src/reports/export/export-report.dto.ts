import { IsIn, IsOptional, Matches } from 'class-validator';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Query for GET /manager/reports/:type/export. The same dates as the screen; lang picks the labels. */
export class ExportReportDto {
  @IsIn(['pdf', 'xlsx', 'html'], { message: 'format must be pdf, xlsx or html.' })
  format!: 'pdf' | 'xlsx' | 'html';

  @IsOptional()
  @IsIn(['ar', 'en'])
  lang?: 'ar' | 'en';

  @IsOptional()
  @Matches(DATE, { message: 'date must be YYYY-MM-DD.' })
  date?: string;

  @IsOptional()
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/, { message: 'month must be YYYY-MM.' })
  month?: string;

  @IsOptional()
  @Matches(DATE, { message: 'from must be YYYY-MM-DD.' })
  from?: string;

  @IsOptional()
  @Matches(DATE, { message: 'to must be YYYY-MM-DD.' })
  to?: string;
}
