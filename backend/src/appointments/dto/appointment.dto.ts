import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsISO8601, IsOptional, IsString, IsUUID, Length } from 'class-validator';

export class CreateAppointmentDto {
  @ApiProperty({ format: 'uuid', description: 'Doctor profile id, as listed by GET /doctors' })
  @IsUUID()
  doctorId!: string;

  @ApiProperty({ description: 'Start of the slot, as returned by GET /doctors/:id/availability' })
  @IsISO8601({ strict: true })
  startsAt!: string;

  @ApiProperty({ minLength: 2, maxLength: 1000 })
  @IsString()
  @Length(2, 1000)
  complaint!: string;

  @ApiPropertyOptional({ enum: ['ar', 'en'], default: 'ar', description: 'Language of the WhatsApp message' })
  @IsOptional()
  @IsIn(['ar', 'en'])
  locale?: 'ar' | 'en';
}

export class PricePreviewQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  doctorId!: string;
}
