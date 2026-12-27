/** What an event says about itself to visitors. A booking keeps its working notes in the same field, and those are for the photographer only. */
export function publicDescription(text: string | null | undefined): string {
  const t = text?.trim() ?? '';
  return /\[(OFFER|DRAFT)_[A-Z]+\]/.test(t) ? '' : t;
}
