import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsIn, IsString, Length, MaxLength } from 'class-validator';
import { MANAGEABLE_ROLES, type ManageableRole } from '../account-rules';

export class CreateAccountDto {
  @ApiProperty({ minLength: 2, maxLength: 120 })
  @IsString()
  @Length(2, 120)
  fullName!: string;

  @ApiProperty({ format: 'email' })
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @ApiProperty({ enum: MANAGEABLE_ROLES })
  @IsIn(MANAGEABLE_ROLES)
  role!: ManageableRole;
}
