import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { MAX_STARS, MIN_STARS } from '../rating.rules';

export class CreateRatingDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'The completed visit to rate. Send this or doctorId, not both.',
  })
  @IsOptional()
  @IsUUID()
  appointmentId?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'The doctor to rate without a visit (once per doctor). Send this or appointmentId, not both.',
  })
  @IsOptional()
  @IsUUID()
  doctorId?: string;

  @ApiProperty({ minimum: MIN_STARS, maximum: MAX_STARS })
  @IsInt()
  @Min(MIN_STARS)
  @Max(MAX_STARS)
  stars!: number;
}
