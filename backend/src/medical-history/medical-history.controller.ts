import { Body, Controller, Get, Put } from '@nestjs/common';
import { ApiConflictResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth.types';
import { UpdateMedicalHistoryDto } from './dto/medical-history.dto';
import { MedicalHistoryService } from './medical-history.service';

/** The signed-in patient's own medical history (card 2.2). */
@ApiTags('medical-history')
@Controller('me/medical-history')
export class MedicalHistoryController {
  constructor(private readonly history: MedicalHistoryService) {}

  @Get()
  get(@CurrentUser() actor: AuthUser) {
    return this.history.getCurrent(actor);
  }

  @Put()
  @ApiConflictResponse({ description: 'Saved from another screen at the same time' })
  save(@CurrentUser() actor: AuthUser, @Body() dto: UpdateMedicalHistoryDto) {
    return this.history.save(actor, dto);
  }
}
