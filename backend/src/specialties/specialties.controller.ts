import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/auth.types';
import { SpecialtyDto } from './dto/specialty.dto';
import { SpecialtiesService } from './specialties.service';

/** Specialties offered by the clinic. Super-admin and manager only (FR-A2). */
@ApiTags('specialties')
@Roles('super_admin', 'chef_admin', 'manager')
@Controller('admin/specialties')
export class SpecialtiesController {
  constructor(private readonly specialties: SpecialtiesService) {}

  @Get()
  list(@CurrentUser() actor: AuthUser) {
    return this.specialties.list(actor);
  }

  @Post()
  create(@CurrentUser() actor: AuthUser, @Body() dto: SpecialtyDto) {
    return this.specialties.create(actor, dto);
  }

  @Put(':id')
  update(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: SpecialtyDto) {
    return this.specialties.update(actor, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.specialties.remove(actor, id);
  }
}
