import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

export class UploadTestResultDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  patientId!: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'The visit this result belongs to, if any' })
  @IsOptional()
  @IsUUID()
  appointmentId?: string;
}
