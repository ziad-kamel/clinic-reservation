import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsString, IsUUID, Length, MaxLength } from 'class-validator';

/** A new patient signs up from the public site (card 2.1). The phone format is checked in the service (D-151). */
export class PatientRegisterDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  clinicId!: string;

  @ApiProperty({ minLength: 2, maxLength: 120 })
  @IsString()
  @Length(2, 120)
  fullName!: string;

  @ApiProperty({ example: '01001234567' })
  @IsString()
  @MaxLength(20)
  phone!: string;

  /** At least 8 characters for patients who choose their own password (D-152). */
  @ApiProperty({ minLength: 8, maxLength: 200 })
  @IsString()
  @Length(8, 200)
  password!: string;

  @ApiProperty({ description: 'Patient agreed to WhatsApp messages about their visits' })
  @IsBoolean()
  consentWhatsapp!: boolean;
}
