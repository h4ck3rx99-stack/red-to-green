// Official OpenAI standard prices in USD per 1M tokens, short context.
// Source: https://developers.openai.com/api/docs/pricing (read 31 December 2026).
// A model without a price here is refused, so spend can never go uncounted.

type Price = { input: number; cached: number; output: number; cacheWrite?: number };

const PRICES: Record<string, Price> = {
  "gpt-6.3-astra": { input: 8, cached: 0.4, output: 40, cacheWrite: 10 },
  "gpt-6.2-sol": { input: 2, cached: 0.1, output: 10, cacheWrite: 2.5 },
  "gpt-6.1-terra": { input: 1, cached: 0.05, output: 5, cacheWrite: 1.25 },
  "gpt-6-luna": { input: 0.1, cached: 0.01, output: 0.5, cacheWrite: 0.125 },
  "gpt-6.2-astra": { input: 8, cached: 0.4, output: 40, cacheWrite: 10 },
  "gpt-6-astra": { input: 10, cached: 1, output: 50, cacheWrite: 12.5 },
  "gpt-6.1-sol": { input: 2, cached: 0.1, output: 10, cacheWrite: 2.5 },
  "gpt-6-sol": { input: 2, cached: 0.2, output: 10, cacheWrite: 2.5 },
  "gpt-5.6-sol": { input: 5, cached: 0.5, output: 30, cacheWrite: 6.25 },
  "gpt-5.6-terra": { input: 2, cached: 0.2, output: 12, cacheWrite: 2.5 },
  "gpt-5.6-luna": { input: 0.2, cached: 0.02, output: 1.2, cacheWrite: 0.25 },
  "gpt-5.5": { input: 5, cached: 0.5, output: 30 },
  "gpt-5.4": { input: 2.5, cached: 0.25, output: 15 },
  "gpt-5.4-mini": { input: 0.75, cached: 0.075, output: 4.5 },
  "gpt-5.4-nano": { input: 0.2, cached: 0.02, output: 1.25 },
  "gpt-5.2": { input: 1.75, cached: 0.175, output: 14 },
  "gpt-5.1": { input: 1.25, cached: 0.125, output: 10 },
  "gpt-4.1": { input: 2, cached: 0.5, output: 8 },
  "gpt-4.1-mini": { input: 0.4, cached: 0.1, output: 1.6 },
};

function priceOf(model: string): Price {
  // A dated snapshot ("name-2026-04-23") costs the same as its base name.
  const price = PRICES[model.replace(/-\d{4}-\d{2}-\d{2}$/, "")];
  if (!price) throw new Error("This model has no known price. Add it to lib/santa/prices.ts.");
  return price;
}

export type Usage = { input: number; cached: number; cacheWrite: number; output: number };

export function costUsd(model: string, u: Usage): number {
  const p = priceOf(model);
  const plain = u.input - u.cached - u.cacheWrite;
  return (plain * p.input + u.cached * p.cached + u.cacheWrite * (p.cacheWrite ?? p.input) + u.output * p.output) / 1e6;
}

/** The most a call could cost. Code averages close to four characters per token, so three is a safe overestimate. */
export function worstCaseUsd(model: string, inputChars: number, maxOutput: number): number {
  const p = priceOf(model);
  return ((inputChars / 3) * Math.max(p.input, p.cacheWrite ?? 0) + maxOutput * p.output) / 1e6;
}
