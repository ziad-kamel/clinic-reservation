import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length } from 'class-validator';

/** Only the display name can change here. The email is the login and the role is fixed at creation. */
export class UpdateAccountDto {
  @ApiProperty({ minLength: 2, maxLength: 120 })
  @IsString()
  @Length(2, 120)
  fullName!: string;
}
