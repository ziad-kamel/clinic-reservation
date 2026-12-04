import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsUUID } from 'class-validator';
import { LAB_BOOKING_MAX_TESTS } from '../lab.rules';

/** The tests a booking holds (card 12.2). Each id is a test from the lab test list. */
export class LabBookingTestsDto {
  @ApiProperty({ type: [String], format: 'uuid', minItems: 1, maxItems: LAB_BOOKING_MAX_TESTS })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(LAB_BOOKING_MAX_TESTS)
  @IsUUID('all', { each: true })
  testIds!: string[];
}

/** A lab booking made at the front desk, for a stored patient (card 12.2). */
export class StaffLabBookingDto extends LabBookingTestsDto {
  @ApiProperty({ format: 'uuid', description: 'The patient the tests are for' })
  @IsUUID()
  patientId!: string;
}
