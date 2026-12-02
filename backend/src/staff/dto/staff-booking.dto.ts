import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { CreateAppointmentDto } from '../../appointments/dto/appointment.dto';

/** A visit booked at the front desk (card 10.7). Same fields as the patient's booking, plus the patient. */
export class StaffBookAppointmentDto extends CreateAppointmentDto {
  @ApiProperty({ format: 'uuid', description: 'The patient the visit is for' })
  @IsUUID()
  patientId!: string;
}

/** A new patient added at the desk. The phone number is the first password (card 10.7, D-212). */
export class CreatePatientDto {
  @ApiProperty({ minLength: 2, maxLength: 120 })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  fullName!: string;

  @ApiProperty({ description: 'An Egyptian mobile number, in any spelling' })
  @IsString()
  @MinLength(10)
  @MaxLength(20)
  phone!: string;
}
