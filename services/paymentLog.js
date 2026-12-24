export const PAYMENT_LOG_MAX_ENTRIES = 30;

/**
 * Returns the Mongo `$push` fragment that appends a payment log entry while capping the array at 30.
 */
export function paymentLogPush(event, by, note = "", at = new Date()) {
  return {
    paymentLog: {
      $each: [
        {
          at,
          event,
          by,
          note: String(note ?? "").slice(0, 300),
        },
      ],
      $slice: -PAYMENT_LOG_MAX_ENTRIES,
    },
  };
}
