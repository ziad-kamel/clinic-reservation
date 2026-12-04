import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import { LAB_BOOKING_MAX_TESTS, LAB_GENDERS, type LabGender } from '../lab.rules';

/** The tests a booking holds (card 12.2). Each id is a test from the lab test list. */
export class LabBookingTestsDto {
  @ApiProperty({ type: [String], format: 'uuid', minItems: 1, maxItems: LAB_BOOKING_MAX_TESTS })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(LAB_BOOKING_MAX_TESTS)
  @IsUUID('all', { each: true })
  testIds!: string[];
}

/** The price preview at the front desk: which patient and which tests. Nothing is saved (card 12.2). */
export class StaffLabBookingDto extends LabBookingTestsDto {
  @ApiProperty({ format: 'uuid', description: 'The patient the tests are for' })
  @IsUUID()
  patientId!: string;
}

/** A lab booking made at the front desk. Gender is required and is saved on the patient (card 12.3). */
export class StaffLabBookDto extends StaffLabBookingDto {
  @ApiProperty({ enum: LAB_GENDERS })
  @IsIn(LAB_GENDERS)
  gender!: LabGender;
}

/** A lab booking made by the patient on the main page. Gender is required (card 12.3). */
export class PatientLabBookDto extends LabBookingTestsDto {
  @ApiProperty({ enum: LAB_GENDERS })
  @IsIn(LAB_GENDERS)
  gender!: LabGender;
}

/** Paging for the lab booked-tests list (card 12.3). */
export class LabBookingsQueryDto {
  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 50, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  pageSize?: number;
}
