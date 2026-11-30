import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID, Matches } from 'class-validator';

// Browsing is public, so the clinic comes from the query (the patient site knows it as CLINIC_ID).

export class DoctorListQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  clinicId!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  specialtyId?: string;
}

export class DateQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  clinicId!: string;

  @ApiProperty({ example: '2026-12-10', description: 'Clinic-local date, YYYY-MM-DD' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date!: string;
}

export class MonthQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  clinicId!: string;

  @ApiProperty({ example: '2026-12', description: 'Clinic-local month, YYYY-MM' })
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/)
  month!: string;
}
