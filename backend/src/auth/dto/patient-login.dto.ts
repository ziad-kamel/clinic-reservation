import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, IsUUID, Matches, MaxLength } from 'class-validator';

export class PatientLoginDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  clinicId!: string;

  /** Digits with an optional leading +. The Egyptian mobile check is added in card 2.1. */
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
