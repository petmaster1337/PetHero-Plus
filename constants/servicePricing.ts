// USD cents. The API independently verifies the final charge against the caregiver quote.
export function amounts(price: number) {
  const base = Math.round(price * 100);
  const software = Math.round(base / 10);
  const subtotal = base + software;
  // Processing is estimated on the final total. Stripe settles its actual fee separately.
  // Standard US domestic card estimate of 2.9% on the total plus 30 cents, once per booking.
  const total = Math.round(((subtotal + 30) * 1000) / 971);
  return { base, software, processing: total - subtotal, total, transfer: base };
}

export const money = (cents: number) => (cents / 100).toFixed(2);
