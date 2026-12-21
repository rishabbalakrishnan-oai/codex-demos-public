export function applyDiscount(subtotalCents, discountCents) {
  if (!Number.isInteger(subtotalCents) || !Number.isInteger(discountCents)) {
    throw new TypeError("discount inputs must be integer cents");
  }

  return Math.max(0, subtotalCents - discountCents);
}
