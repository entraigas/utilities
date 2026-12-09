import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Cache, { hashObject, hashTo32bit } from '../src/Cache.class';

const SEC = 1000;
const advance = (seconds: number) => vi.setSystemTime(Date.now() + seconds * SEC);
// Let background promises (stale refreshes) settle. Only Date is faked, so real timers work.
const flush = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
});
afterEach(() => {
  vi.useRealTimers();
});

describe('hashTo32bit', () => {
  it('returns 0 for an empty string', () => {
    expect(hashTo32bit('')).toBe(0);
  });

  it('computes hash * 31 + charCode', () => {
    expect(hashTo32bit('a')).toBe(97);
    expect(hashTo32bit('ab')).toBe(97 * 31 + 98);
  });

  it('is deterministic and stays a 32-bit integer', () => {
    const text = 'x'.repeat(1000);
    const h = hashTo32bit(text);
    expect(h).toBe(hashTo32bit(text));
    expect(Number.isInteger(h)).toBe(true);
    expect(h).toBeGreaterThanOrEqual(-(2 ** 31));
    expect(h).toBeLessThan(2 ** 31);
  });
});

describe('hashObject', () => {
  it('returns strings unchanged', () => {
    expect(hashObject('my-key')).toBe('my-key');
  });

  it('prefixes hashes of non-string values', () => {
    expect(hashObject(['user', 42])).toMatch(/^cached\.\d+$/);
    expect(hashObject({ a: 1 }, 'p')).toMatch(/^p\.\d+$/);
  });

  it('omits the prefix when it is empty', () => {
    expect(hashObject(1, '')).toMatch(/^\d+$/);
  });

  it('gives equal values the same hash and different values different hashes', () => {
    expect(hashObject({ a: 1, b: [2] })).toBe(hashObject({ a: 1, b: [2] }));
    expect(hashObject({ a: 1 })).not.toBe(hashObject({ a: 2 }));
  });

  it('depends on property order', () => {
    expect(hashObject({ a: 1, b: 2 })).not.toBe(hashObject({ b: 2, a: 1 }));
  });

  it('writes negative hashes with a leading 0 instead of a minus sign', () => {
    // find an input whose 32-bit hash is negative
    let input = 0;
    while (hashTo32bit(JSON.stringify(input)) >= 0) input++;
    const hash = hashTo32bit(JSON.stringify(input));
    expect(hashObject(input)).toBe(`cached.0${Math.abs(hash)}`);
  });
});

