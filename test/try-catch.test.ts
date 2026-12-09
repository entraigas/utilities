import { describe, expect, it } from 'vitest';
import { tryCatch, tryCatchSync } from '../src/try-catch';

describe('tryCatch', () => {
  it('returns { data } when the promise resolves', async () => {
    const result = await tryCatch(Promise.resolve(42));
    expect(result).toEqual({ data: 42 });
  });

  it('returns { data } for undefined resolved values', async () => {
    const result = await tryCatch(Promise.resolve(undefined));
    expect(result).toEqual({ data: undefined });
    expect('error' in result).toBe(false);
  });

  it('returns { error } when the promise rejects', async () => {
    const err = new Error('boom');
    const result = await tryCatch(Promise.reject(err));
    expect(result).toEqual({ error: err });
    expect(result.error).toBe(err);
    expect(result.data).toBeUndefined();
  });

  it('passes non-Error rejection values through as error', async () => {
    const result = await tryCatch(Promise.reject('nope'));
    expect(result.error).toBe('nope');
  });

  it('never rejects itself', async () => {
    await expect(tryCatch(Promise.reject(new Error('x')))).resolves.toBeDefined();
  });
});

describe('tryCatchSync', () => {
  it('returns { data } when the function returns', () => {
    expect(tryCatchSync(() => 'ok')).toEqual({ data: 'ok' });
  });

  it('returns { error } when the function throws', () => {
    const err = new Error('bad');
    const result = tryCatchSync(() => {
      throw err;
    });
    expect(result).toEqual({ error: err });
  });

  it('works with JSON.parse', () => {
    expect(tryCatchSync(() => JSON.parse('{"a":1}'))).toEqual({ data: { a: 1 } });
    const bad = tryCatchSync(() => JSON.parse('{bad'));
    expect('error' in bad && bad.error).toBeInstanceOf(SyntaxError);
  });
});
