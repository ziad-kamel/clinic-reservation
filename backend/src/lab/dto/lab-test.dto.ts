import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNumber, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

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
}
