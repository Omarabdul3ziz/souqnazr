// Dedupe table for external webhook deliveries. Returns true if this is the first time
// we've seen this event (and it was recorded), false if it was already processed.
export interface WebhookEventStore {
  recordOnce(provider: string, providerEventId: string): Promise<boolean>;
}
