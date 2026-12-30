import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/auth.types';
import { AssignSpecialtyDto } from './dto/assign-specialty.dto';
import { UpdateDoctorProfileDto } from './dto/doctor-profile.dto';
import { DoctorsService } from './doctors.service';
import { DOCTOR_PHOTO_MAX_BYTES, type UploadedDoctorPhoto } from './doctor-photo.rules';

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

  @Roles('doctor')
  @Post('photo')
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        photo: { type: 'string', format: 'binary', description: 'JPEG, PNG or WebP, 2 MB at most' },
      },
    },
  })
  @UseInterceptors(
    FileInterceptor('photo', { limits: { fileSize: DOCTOR_PHOTO_MAX_BYTES, files: 1 } }),
  )
  uploadPhoto(
    @CurrentUser() actor: AuthUser,
    @UploadedFile() photo: UploadedDoctorPhoto | undefined,
  ) {
    return this.doctors.setOwnPhoto(actor, photo);
  }
}

/** Specialty of a doctor account, set by super-admin or manager (FR-A2, FR-D8). */
@ApiTags('doctors')
@Roles('super_admin', 'chef_admin', 'manager')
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

/**
 * A super admin's edit control over each doctor (D-366): the list of doctors, and the price, slot
 * length and consultation price of any doctor in the clinic. Managers keep only the specialty above.
 */
@ApiTags('doctors')
@Roles('super_admin', 'chef_admin')
@Controller('admin/doctors')
export class AdminDoctorSettingsController {
  constructor(private readonly doctors: DoctorsService) {}

  @Get()
  list(@CurrentUser() actor: AuthUser) {
    return this.doctors.listDoctors(actor);
  }

  @Get(':userId/profile')
  get(@CurrentUser() actor: AuthUser, @Param('userId', ParseUUIDPipe) userId: string) {
    return this.doctors.getOwnProfile(actor, userId);
  }

  @Put(':userId/profile')
  update(
    @CurrentUser() actor: AuthUser,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() dto: UpdateDoctorProfileDto,
  ) {
    return this.doctors.updateOwnProfile(actor, dto, userId);
  }
}
