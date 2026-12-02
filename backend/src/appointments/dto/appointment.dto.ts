import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsISO8601, IsOptional, IsString, IsUUID, Length } from 'class-validator';

export const BOOKING_KINDS = ['appointment', 'consultation'] as const;
export type BookingKind = (typeof BOOKING_KINDS)[number];

export class CreateAppointmentDto {
  @ApiProperty({ format: 'uuid', description: 'Doctor profile id, as listed by GET /doctors' })
  @IsUUID()
  doctorId!: string;

  @ApiProperty({ description: 'Start of the slot, as returned by GET /doctors/:id/availability' })
  @IsISO8601({ strict: true })
  startsAt!: string;

  /** Required for an appointment. A consultation asks for no complaint (D-205). */
  @ApiPropertyOptional({
    minLength: 2,
    maxLength: 1000,
    description: 'Required for an appointment, not for a consultation',
  })
  @IsOptional()
  @IsString()
  @Length(2, 1000)
  complaint?: string;

  @ApiPropertyOptional({ enum: BOOKING_KINDS, default: 'appointment' })
  @IsOptional()
  @IsIn(BOOKING_KINDS)
  kind?: BookingKind;

  @ApiPropertyOptional({
    enum: ['ar', 'en'],
    default: 'ar',
    description: 'Language of the WhatsApp message',
  })
  @IsOptional()
  @IsIn(['ar', 'en'])
  locale?: 'ar' | 'en';
}

export class PricePreviewQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  doctorId!: string;

  @ApiPropertyOptional({ enum: BOOKING_KINDS, default: 'appointment' })
  @IsOptional()
  @IsIn(BOOKING_KINDS)
  kind?: BookingKind;
}
