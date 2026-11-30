import { Global, Module } from '@nestjs/common';
import { AuditService } from './audit.service';

/** Global, so any feature module can record audit rows without importing this module. */
@Global()
@Module({
  providers: [AuditService],
  exports: [AuditService],
})
export class AuditModule {}
