import { Body, Controller, Get, Param, ParseUUIDPipe, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/auth.types';
import { AssignSpecialtyDto } from './dto/assign-specialty.dto';
import { UpdateDoctorProfileDto } from './dto/doctor-profile.dto';
import { DoctorsService } from './doctors.service';

/** A doctor's own profile: price and slot length (D-41). */
@ApiTags('doctors')
@Controller('doctor/profile')
export class DoctorProfileController {
  constructor(private readonly doctors: DoctorsService) {}

  @Roles('doctor')
  @Get()
  get(@CurrentUser() actor: AuthUser) {
    return this.doctors.getOwnProfile(actor);
  }

  @Roles('doctor')
  @Put()
  update(@CurrentUser() actor: AuthUser, @Body() dto: UpdateDoctorProfileDto) {
    return this.doctors.updateOwnProfile(actor, dto);
  }
}

/** Specialty of a doctor account, set by super-admin or manager (FR-A2, FR-D8). */
@ApiTags('doctors')
@Roles('super_admin', 'manager')
@Controller('admin/doctors')
export class AdminDoctorsController {
  constructor(private readonly doctors: DoctorsService) {}

  @Put(':userId/specialty')
  assignSpecialty(
    @CurrentUser() actor: AuthUser,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() dto: AssignSpecialtyDto,
  ) {
    return this.doctors.assignSpecialty(actor, userId, dto);
  }
}
