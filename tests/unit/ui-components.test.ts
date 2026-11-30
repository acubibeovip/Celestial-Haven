import { expect, test } from 'vitest';
import { tabIndexForKey } from '../../src/ui/components/Tabs';
import { createToastQueue } from '../../src/ui/components/Toast';

test.each([
  [0, 'ArrowLeft', 2],
  [2, 'ArrowRight', 0],
  [1, 'ArrowLeft', 0],
  [1, 'ArrowRight', 2],
  [2, 'Home', 0],
  [0, 'End', 2],
  [0, 'Tab', undefined],
])('tabs from index %i handle %s with focus index %s', (index, key, expected) => {
  expect(tabIndexForKey(index, 3, key)).toBe(expected);
});

test('Toast announces messages in order, coalesces repeated pending messages, and clears when idle', () => {
  const messages: string[] = [];
  let advance: (() => void) | undefined;
  const toast = createToastQueue((message) => messages.push(message), (next) => {
    advance = next;
    return () => { advance = undefined; };
  });

  toast.push('');
  toast.push('Gathered');
  toast.push('Crafted');
  toast.push('Crafted');
  toast.push('Upgraded');
  expect(messages).toEqual(['Gathered']);
  advance?.();
  expect(messages).toEqual(['Gathered', 'Crafted']);
  advance?.();
  expect(messages).toEqual(['Gathered', 'Crafted', 'Upgraded']);
  advance?.();
  expect(messages.at(-1)).toBe('');

  toast.push('New day');
  toast.push('Pending');
  toast.clear();
  expect(advance).toBeUndefined();
  expect(messages.slice(-2)).toEqual(['New day', '']);
});
