import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ManagerBookingsController } from './manager-bookings.controller';
import { ManagerBookingsService } from './manager-bookings.service';

/** Manager patient booking counts (card 4, 24 Dec). */
@Module({
  imports: [AuthModule],
  controllers: [ManagerBookingsController],
  providers: [ManagerBookingsService],
})
export class ManagerBookingsModule {}
