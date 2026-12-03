import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength } from 'class-validator';

export class SearchPatientsQueryDto {
  @ApiPropertyOptional({
    minLength: 2,
    maxLength: 100,
    description:
      'A name, or a phone number in any spelling (01…, +201…, 201…, 00201…). Left out, every patient matches.',
  })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ format: 'uuid', description: 'Only patients of this patient type (D-218)' })
  @IsOptional()
  @IsUUID()
  patientTypeId?: string;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: 50,
    default: 50,
    description: 'Patients per page. The patients page asks for 10 (D-217).',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  pageSize?: number;
}

export class SetPatientTypeDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Patient type id, as listed by GET /staff/patient-types',
  })
  @IsUUID()
  patientTypeId!: string;

  @ApiPropertyOptional({
    maxLength: 120,
    description: 'Required when the patient type requires an organization name (D-219)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  organizationName?: string;
}
