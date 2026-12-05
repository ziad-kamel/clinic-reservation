import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength } from 'class-validator';

/** A chronic disease on the lab's list (card 12.12). Text is trimmed in the service. */
export class ChronicDiseaseDto {
  @ApiProperty({ maxLength: 100 })
  @IsString()
  @MaxLength(100)
  nameAr!: string;

  @ApiProperty({ maxLength: 100 })
  @IsString()
  @MaxLength(100)
  nameEn!: string;
}
