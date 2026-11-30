import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, IsUUID, Matches, MaxLength } from 'class-validator';

export class PatientLoginDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  clinicId!: string;

  /** Any spelling of an Egyptian mobile (01…, +201…, 00201…). The service normalises it (D-151). */
  @ApiProperty({ example: '+201001234567' })
  @IsString()
  @Matches(/^\+?[0-9]{7,15}$/)
  phone!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  password!: string;
}
