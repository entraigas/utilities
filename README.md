# utilities

Small, dependency-free TypeScript helpers:

| File                                     | What it gives you                                                                  |
| ---------------------------------------- | ---------------------------------------------------------------------------------- |
| [`try-catch.ts`](./try-catch.ts)         | `tryCatch` / `tryCatchSync`: errors as return values instead of `try/catch` blocks |
| [`share-request.ts`](./share-request.ts) | `shareRequest`: identical async requests that are already running share one call   |
| [`utils.ts`](./utils.ts)                 | Type and emptiness checks (`isString`, `isEmpty`, …)                               |
| [`Cache.class.ts`](./Cache.class.ts)     | `Cache`: in-memory cache with max age and stale-while-revalidate                   |

## Install

The package isn't published to npm. Copy the files you need into your project (`Cache.class.ts` needs the other three), or clone the repo:

```bash
git clone https://github.com/entraigas/utilities.git
npm run build   # compiles with tsc
```

---

## tryCatch

Wraps a promise (or a function, for the sync version) and returns `{ data }` or `{ error }`, so you can handle failures without nesting `try/catch`.

```ts
import { tryCatch, tryCatchSync } from './try-catch'

const { data, error } = await tryCatch(fetch('/api/user').then(r => r.json()))
if (error) {
  console.error('Request failed', error)
  return
}
console.log(data)

const parsed = tryCatchSync(() => JSON.parse(text))
if ('error' in parsed) {
  // invalid JSON
}
```

| Function       | Signature                                                                    |
| -------------- | ---------------------------------------------------------------------------- |
| `tryCatch`     | `tryCatch<T>(promise: Promise<T>): Promise<{ data: T } \| { error: Error }>` |
| `tryCatchSync` | `tryCatchSync<T>(run: () => T): { data: T } \| { error: Error }`             |

---

## shareRequest

While a request for a given `key` is still running, later calls with the same key get the same promise instead of starting a new request. When it settles (resolves or rejects) the key is freed, so the next call runs again.

```ts
import { shareRequest } from './share-request';

const getUser = (id: string) =>
  shareRequest(`user:${id}`, () => fetch(`/api/users/${id}`).then((r) => r.json()));

// Only one HTTP request is sent:
const [a, b] = await Promise.all([getUser('42'), getUser('42')]);
```

`shareRequest<T>(key: string, run: () => Promise<T>): Promise<T>`

It does not cache results; combine it with `Cache` for that (which `Cache.request` already does).

---

## utils

Type guards that take `unknown` and return `boolean`.

| Function            | `true` when the value is…                                                             |
| ------------------- | ------------------------------------------------------------------------------------- |
| `isNumber`          | a finite number (`NaN` and `Infinity` are `false`)                                    |
| `isString`          | a string                                                                              |
| `isBoolean`         | a boolean                                                                             |
| `isArray`           | an array                                                                              |
| `isObject`          | a non-null, non-array object                                                          |
| `isFunction`        | a function                                                                            |
| `isUndefined`       | `undefined`                                                                           |
| `isNull`            | `null`                                                                                |
| `isNullOrUndefined` | `null` or `undefined`                                                                 |
| `isEmptyString`     | a string that is empty or only whitespace                                             |
| `isEmptyArray`      | an array with no items                                                                |
| `isEmptyObject`     | a plain object with no own keys                                                       |
| `isEmpty`           | any of the four above: empty string, empty array, empty object, or `null`/`undefined` |

```ts
import { isEmpty, isNumber } from './utils';

isNumber(NaN); // false
isEmpty('   '); // true
isEmpty({}); // true
isEmpty(0); // false
```

---

## Cache

An in-memory cache backed by a `Map`. Each entry has two deadlines:

- **maxAge**: until then the entry is fresh and returned as-is.
- **swr** (stale-while-revalidate): between `maxAge` and `swr` the entry is stale. `get()` treats it as missing, but `request()` returns it right away and refreshes it in the background.
- After `swr` the entry is gone.

Both values are in **seconds**. Defaults: `maxAge` 300 (5 min), `swr` 600 (10 min). If you pass only `maxAge` to the constructor, `swr` defaults to `maxAge * 2`.

### Keys

A key can be anything. Strings are used as-is; any other value is turned into a hash string with `JSON.stringify` and a 32-bit hash, so `['user', 42]` and `{ id: 42 }` both work as keys. Objects with the same contents but a different property order produce different keys.

### Usage

```ts
import Cache from './Cache.class';

const cache = new Cache({ maxAge: 60, swr: 300 });

// Manual get/set
cache.set(['user', 42], { name: 'Ada' });
cache.get(['user', 42]); // { name: 'Ada' }
cache.set(['user', 42], { name: 'Ada' }, { maxAge: 1 }); // per-entry override

// Fetch-through: cached, deduplicated, revalidated in the background
const user = await cache.request(['user', 42], () => fetch('/api/users/42').then((r) => r.json()));
```

### API

| Method                                  | Description                                                                                                                                                                                                                                                                                                                                                               |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `new Cache(config?: { maxAge?, swr? })` | Create a cache with default lifetimes (seconds).                                                                                                                                                                                                                                                                                                                          |
| `set(keys, data, config?)`              | Store `data`. `config` overrides `maxAge` / `swr` for this entry.                                                                                                                                                                                                                                                                                                         |
| `get(keys)`                             | Fresh data, or `undefined` if missing, stale or expired.                                                                                                                                                                                                                                                                                                                  |
| `request(keys, run, config?)`           | Returns fresh data from the cache; if stale, returns it and calls `run(keys)` in the background to refresh it (if that refresh fails, the error is ignored and the stale entry is dropped); if missing, awaits `run(keys)` and caches the result. Concurrent calls for the same key share one `run` call. Errors from an awaited `run` are thrown, and nothing is cached. |
| `remove(keys)`                          | Delete one entry. Returns `true` if it existed.                                                                                                                                                                                                                                                                                                                           |
| `clear()`                               | Delete every entry.                                                                                                                                                                                                                                                                                                                                                       |
| `hash(keys, prefix = 'cached')`         | The string key used internally for `keys`.                                                                                                                                                                                                                                                                                                                                |

The helpers `hashTo32bit(text)` and `hashObject(value, prefix?)` are also exported.

### Notes

- Falsy results from `run` (`0`, `''`, `false`, `null`) are returned but not cached.
- Expired entries are removed when they are read, not on a timer.

---

## License

[MIT](./LICENSE) © 2025 Marcelo Entraigas
