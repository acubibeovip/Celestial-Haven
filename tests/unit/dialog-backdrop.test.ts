import { expect, test } from 'vitest';
import { shouldDismissBackdrop } from '../../src/ui/dialogBackdrop';

const backdrop = Symbol('backdrop');
const inside = Symbol('dialog content');

test.each([
  { start: 'inside', end: 'inside', down: inside, up: inside, dismiss: false },
  { start: 'inside', end: 'outside', down: inside, up: backdrop, dismiss: false },
  { start: 'outside', end: 'inside', down: backdrop, up: inside, dismiss: false },
  { start: 'outside', end: 'outside', down: backdrop, up: backdrop, dismiss: true },
])('backdrop dismissal from $start to $end is $dismiss', ({ down, up, dismiss }) => {
  expect(shouldDismissBackdrop(down, up, backdrop)).toBe(dismiss);
});
