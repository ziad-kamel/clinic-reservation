import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, Matches } from 'class-validator';

export class LabDayQueryDto {
  @ApiPropertyOptional({
    example: '2026-12-17',
    description: 'A clinic-local day (YYYY-MM-DD). Leave out for today.',
  })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date?: string;
}
