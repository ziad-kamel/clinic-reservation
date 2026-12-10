import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, Matches } from 'class-validator';

/** The clinic day to compute paychecks for, as YYYY-MM-DD in the clinic's timezone. Defaults to today. */
export class DoctorPaychecksQueryDto {
  @ApiPropertyOptional({ example: '2026-12-10' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'date must be YYYY-MM-DD' })
  date?: string;
}
