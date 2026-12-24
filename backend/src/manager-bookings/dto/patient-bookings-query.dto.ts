import { IsOptional, Matches } from 'class-validator';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Query for the Patient bookings tab. from and to are inclusive days in the clinic's time zone, by the day the booking
 * was made. Leave both out for all time. A month is sent as its first and last day.
 */
export class PatientBookingsQueryDto {
  @IsOptional()
  @Matches(DATE, { message: 'from must be YYYY-MM-DD.' })
  from?: string;

  @IsOptional()
  @Matches(DATE, { message: 'to must be YYYY-MM-DD.' })
  to?: string;
}
