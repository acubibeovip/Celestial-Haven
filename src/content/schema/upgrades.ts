import { z } from 'zod';
import { itemStack } from './common.ts';

const cost = z.strictObject({ inputs: z.array(itemStack).min(1), coins: z.int().positive() });
const tier = z.tuple([cost, cost, cost]);

export const upgradesSchema = z.strictObject({
  maxLevel: z.literal(3),
  bonusPercent: z.int().min(1).max(100),
  costs: z.strictObject({ copper: tier, iron: tier, starlite: tier }),
});

export type UpgradesDef = z.infer<typeof upgradesSchema>;
