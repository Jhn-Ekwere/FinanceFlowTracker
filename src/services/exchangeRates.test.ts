import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchExchangeRate } from '@/services/exchangeRates';

describe('fetchExchangeRate', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns rate 1 immediately when base and quote are identical', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const res = await fetchExchangeRate('USD', 'USD');
    expect(res.rate).toBe(1);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('parses Frankfurter v2 /v2/rates flat array response', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify([{ date: '2026-12-27', base: 'USD', quote: 'EUR', rate: 0.9125 }]),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const res = await fetchExchangeRate('USD', 'EUR');
    expect(res.source).toBe('Frankfurter v2');
    expect(res.rate).toBe(0.9125);
    expect(res.date).toBe('2026-12-27');
  });

  it('falls back to ExchangeRate-API when Frankfurter returns 422 for NGN', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: 'invalid currency' }), { status: 422 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ result: 'success', rates: { USD: 0.00065 } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );

    const res = await fetchExchangeRate('NGN', 'USD');
    expect(res.source).toBe('ExchangeRate-API');
    expect(res.rate).toBe(0.00065);
  });
});
