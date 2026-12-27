import type { CurrencyCode } from '@/types/finance';

export interface ExchangeRateResult {
  base: CurrencyCode;
  quote: CurrencyCode;
  rate: number;
  date: string;
  source: 'Frankfurter v2' | 'ExchangeRate-API';
}

interface FrankfurterV2Row {
  date: string;
  base: string;
  quote: string;
  rate: number;
}

/**
 * Fetches live exchange rate using Frankfurter v2 API (`https://api.frankfurter.dev/v2/rates`)
 * as primary source, with automatic fallback for non-ECB currencies (e.g. NGN, GHS, KES).
 */
export async function fetchExchangeRate(
  from: CurrencyCode,
  to: CurrencyCode
): Promise<ExchangeRateResult> {
  if (from === to) {
    return {
      base: from,
      quote: to,
      rate: 1,
      date: new Date().toISOString().slice(0, 10),
      source: 'Frankfurter v2',
    };
  }

  // 1. Primary: Frankfurter v2 /v2/rates
  try {
    const url = `https://api.frankfurter.dev/v2/rates?base=${encodeURIComponent(from)}&quotes=${encodeURIComponent(to)}`;
    const res = await fetch(url);
    if (res.ok) {
      const rows = (await res.json()) as FrankfurterV2Row[];
      const match = Array.isArray(rows)
        ? rows.find((r) => r.quote?.toUpperCase() === to.toUpperCase())
        : null;
      if (match && typeof match.rate === 'number' && match.rate > 0) {
        return {
          base: from,
          quote: to,
          rate: match.rate,
          date: match.date || new Date().toISOString().slice(0, 10),
          source: 'Frankfurter v2',
        };
      }
    }
  } catch {
    // Fall through to fallback provider
  }

  // 2. Fallback for currencies outside ECB (e.g. NGN, GHS, KES)
  const fallbackRes = await fetch(
    `https://open.er-api.com/v6/latest/${encodeURIComponent(from)}`
  );
  if (!fallbackRes.ok) {
    throw new Error(`Could not fetch exchange rate for ${from} → ${to}.`);
  }
  const fallbackData = (await fallbackRes.json()) as {
    result?: string;
    time_last_update_utc?: string;
    rates?: Record<string, number>;
  };
  const rate = fallbackData.rates?.[to];
  if (typeof rate !== 'number' || rate <= 0) {
    throw new Error(`Exchange rate unavailable for ${from} → ${to}.`);
  }

  return {
    base: from,
    quote: to,
    rate,
    date: new Date().toISOString().slice(0, 10),
    source: 'ExchangeRate-API',
  };
}
