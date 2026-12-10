import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DoctorPaychecksController } from './doctor-paychecks.controller';
import { PaychecksController } from './paychecks.controller';
import { PaychecksService } from './paychecks.service';

/** Doctor paychecks computed from completed visits and their saved fees (card 14.2, D-259). */
@Module({
  imports: [AuthModule],
  controllers: [PaychecksController, DoctorPaychecksController],
  providers: [PaychecksService],
  exports: [PaychecksService],
})
export class PaychecksModule {}
