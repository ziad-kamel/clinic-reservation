import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class SearchPatientsQueryDto {
  @ApiProperty({
    minLength: 2,
    maxLength: 100,
    description: 'A name, or a phone number in any spelling (01…, +201…, 201…, 00201…)',
  })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  q!: string;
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
