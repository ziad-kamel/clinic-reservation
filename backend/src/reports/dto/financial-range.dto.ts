import { IsOptional, Matches } from 'class-validator';

/** Day for the daily report (YYYY-MM-DD, clinic time). Missing means today. */
export class DailyReportDto {
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'date must be YYYY-MM-DD.' })
  date?: string;
}

/** Month for the monthly report (YYYY-MM, clinic time). Missing means this month. */
export class MonthlyReportDto {
  @IsOptional()
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/, { message: 'month must be YYYY-MM.' })
  month?: string;
}
