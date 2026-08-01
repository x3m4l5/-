import { Module } from '@nestjs/common';
import { PaymentController } from './payment.controller';
import { PaymentService } from './payment.service';
import { InterpretationController, InternalController } from './interpretation.controller';

@Module({
  controllers: [PaymentController, InterpretationController, InternalController],
  providers: [PaymentService],
  exports: [PaymentService],
})
export class PaymentModule {}
