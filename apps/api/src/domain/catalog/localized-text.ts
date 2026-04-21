import { ValidationError } from '../../application/shared/errors';

export type Locale = 'ar' | 'en';

export class LocalizedText {
  readonly ar: string;
  readonly en: string | undefined;

  private constructor(ar: string, en: string | undefined) {
    this.ar = ar;
    this.en = en;
  }

  static of(input: { ar: string; en?: string }): LocalizedText {
    const ar = input.ar?.trim() ?? '';
    if (ar.length < 2) {
      throw new ValidationError('arabic text is required and must be at least 2 characters');
    }
    const en = input.en?.trim();
    return new LocalizedText(ar, en && en.length > 0 ? en : undefined);
  }

  render(locale: Locale): string {
    if (locale === 'en') return this.en ?? this.ar;
    return this.ar;
  }
}
