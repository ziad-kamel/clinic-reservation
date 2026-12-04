import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { LabService } from './lab.service';
import { LabStaffController, MeLabController, StaffLabController } from './lab.controller';

/** Lab test booking (card 12.2). */
@Module({
  imports: [AuthModule],
  controllers: [StaffLabController, MeLabController, LabStaffController],
  providers: [LabService],
})
export class LabModule {}
