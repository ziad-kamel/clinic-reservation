import { ApiProperty } from '@nestjs/swagger';
import { IsUUID, ValidateIf } from 'class-validator';

/** A super-admin or manager sets the doctor's specialty. null clears it. */
export class AssignSpecialtyDto {
  @ApiProperty({ format: 'uuid', nullable: true })
  @ValidateIf((dto: AssignSpecialtyDto) => dto.specialtyId !== null)
  @IsUUID()
  specialtyId!: string | null;
}
