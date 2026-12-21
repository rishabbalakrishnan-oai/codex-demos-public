import assert from "node:assert/strict";
import test from "node:test";

import { applyDiscount } from "../src/discounts.js";

test("applies a discount once without producing a negative total", () => {
  assert.equal(applyDiscount(2_500, 400), 2_100);
  assert.equal(applyDiscount(300, 400), 0);
});
