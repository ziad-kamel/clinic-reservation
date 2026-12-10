import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PaychecksModule } from '../paychecks/paychecks.module';
import { ManagerMoneyController } from './manager-money.controller';
import { ManagerMoneyService } from './manager-money.service';
import { MoneyController } from './money.controller';
import { MoneyService } from './money.service';

/** Money out and doctor paycheck confirmation (card 14.3, D-260). */
@Module({
  imports: [AuthModule, PaychecksModule],
  controllers: [MoneyController, ManagerMoneyController],
  providers: [MoneyService, ManagerMoneyService],
})
export class MoneyModule {}
