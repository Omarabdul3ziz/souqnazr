import { Injectable } from '@nestjs/common';
import { configSchema, type AppConfig } from './config.schema';

@Injectable()
export class ConfigService {
  private readonly config: AppConfig;

  constructor() {
    const parsed = configSchema.safeParse(process.env);
    if (!parsed.success) {
      const issues = parsed.error.issues
        .map((i) => `  - ${i.path.join('.')}: ${i.message}`)
        .join('\n');
      throw new Error(`Invalid environment configuration:\n${issues}`);
    }
    this.config = parsed.data;
  }

  get<K extends keyof AppConfig>(key: K): AppConfig[K] {
    return this.config[key];
  }

  all(): Readonly<AppConfig> {
    return this.config;
  }
}
