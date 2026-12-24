export const live =
  process.env.EXPO_PUBLIC_STUDIO_MODE === 'live' && process.env.EXPO_PUBLIC_BOOKING_DEMO !== '1';
export const mode = live ? 'live' : 'test';
export const catalog = {
  mini: {
    title: 'PetHero Mini',
    tag: '3D figurine',
    copy: 'A custom sculpture modeled from a photo of your pet. A display piece for your shelf, not a toy.',
    variants: [
      ['Stylized', 3999],
      ['Multicolor', 7999],
      ['Multicolor + nameplate', 9999],
    ],
  },
  lamp: {
    title: 'Portrait light',
    tag: '3D photo light',
    copy: 'A 3D-printed portrait that reveals the details of your pet’s face when lit from behind.',
    variants: [
      ['Framed light', 3499],
      ['Premium light box', 4999],
    ],
  },
  tee: {
    title: 'PetHero Tee',
    tag: 'Personalized apparel',
    copy: 'An ivory crewneck with your pet’s portrait, their name and a PetHero+ signature. Choose your adult size.',
    variants: [
      ['S', 2999],
      ['M', 2999],
      ['L', 2999],
      ['XL', 2999],
      ['2XL', 2999],
    ],
  },
} as const;
export type Product = keyof typeof catalog;
export type Line = {
  product: Product;
  option: number;
  name: string;
  photo: string;
  quantity: number;
};
export const shipping = 599;
export const money = (n: number) => '$' + (n / 100).toFixed(2);
export const cost = (line: Line) => catalog[line.product].variants[line.option][1] * line.quantity;
export const total = (lines: Line[]) =>
  lines.reduce((sum, line) => sum + cost(line), lines.length ? shipping : 0);
export function validCheckout(url: string) {
  return (
    typeof url === 'string' &&
    url.startsWith('https://checkout.stripe.com/c/pay/cs_' + mode + '_') &&
    /^https:\/\/checkout\.stripe\.com\/c\/pay\/cs_(?:test|live)_[A-Za-z0-9]+(?:#.*)?$/.test(url)
  );
}
export const countPieces = (items: Line[]) => items.reduce((sum, item) => sum + item.quantity, 0);
