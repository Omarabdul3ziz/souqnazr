import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

@ApiTags('health')
@Controller('health')
export class HealthController {
  @Get()
  @ApiOperation({ summary: 'Liveness probe' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      properties: {
        ok: { type: 'boolean' },
        ts: { type: 'number' },
      },
      required: ['ok', 'ts'],
    },
  })
  check(): { ok: true; ts: number } {
    return { ok: true, ts: Date.now() };
  }
}
