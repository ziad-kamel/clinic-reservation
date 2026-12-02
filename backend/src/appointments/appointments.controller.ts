import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiConflictResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth.types';
import { CreateAppointmentDto, PricePreviewQueryDto } from './dto/appointment.dto';
import { AppointmentsService } from './appointments.service';

/** Patient bookings (card 2.4). Patients only; the service checks the subject type. */
@ApiTags('appointments')
@Controller('appointments')
export class AppointmentsController {
  constructor(private readonly appointments: AppointmentsService) {}

  @Get('price-preview')
  pricePreview(@CurrentUser() actor: AuthUser, @Query() query: PricePreviewQueryDto) {
    return this.appointments.pricePreview(actor, query.doctorId, query.kind ?? 'appointment');
  }

  @Post()
  @ApiConflictResponse({
    description: 'The time is no longer free, or the doctor is not taking bookings yet',
  })
  create(@CurrentUser() actor: AuthUser, @Body() dto: CreateAppointmentDto) {
    return this.appointments.create(actor, dto);
  }
}
