import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsUUID, Max, Min } from 'class-validator';
import { MAX_STARS, MIN_STARS } from '../rating.rules';

export class CreateRatingDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  appointmentId!: string;

  @ApiProperty({ minimum: MIN_STARS, maximum: MAX_STARS })
  @IsInt()
  @Min(MIN_STARS)
  @Max(MAX_STARS)
  stars!: number;
}
