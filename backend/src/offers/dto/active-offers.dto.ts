import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

/** Browsing is public, so the clinic comes from the query (the patient site knows it as CLINIC_ID). */
export class ActiveOffersQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  clinicId!: string;
}
