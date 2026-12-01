import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { LINE_KINDS, MAX_LINES, type LineKind } from '../prescription.rules';

export class PrescriptionLineDto {
  @ApiProperty({ enum: LINE_KINDS })
  @IsIn(LINE_KINDS)
  kind!: LineKind;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  medicine?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  dosage?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  frequency?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  duration?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  text?: string;
}

export class SavePrescriptionDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_LINES)
  @ValidateNested({ each: true })
  @Type(() => PrescriptionLineDto)
  lines!: PrescriptionLineDto[];
}
