import { Body, Controller, HttpCode, HttpStatus, Inject, Post, UsePipes } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { ConfirmOnlinePaymentUseCase } from '../../../../application/orders/use-cases/confirm-online-payment.use-case';
import { MarkCodDeliveredUseCase } from '../../../../application/orders/use-cases/mark-cod-delivered.use-case';
import { ZodValidationPipe } from '../shared/zod-validation.pipe';

const stubSchema = z.object({
  eventId: z.string().min(1),
  intentId: z.string().uuid(),
  outcome: z.enum(['succeeded', 'failed']),
  reason: z.string().optional(),
});
type StubBody = z.infer<typeof stubSchema>;

const codSchema = z.object({ orderId: z.string().uuid() });
type CodBody = z.infer<typeof codSchema>;

@ApiTags('webhooks')
@Controller('webhooks/payments')
export class PaymentsWebhookController {
  constructor(
    @Inject(ConfirmOnlinePaymentUseCase) private readonly confirm: ConfirmOnlinePaymentUseCase,
    @Inject(MarkCodDeliveredUseCase) private readonly deliver: MarkCodDeliveredUseCase,
  ) {}

  @Post('stub')
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ZodValidationPipe(stubSchema))
  @ApiOperation({ summary: 'Stub online-payment webhook (dev only)' })
  async stub(@Body() body: StubBody) {
    const res = await this.confirm.execute({
      provider: 'stub',
      providerEventId: body.eventId,
      intentId: body.intentId,
      outcome: body.outcome,
      ...(body.reason ? { reason: body.reason } : {}),
    });
    return { applied: res.applied };
  }

  @Post('cod-delivered')
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ZodValidationPipe(codSchema))
  @ApiOperation({
    summary: 'Mark a COD order as delivered (stand-in until Bosta wiring in ADR 0005)',
  })
  async codDelivered(@Body() body: CodBody) {
    await this.deliver.execute({ orderId: body.orderId });
    return { ok: true };
  }
}
