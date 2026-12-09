import { shareRequest } from './share-request';
import { tryCatch } from './try-catch';
import { isNumber, isString } from './utils';

/**
 * The goal is to cache data for just certain time using a Map object.
 * After this time (maxAge) data is consider expired and is removed.
 * You can setup a stale-while-revalidate "swr" value.
 *
 * syntax
 * cache.set([ key1, key2, ... ], data, { maxAge, swr })
 * cache.get([ key1, key2 ])
 */

const CACHE_MAX_AGE = 5 * 60; // default max age in seconds
const CACHE_SWR = 10 * 60; // default stale-while-revalidate in seconds

export interface ICacheParams {
  maxAge?: number;
  swr?: number;
}

interface ICacheInfo {
  expiresAt: number;
  staleAt: number;
}

/**
 * Calculate a hash from a string text
 * @param text
 * @returns {number} 32 bit number
 */
export function hashTo32bit(text: string): number {
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = (hash << 5) - hash + text.charCodeAt(i); // hash * 31 + char
    hash |= 0; // Convert to 32bit integer
  }
  return hash;
}

/**
 * Serialize unkown values into string
 * @param args any value to be serialized
 * @returns {string} hash
 */
export function hashObject(args: unknown, prefix: string = 'cached'): string {
  if (isString(args)) return args as string;
  // Create a simple hash based on JSON stringify and sum
  const hash = hashTo32bit(JSON.stringify(args));
  const etag = hash < 0 ? `0${Math.abs(hash)}` : hash.toString();
  return [prefix, etag].filter((i) => i !== '').join('.');
}

export default class Cache {
  private readonly cache: Map<string, { data: unknown; info: ICacheInfo }> = new Map();
  private readonly config: ICacheParams = {
    maxAge: CACHE_MAX_AGE,
    swr: CACHE_SWR,
  };

  constructor(config?: ICacheParams) {
    // configuration is in seconds
    // no defaults here: swr falls back to maxAge * 2 only when it isn't given
    const { maxAge, swr } = config || {};
    if (isNumber(maxAge) && maxAge! > 0) {
      this.config.maxAge = maxAge;
      this.config.swr = maxAge! * 2;
    }
    if (isNumber(swr) && swr! > 0) {
      this.config.swr = swr;
    }
  }

  private parseConfig(config?: ICacheParams) {
    const maxAge = config?.maxAge || (this.config.maxAge as number);
    const swr = config?.swr || (this.config.swr as number);
    const now = Date.now();
    const staleAt = now + swr * 1000;
    const expiresAt = now + maxAge * 1000;
    return { expiresAt, staleAt } as ICacheInfo;
  }

  /**
   * Clear all cache
   */
  public clear() {
    this.cache.clear();
  }

  /**
   * Remove an entry from cache
   * @param {unknown} keys
   * @returns {boolean} true if removed
   */
  public remove(keys: unknown) {
    const hash = this.hash(keys);
    return this.cache.delete(hash);
  }

  /**
   * Serialize unkown values into string
   * @param args
   * @returns {string} hash
   */
  public hash(args: unknown, prefix: string = 'cached'): string {
    return hashObject(args, prefix);
  }

  /**
   * Set cache data with keys, data, and ttl
   * @param {unknown} keys
   * @param {unknown} data
   * @param {ICacheParams} config
   */
  public set(keys: unknown, data: unknown, config?: ICacheParams): void {
    const hash = this.hash(keys);
    const { expiresAt, staleAt } = this.parseConfig(config);
    this.cache.set(hash, { data, info: { expiresAt, staleAt } });
  }

  /**
   * Find cached data for the specified keys
   * @param {unknown} keys
   * @returns {[data, expired] | undefined} data or undefined
   */
  private find(keys: unknown): [unknown, boolean] | undefined {
    const hash = this.hash(keys);
    const found = this.cache.get(hash);
    if (!found) return undefined;
    const now = Date.now();
    const { data, info } = found;
    if (info.expiresAt > now) {
      return [data, false];
    }
    // remove it from the cache
    this.cache.delete(hash);
    return info.staleAt > now ? [data, true] : undefined;
  }

  /**
   * Get cached data for the specified keys
   * @param {unknown} keys
   * @returns {data | undefined} data or undefined
   */
  public get(keys: unknown) {
    const found = this.find(keys);
    if (!found) return undefined;
    const [data, expired] = found;
    return expired ? undefined : data;
  }

  /**
   * Get/set cached data using an asycn function
   * @param {unknown} args
   * @param {Function} run
   * @param {ICacheParams} config
   */
  public async request<T>(args: unknown, run: (k: unknown) => Promise<T>, config?: ICacheParams) {
    const hash = this.hash(args);
    const callback = async () => {
      const shared = shareRequest<T>(hash, () => run(args));
      const { data, error } = await tryCatch(shared);
      if (error) throw error;
      if (data) this.set(hash, data, config);
      return data;
    };
    const found = this.find(hash);
    if (!found) return callback();
    const [data, expired] = found;
    if (expired) {
      // background refresh: the stale data is returned now, so a failed refresh is ignored
      callback().catch(() => {});
    }
    return data as T;
  }
}
