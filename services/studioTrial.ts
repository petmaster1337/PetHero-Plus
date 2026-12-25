import { cost, Line } from '@/constants/studio';

// Fixed, offline fixtures. Never attach an address, payment method or API token.
export const stages = [
  'paid',
  'proof',
  'approved',
  'making',
  'quality',
  'packed',
  'label',
  'transit',
  'delivered',
  'refunded',
] as const;
export type Stage = (typeof stages)[number];
const transitions: Record<Stage, Stage[]> = {
  paid: ['proof', 'refunded'],
  proof: ['approved', 'paid', 'refunded'],
  approved: ['making', 'refunded'],
  making: ['quality'],
  quality: ['packed', 'paid'],
  packed: ['label'],
  label: ['transit'],
  transit: ['delivered'],
  delivered: [],
  refunded: [],
};
export function allowed(stage: Stage) {
  return transitions[stage];
}
export function trialTotal(lines: Line[]) {
  const subtotal = lines.reduce((n, l) => n + cost(l), 0);
  const freight = lines.reduce(
    (n, l) =>
      n +
      l.quantity *
        (l.product === 'tee'
          ? 786
          : l.product === 'mini' && l.option === 0
            ? 855
            : l.product === 'lamp' && l.option === 1
              ? 1007
              : 891),
    0,
  );
  const tax = Math.round(((subtotal + freight) * 65) / 1000);
  return { subtotal, freight, tax, total: subtotal + freight + tax };
}
