import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiConflictResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/auth.types';
import { RecordPaymentDto } from './dto/payment.dto';
import { StaffPaymentsService } from './staff-payments.service';

/** Payments and receipts at the front desk (card 10.8). Staff role only. */
@ApiTags('staff-payments')
@Roles('staff')
@Controller('staff/appointments')
export class StaffPaymentsController {
  constructor(private readonly payments: StaffPaymentsService) {}

  @Post(':id/payment')
  @HttpCode(HttpStatus.CREATED)
  @ApiConflictResponse({ description: 'Already paid, or the visit has started or ended' })
  record(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordPaymentDto,
  ) {
    return this.payments.record(actor, id, dto.amountPaid);
  }

  @Get(':id/receipt')
  receipt(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.payments.receipt(actor, id);
  }
}
