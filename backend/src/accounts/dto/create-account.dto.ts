import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsIn, IsString, Length, MaxLength } from 'class-validator';
import { MANAGEABLE_ROLES, type ManageableRole } from '../account-rules';

// Only the chef-admin may create a super-admin. canManageAccount in the service checks that.
const CREATABLE_ROLES = [...MANAGEABLE_ROLES, 'super_admin'] as const;

export class CreateAccountDto {
  @ApiProperty({ minLength: 2, maxLength: 120 })
  @IsString()
  @Length(2, 120)
  fullName!: string;

  @ApiProperty({ format: 'email' })
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @ApiProperty({ enum: CREATABLE_ROLES })
  @IsIn(CREATABLE_ROLES)
  role!: ManageableRole | 'super_admin';
}
