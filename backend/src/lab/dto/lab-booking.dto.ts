import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import {
  LAB_BOOKING_MAX_TESTS,
  LAB_GENDERS,
  LAB_RESULT_FLAGS,
  type LabGender,
  type LabResultFlag,
} from '../lab.rules';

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

  /** The chronic diseases the patient has, picked from the lab's list (card 12.12). Optional. */
  @ApiPropertyOptional({ type: [String], format: 'uuid', maxItems: 20 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsUUID('all', { each: true })
  chronicDiseaseIds?: string[];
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

/** The lab's patient search on the booking form: a name or a phone number (card 12.4). */
export class LabPatientSearchQueryDto {
  @ApiPropertyOptional({ minLength: 2, maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;
}

/** One test's value and its flag, entered by the lab (card 12.6). */
export class SaveLabResultDto {
  @ApiProperty({ minLength: 1, maxLength: 500, description: 'The result, as the lab writes it' })
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  value!: string;

  @ApiProperty({ enum: LAB_RESULT_FLAGS })
  @IsIn(LAB_RESULT_FLAGS)
  flag!: LabResultFlag;
}

/** A new patient registered from the lab booking form (card 12.4). */
export class CreateLabPatientDto {
  @ApiProperty({ minLength: 2, maxLength: 120 })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  fullName!: string;

  @ApiProperty({ description: 'An Egyptian mobile number, in any spelling' })
  @IsString()
  @MinLength(10)
  @MaxLength(20)
  phone!: string;
}
