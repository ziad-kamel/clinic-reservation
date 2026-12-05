import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { PdfQueryDto } from '../../prescriptions/dto/prescription-pdf.dto';

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** The day of the lab-to-lab sheet, as YYYY-MM-DD in the clinic's time zone (card 12.11). */
export class OutsideReportQueryDto {
  @ApiProperty({ example: '2026-12-05' })
  @Matches(DAY_PATTERN, { message: 'date must be YYYY-MM-DD' })
  date!: string;
}

export class OutsideReportPdfQueryDto extends PdfQueryDto {
  @ApiProperty({ example: '2026-12-05' })
  @Matches(DAY_PATTERN, { message: 'date must be YYYY-MM-DD' })
  date!: string;
}

/** The note for one patient on the lab-to-lab sheet. An empty note clears it (card 12.11). */
export class SaveOutsideNoteDto {
  @ApiPropertyOptional({ maxLength: 500, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string | null;
}
