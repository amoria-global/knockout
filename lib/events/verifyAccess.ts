/**
 * Whether to offer "Already paid? Verify access" on an event page.
 *
 * It exists for someone who bought access and lost it, so it makes sense only for a paid event that has not ended or
 * been cancelled, and only until access is recovered. A free event has nothing to verify: the button read as if
 * entry might cost money, and tapping it asked a visitor for payment details they never had.
 */
export function showVerifyAccess(e: { isPaid: boolean; hasPurchasedAccess: boolean; isCompleted: boolean; isCancelled: boolean }): boolean {
  return e.isPaid && !e.hasPurchasedAccess && !e.isCompleted && !e.isCancelled;
}
