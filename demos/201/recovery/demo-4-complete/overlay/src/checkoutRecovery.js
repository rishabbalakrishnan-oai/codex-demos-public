export function decideCheckoutRecovery({
  errorCode,
  retryCount,
  discountAlreadyApplied,
}) {
  if (typeof errorCode !== "string") {
    throw new TypeError("errorCode must be a string");
  }
  if (!Number.isInteger(retryCount) || retryCount < 0) {
    throw new TypeError("retryCount must be a non-negative integer");
  }
  if (typeof discountAlreadyApplied !== "boolean") {
    throw new TypeError("discountAlreadyApplied must be a boolean");
  }

  const baseDecision = {
    action: "fail_closed",
    retry: false,
    nextRetryCount: retryCount,
    reapplyDiscount: false,
  };

  if (errorCode !== "SESSION_EXPIRED") {
    return { ...baseDecision, reason: "unsupported_error" };
  }

  if (retryCount >= 1) {
    return { ...baseDecision, reason: "max_retries_exhausted" };
  }

  return {
    action: "retry",
    retry: true,
    reason: "session_expired",
    nextRetryCount: 1,
    reapplyDiscount: false,
  };
}
