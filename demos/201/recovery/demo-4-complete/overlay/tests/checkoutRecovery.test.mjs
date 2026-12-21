import assert from "node:assert/strict";
import test from "node:test";

import { decideCheckoutRecovery } from "../src/checkoutRecovery.js";

test("allows exactly the first explicit SESSION_EXPIRED recovery", () => {
  assert.deepEqual(
    decideCheckoutRecovery({
      errorCode: "SESSION_EXPIRED",
      retryCount: 0,
      discountAlreadyApplied: true,
    }),
    {
      action: "retry",
      retry: true,
      reason: "session_expired",
      nextRetryCount: 1,
      reapplyDiscount: false,
    },
  );
});

test("fails closed after the one permitted retry", () => {
  assert.deepEqual(
    decideCheckoutRecovery({
      errorCode: "SESSION_EXPIRED",
      retryCount: 1,
      discountAlreadyApplied: true,
    }),
    {
      action: "fail_closed",
      retry: false,
      reason: "max_retries_exhausted",
      nextRetryCount: 1,
      reapplyDiscount: false,
    },
  );
});

test("does not retry payment, inventory, or unknown errors", () => {
  for (const errorCode of ["PAYMENT_DECLINED", "INVENTORY_CHANGED", "UNKNOWN"]) {
    assert.deepEqual(
      decideCheckoutRecovery({ errorCode, retryCount: 0, discountAlreadyApplied: true }),
      {
        action: "fail_closed",
        retry: false,
        reason: "unsupported_error",
        nextRetryCount: 0,
        reapplyDiscount: false,
      },
    );
  }
});

test("does not mutate the caller input or reapply a discount", () => {
  const input = {
    errorCode: "SESSION_EXPIRED",
    retryCount: 0,
    discountAlreadyApplied: false,
  };
  const before = structuredClone(input);
  const result = decideCheckoutRecovery(input);

  assert.deepEqual(input, before);
  assert.equal(result.reapplyDiscount, false);
});