describe('Cache', () => {
  describe('set / get', () => {
    it('returns stored data for string and non-string keys', () => {
      const cache = new Cache();
      cache.set('k', 'v');
      cache.set(['user', 42], { name: 'Ada' });
      expect(cache.get('k')).toBe('v');
      expect(cache.get(['user', 42])).toEqual({ name: 'Ada' });
    });

    it('returns undefined for unknown keys', () => {
      expect(new Cache().get('missing')).toBeUndefined();
    });

    it('overwrites existing entries', () => {
      const cache = new Cache();
      cache.set('k', 1);
      cache.set('k', 2);
      expect(cache.get('k')).toBe(2);
    });

    it('uses the default maxAge of 300 seconds', () => {
      const cache = new Cache();
      cache.set('k', 'v');
      advance(299);
      expect(cache.get('k')).toBe('v');
      advance(2);
      expect(cache.get('k')).toBeUndefined();
    });

    it('uses the maxAge given to the constructor', () => {
      const cache = new Cache({ maxAge: 10 });
      cache.set('k', 'v');
      advance(9);
      expect(cache.get('k')).toBe('v');
      advance(2);
      expect(cache.get('k')).toBeUndefined();
    });

    it('ignores invalid constructor values', () => {
      const cache = new Cache({ maxAge: -5, swr: NaN });
      cache.set('k', 'v');
      advance(299);
      expect(cache.get('k')).toBe('v');
    });

    it('lets set() override maxAge per entry', () => {
      const cache = new Cache({ maxAge: 100 });
      cache.set('short', 'v', { maxAge: 5 });
      cache.set('normal', 'v');
      advance(6);
      expect(cache.get('short')).toBeUndefined();
      expect(cache.get('normal')).toBe('v');
    });

    it('removes stale entries when they are read by get()', async () => {
      const cache = new Cache({ maxAge: 10, swr: 100 });
      cache.set('k', 'old');
      advance(20);
      expect(cache.get('k')).toBeUndefined();
      // the stale copy is gone, so request() has to wait for run
      const run = vi.fn(async () => 'new');
      await expect(cache.request('k', run)).resolves.toBe('new');
      expect(run).toHaveBeenCalledTimes(1);
    });
  });

  describe('remove / clear', () => {
    it('remove() deletes one entry and reports whether it existed', () => {
      const cache = new Cache();
      cache.set(['a'], 1);
      cache.set(['b'], 2);
      expect(cache.remove(['a'])).toBe(true);
      expect(cache.remove(['a'])).toBe(false);
      expect(cache.get(['a'])).toBeUndefined();
      expect(cache.get(['b'])).toBe(2);
    });

    it('clear() deletes every entry', () => {
      const cache = new Cache();
      cache.set('a', 1);
      cache.set('b', 2);
      cache.clear();
      expect(cache.get('a')).toBeUndefined();
      expect(cache.get('b')).toBeUndefined();
    });
  });

  describe('hash', () => {
    it('matches hashObject', () => {
      const cache = new Cache();
      expect(cache.hash(['x', 1])).toBe(hashObject(['x', 1]));
      expect(cache.hash('plain')).toBe('plain');
      expect(cache.hash({ a: 1 }, 'p')).toBe(hashObject({ a: 1 }, 'p'));
    });
  });

  describe('request', () => {
    it('calls run with the keys and caches the result', async () => {
      const cache = new Cache();
      const run = vi.fn(async (k: unknown) => `data for ${JSON.stringify(k)}`);
      await expect(cache.request(['user', 1], run)).resolves.toBe('data for ["user",1]');
      await expect(cache.request(['user', 1], run)).resolves.toBe('data for ["user",1]');
      expect(run).toHaveBeenCalledTimes(1);
      expect(run).toHaveBeenCalledWith(['user', 1]);
      expect(cache.get(['user', 1])).toBe('data for ["user",1]');
    });

    it('returns data already stored with set()', async () => {
      const cache = new Cache();
      cache.set('k', 'stored');
      const run = vi.fn(async () => 'fetched');
      await expect(cache.request('k', run)).resolves.toBe('stored');
      expect(run).not.toHaveBeenCalled();
    });

    it('shares one run call between concurrent requests', async () => {
      const cache = new Cache();
      const run = vi.fn(async () => 'v');
      const results = await Promise.all([cache.request('c', run), cache.request('c', run)]);
      expect(results).toEqual(['v', 'v']);
      expect(run).toHaveBeenCalledTimes(1);
    });

    it('throws errors from run and caches nothing', async () => {
      const cache = new Cache();
      const run = vi.fn(async () => {
        throw new Error('down');
      });
      await expect(cache.request('e', run)).rejects.toThrow('down');
      expect(cache.get('e')).toBeUndefined();
    });

    it('returns falsy results without caching them', async () => {
      const cache = new Cache();
      const run = vi.fn(async () => 0);
      await expect(cache.request('zero', run)).resolves.toBe(0);
      await expect(cache.request('zero', run)).resolves.toBe(0);
      expect(run).toHaveBeenCalledTimes(2);
    });

    it('uses the per-request config for the cached entry', async () => {
      const cache = new Cache({ maxAge: 100 });
      await cache.request('cfg', async () => 'v', { maxAge: 5 });
      advance(6);
      expect(cache.get('cfg')).toBeUndefined();
    });

    it('returns stale data right away and refreshes it in the background', async () => {
      const cache = new Cache({ maxAge: 10, swr: 100 });
      cache.set('s', 'old');
      advance(20);
      const run = vi.fn(async () => 'new');
      await expect(cache.request('s', run)).resolves.toBe('old');
      expect(run).toHaveBeenCalledTimes(1);
      await flush();
      expect(cache.get('s')).toBe('new');
    });

    it('defaults swr to maxAge * 2 when only maxAge is given', async () => {
      const cache = new Cache({ maxAge: 10 });
      cache.set('a', 'old');
      cache.set('b', 'old');
      advance(15); // stale, within swr (20s)
      await expect(cache.request('a', async () => 'new')).resolves.toBe('old');
      advance(10); // 25s: past swr
      await expect(cache.request('b', async () => 'new')).resolves.toBe('new');
    });

    it('keeps the default swr of 600 seconds when no config is given', async () => {
      const cache = new Cache();
      cache.set('a', 'old');
      cache.set('b', 'old');
      advance(599); // stale (past 300s maxAge), within swr
      await expect(cache.request('a', async () => 'new')).resolves.toBe('old');
      advance(2); // 601s: past swr
      await expect(cache.request('b', async () => 'new')).resolves.toBe('new');
    });

    it('uses an explicit swr over maxAge * 2', async () => {
      const cache = new Cache({ maxAge: 10, swr: 50 });
      cache.set('a', 'old');
      advance(40); // past maxAge * 2, within swr
      await expect(cache.request('a', async () => 'new')).resolves.toBe('old');
    });

    it('awaits run once the entry is past swr', async () => {
      const cache = new Cache({ maxAge: 10, swr: 30 });
      cache.set('x', 'old');
      advance(31);
      await expect(cache.request('x', async () => 'new')).resolves.toBe('new');
    });

    it('ignores a failed background refresh', async () => {
      const cache = new Cache({ maxAge: 10, swr: 100 });
      const unhandled = vi.fn();
      process.on('unhandledRejection', unhandled);
      try {
        cache.set('f', 'old');
        advance(20);
        const run = vi.fn(async () => {
          throw new Error('refresh failed');
        });
        await expect(cache.request('f', run)).resolves.toBe('old');
        await flush();
        await flush();
        expect(unhandled).not.toHaveBeenCalled();
        // the stale entry was dropped, so the next request waits for run
        const retry = vi.fn(async () => 'fresh');
        await expect(cache.request('f', retry)).resolves.toBe('fresh');
        expect(retry).toHaveBeenCalledTimes(1);
      } finally {
        process.off('unhandledRejection', unhandled);
      }
    });
  });
});
