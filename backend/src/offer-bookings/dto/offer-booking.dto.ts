import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsISO8601, IsOptional, IsString, IsUUID, Matches } from 'class-validator';

/** A guest's booking of a general offer: the name and phone they type. Checked in checkOfferBookingInput. */
export class GuestOfferBookingDto {
  @ApiProperty({ format: 'uuid', description: 'The clinic the offer belongs to' })
  @IsUUID()
  clinicId!: string;

  @ApiProperty({ maxLength: 80 })
  @IsOptional()
  @IsString()
  fullName?: string;

  @ApiProperty({ example: '+201001234567' })
  @IsOptional()
  @IsString()
  phone?: string;
}

/** A guest's booking of a lab offer (D-353): the name, phone and gender they type. */
export class GuestLabOfferBookingDto extends GuestOfferBookingDto {
  @ApiProperty({ enum: ['male', 'female'], description: 'The gender the tests are read against' })
  @IsOptional()
  @IsString()
  gender?: string;
}

/** A guest's booking of a doctor offer (D-355): the name, phone and gender they type, then the doctor and the window. */
export class GuestDoctorOfferBookingDto extends GuestLabOfferBookingDto {
  @ApiProperty({ enum: ['male', 'female'] })
  @IsIn(['male', 'female'])
  declare gender: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  doctorId!: string;

  @ApiProperty({ example: '2026-12-27', description: 'YYYY-MM-DD in the clinic time zone' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'date must be YYYY-MM-DD' })
  date!: string;

  @ApiProperty({ description: 'The start of the working window the guest picked (ISO 8601)' })
  @IsISO8601()
  windowStartsAt!: string;
}

/** The staff list of one clinic day, in the clinic's time zone. */
export class OfferBookingsDayQueryDto {
  @ApiProperty({ example: '2026-12-24', description: 'YYYY-MM-DD in the clinic time zone' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'date must be YYYY-MM-DD' })
  date!: string;
}
