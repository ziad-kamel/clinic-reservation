import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { StaffModule } from '../staff/staff.module';
import { DoctorWorkspaceController } from './doctor-workspace.controller';
import { DoctorWorkspaceService } from './doctor-workspace.service';

/** The doctor's day list and patient record (Phase 4). Doctor role only. */
@Module({
  imports: [AuthModule, StaffModule],
  controllers: [DoctorWorkspaceController],
  providers: [DoctorWorkspaceService],
})
export class DoctorWorkspaceModule {}
