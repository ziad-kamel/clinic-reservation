import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { AuthModule } from '../auth/auth.module';
import { BreakGamesController } from './break-games.controller';
import { BreakGamesService } from './break-games.service';

@Module({
  imports: [AuthModule, AuditModule],
  controllers: [BreakGamesController],
  providers: [BreakGamesService],
})
export class BreakGamesModule {}
