import { ApiProperty } from '@nestjs/swagger';
import { IsDateString } from 'class-validator';

export class RescheduleAppointmentDto {
  @ApiProperty({
    example: '2026-12-20T09:00:00.000Z',
    description: 'The new start time, as an ISO 8601 instant. It must be one of the doctor\'s free slots.',
  })
  @IsDateString()
  startsAt!: string;
}
