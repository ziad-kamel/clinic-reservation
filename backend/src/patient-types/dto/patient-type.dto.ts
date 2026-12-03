import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsNumber, IsOptional, IsString, Length, Matches, Max, Min } from 'class-validator';

/** The discount is a percentage off the doctor price (FR-A2). Stored as Decimal(5,2). */
export class PatientTypeNamesDto {
  @ApiProperty({ minLength: 2, maxLength: 120 })
  @IsString()
  @Length(2, 120)
  nameAr!: string;

  @ApiProperty({ minLength: 2, maxLength: 120 })
  @IsString()
  @Length(2, 120)
  nameEn!: string;

  @ApiProperty({ minimum: 0, maximum: 100, description: 'Percentage off the doctor price' })
  @IsNumber({ allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  discountPercent!: number;

  @ApiPropertyOptional({ description: 'Staff must enter an organization name when they set this type (D-219)' })
  @IsOptional()
  @IsBoolean()
  requiresOrganizationName?: boolean;
}

/** A stable code such as "company". It can't change after creation, because reports use it. */
export class CreatePatientTypeDto extends PatientTypeNamesDto {
  @ApiProperty({ example: 'company', description: 'Lowercase letters, digits and underscores' })
  @IsString()
  @Matches(/^[a-z][a-z0-9_]{1,39}$/)
  code!: string;
}

export class UpdatePatientTypeDto extends PatientTypeNamesDto {}
