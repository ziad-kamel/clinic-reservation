import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { LAB_FORMULA_KEYS, type LabFormula } from '../lab-formulas';

export const LAB_TEST_KINDS = ['single', 'panel', 'calculated'] as const;

/** One lab test in the management page (card 12.8). Text is trimmed in the service. */
export class LabTestDto {
  @ApiProperty({ maxLength: 100 })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  nameAr!: string;

  @ApiProperty({ maxLength: 100 })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  nameEn!: string;

  @ApiProperty({ minimum: 0, maximum: 1000000 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(1000000)
  price!: number;

  @ApiPropertyOptional({ maxLength: 30, description: 'The unit of the value, such as g/dL' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  unit?: string | null;

  @ApiPropertyOptional({ maxLength: 100, description: 'The normal range for a male patient' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  normalRangeMale?: string | null;

  @ApiPropertyOptional({ maxLength: 100, description: 'The normal range for a female patient' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  normalRangeFemale?: string | null;

  @ApiPropertyOptional({ enum: LAB_TEST_KINDS, default: 'single' })
  @IsOptional()
  @IsIn(LAB_TEST_KINDS)
  kind?: (typeof LAB_TEST_KINDS)[number];

  @ApiPropertyOptional({ enum: LAB_FORMULA_KEYS, description: 'Only for a calculated test' })
  @IsOptional()
  @IsIn(LAB_FORMULA_KEYS)
  formula?: LabFormula | null;

  @ApiPropertyOptional({ type: [String], format: 'uuid', description: 'Only for a panel' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @IsUUID('all', { each: true })
  panelTestIds?: string[];

  @ApiPropertyOptional({
    type: [String],
    format: 'uuid',
    description: 'Only for a calculated test, in the order its formula uses them',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(3)
  @IsUUID('all', { each: true })
  sourceTestIds?: string[];
}

/** Adds a test to the main list or takes it off (card B). */
export class SetMainLabTestDto {
  @ApiProperty({ description: 'true to add the test to the main list, false to take it off' })
  @IsBoolean()
  main!: boolean;
}
