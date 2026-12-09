import { describe, expect, it, vi } from 'vitest';
import { shareRequest } from '../src/share-request';

// shareRequest keeps module-level state, so every test uses its own keys.
function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('shareRequest', () => {
  it('returns the result of run', async () => {
    await expect(shareRequest('sr-basic', async () => 'value')).resolves.toBe('value');
  });

  it('shares one call between concurrent requests with the same key', async () => {
    const d = deferred<string>();
    const run = vi.fn(() => d.promise);
    const a = shareRequest('sr-same', run);
    const b = shareRequest('sr-same', run);
    expect(run).toHaveBeenCalledTimes(1);
    expect(b).toBe(a);
    d.resolve('done');
    await expect(Promise.all([a, b])).resolves.toEqual(['done', 'done']);
  });

  it('runs separately for different keys', async () => {
    const run1 = vi.fn(async () => 1);
    const run2 = vi.fn(async () => 2);
    const [a, b] = await Promise.all([shareRequest('sr-k1', run1), shareRequest('sr-k2', run2)]);
    expect([a, b]).toEqual([1, 2]);
    expect(run1).toHaveBeenCalledTimes(1);
    expect(run2).toHaveBeenCalledTimes(1);
  });

  it('frees the key after the request resolves', async () => {
    const run = vi.fn(async () => 'x');
    await shareRequest('sr-free', run);
    await shareRequest('sr-free', run);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('passes rejections to every caller and frees the key', async () => {
    const d = deferred<string>();
    const run = vi.fn(() => d.promise);
    const a = shareRequest('sr-fail', run);
    const b = shareRequest('sr-fail', run);
    d.reject(new Error('fail'));
    await expect(a).rejects.toThrow('fail');
    await expect(b).rejects.toThrow('fail');

    const retry = vi.fn(async () => 'ok');
    await expect(shareRequest('sr-fail', retry)).resolves.toBe('ok');
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
