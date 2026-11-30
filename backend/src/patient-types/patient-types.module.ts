import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PatientTypesController } from './patient-types.controller';
import { PatientTypesService } from './patient-types.service';

@Module({
  imports: [AuthModule],
  controllers: [PatientTypesController],
  providers: [PatientTypesService],
})
export class PatientTypesModule {}
