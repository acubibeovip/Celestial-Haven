import { readFileSync } from 'node:fs';
import type { Plugin } from 'postcss';

// These tokens are also read by JavaScript or kept as runtime controls.
const live = new Set(['--control-min', '--toast-hold', '--toast-announce']);
const reference = /var\((--[\w-]+)\)/g;

export function inlineUiTokens(): Plugin {
  const source = readFileSync(new URL('../src/ui/tokens.css', import.meta.url), 'utf8');
  let fixed: Map<string, string> | undefined;

  function expand(value: string, tokens: ReadonlyMap<string, string>, chain: readonly string[] = []): string {
    return value.replace(reference, (variable: string, name: string) => {
      const replacement = tokens.get(name);
      if (replacement === undefined) return variable;
      if (chain.includes(name)) throw new Error(`Cyclic UI token ${name}`);
      return expand(replacement, tokens, [...chain, name]);
    });
  }

  return {
    postcssPlugin: 'celestial-ui-tokens',
    Once(root, { postcss }) {
      if (!fixed) {
        const tokens = new Map<string, string>();
        const overridden = new Set(live);
        postcss.parse(source).walkDecls((decl) => {
          if (!decl.prop.startsWith('--')) return;
          // Overrides (for example reduced motion) must stay live.
          if (decl.parent?.type !== 'rule' || decl.parent.selector !== ':root') {
            overridden.add(decl.prop);
          } else tokens.set(decl.prop, decl.value);
        });
        for (const name of overridden) tokens.delete(name);
        fixed = tokens;
      }
      const tokens = fixed;
      root.walkDecls((decl) => {
        if (tokens.has(decl.prop)) decl.remove();
        else if (decl.value.includes('var(--')) decl.value = expand(decl.value, tokens);
      });
    },
  };
}
