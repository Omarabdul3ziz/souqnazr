// Tiny Arabic translations for common error codes. Falls back to English when a code
// isn't listed. Keeps the table narrow on purpose: one entry per domain error class.
export const ERROR_MESSAGES_AR: Record<string, string> = {
  VALIDATION_FAILED: 'خطأ في التحقق',
  NOT_FOUND: 'غير موجود',
  CONFLICT: 'تعارض',
  FORBIDDEN: 'غير مسموح',
};
