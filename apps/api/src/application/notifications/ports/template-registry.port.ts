import type { ChannelId, Locale } from './notification-channel.port';

export interface RenderedTemplate {
  subject?: string;
  body: string;
}

export interface TemplateRegistry {
  render(input: {
    eventName: string;
    channel: ChannelId;
    locale: Locale;
    vars: Record<string, string | number>;
  }): RenderedTemplate | null;
}
