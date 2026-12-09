import { describe, expect, it } from 'vitest';
import {
  get,
  isArray,
  isBoolean,
  isEmpty,
  isEmptyArray,
  isEmptyObject,
  isEmptyString,
  isFunction,
  isNull,
  isNullOrUndefined,
  isNumber,
  isObject,
  isString,
  isUndefined,
} from '../src/utils';

const fn = () => {};

describe('isNumber', () => {
  it.each([0, -1, 3.14, Number.MAX_SAFE_INTEGER])('true for %s', (v) =>
    expect(isNumber(v)).toBe(true),
  );
  it.each([NaN, Infinity, -Infinity, '1', null, undefined, {}, []])('false for %s', (v) =>
    expect(isNumber(v)).toBe(false),
  );
});

describe('isString', () => {
  it.each(['', 'a', ' '])('true for %j', (v) => expect(isString(v)).toBe(true));
  it.each([1, null, undefined, {}, [], new String('a')])('false for %s', (v) =>
    expect(isString(v)).toBe(false),
  );
});

describe('isBoolean', () => {
  it.each([true, false])('true for %s', (v) => expect(isBoolean(v)).toBe(true));
  it.each([0, 1, 'true', null, undefined])('false for %s', (v) => expect(isBoolean(v)).toBe(false));
});

describe('isArray', () => {
  it.each([[[]], [[1, 2]]])('true for %j', (v) => expect(isArray(v)).toBe(true));
  it.each([{}, 'abc', null, undefined, { length: 0 }])('false for %j', (v) =>
    expect(isArray(v)).toBe(false),
  );
});

describe('isObject', () => {
  it.each([{}, { a: 1 }, new Date(), new Map()])('true for %s', (v) =>
    expect(isObject(v)).toBe(true),
  );
  it.each([null, [], 'a', 1, undefined, fn])('false for %s', (v) =>
    expect(isObject(v)).toBe(false),
  );
});

describe('isFunction', () => {
  it.each([fn, () => {}, async () => {}, class {}])('true for %s', (v) =>
    expect(isFunction(v)).toBe(true),
  );
  it.each([{}, null, 'fn', undefined])('false for %s', (v) => expect(isFunction(v)).toBe(false));
});

describe('isUndefined', () => {
  it('true for undefined', () => expect(isUndefined(undefined)).toBe(true));
  it.each([null, 0, '', false])('false for %j', (v) => expect(isUndefined(v)).toBe(false));
});

describe('isNull', () => {
  it('true for null', () => expect(isNull(null)).toBe(true));
  it.each([undefined, 0, '', false])('false for %j', (v) => expect(isNull(v)).toBe(false));
});

describe('isNullOrUndefined', () => {
  it.each([null, undefined])('true for %s', (v) => expect(isNullOrUndefined(v)).toBe(true));
  it.each([0, '', false, NaN, {}])('false for %s', (v) => expect(isNullOrUndefined(v)).toBe(false));
});

describe('isEmptyString', () => {
  it.each(['', ' ', '\t\n  '])('true for %j', (v) => expect(isEmptyString(v)).toBe(true));
  it.each(['a', ' a ', null, undefined, []])('false for %j', (v) =>
    expect(isEmptyString(v)).toBe(false),
  );
});

describe('isEmptyArray', () => {
  it('true for []', () => expect(isEmptyArray([])).toBe(true));
  it.each([[[1]], [{}], [''], [null]])('false for %j', (v) => expect(isEmptyArray(v)).toBe(false));
});

describe('isEmptyObject', () => {
  it('true for {}', () => expect(isEmptyObject({})).toBe(true));
  it.each([{ a: 1 }, [], null, undefined, ''])('false for %j', (v) =>
    expect(isEmptyObject(v)).toBe(false),
  );
});

describe('isEmpty', () => {
  it.each(['', '   ', [], {}, null, undefined])('true for %j', (v) =>
    expect(isEmpty(v)).toBe(true),
  );
  it.each([0, false, 'a', [0], { a: undefined }, NaN, fn])('false for %s', (v) =>
    expect(isEmpty(v)).toBe(false),
  );
});

describe('get', () => {
  const data = {
    user: {
      name: 'Ada',
      tags: ['admin', 'dev'],
      address: { city: 'Córdoba', zip: null },
      stats: { visits: 0, active: false, note: '' },
    },
    items: [{ id: 1 }, { id: 2, children: [{ id: 21 }] }],
    'dotted.key': 'flat',
    empty: undefined,
  };

  describe('string paths', () => {
    it('reads a top-level property', () => {
      expect(get(data, 'items')).toBe(data.items);
    });

    it('reads nested properties with dot notation', () => {
      expect(get(data, 'user.name')).toBe('Ada');
      expect(get(data, 'user.address.city')).toBe('Córdoba');
    });

    it('reads array items with bracket notation', () => {
      expect(get(data, 'user.tags[1]')).toBe('dev');
      expect(get(data, 'items[1].children[0].id')).toBe(21);
    });

    it('reads array items with dot notation', () => {
      expect(get(data, 'user.tags.0')).toBe('admin');
      expect(get(data, 'items.1.id')).toBe(2);
    });

    it('accepts a leading bracket', () => {
      expect(get(['a', 'b'], '[1]')).toBe('b');
    });

    it('ignores empty segments', () => {
      expect(get(data, '.user..name.')).toBe('Ada');
    });

    it('returns the object itself for an empty path', () => {
      expect(get(data, '')).toBe(data);
    });

    it('reads properties of primitive values', () => {
      expect(get(data, 'user.name.length')).toBe(3);
    });
  });

  describe('array paths', () => {
    it('reads nested properties from a key list', () => {
      expect(get(data, ['user', 'address', 'city'])).toBe('Córdoba');
    });

    it('accepts numeric indexes', () => {
      expect(get(data, ['items', 1, 'children', 0, 'id'])).toBe(21);
    });

    it('treats each key literally, including dots', () => {
      expect(get(data, ['dotted.key'])).toBe('flat');
      expect(get(data, 'dotted.key')).toBeUndefined();
    });

    it('returns the object itself for an empty key list', () => {
      expect(get(data, [])).toBe(data);
    });
  });

  describe('missing values', () => {
    it('returns undefined when the path does not exist', () => {
      expect(get(data, 'user.missing')).toBeUndefined();
      expect(get(data, 'user.tags[5]')).toBeUndefined();
    });

    it('returns undefined when an intermediate value is missing or null', () => {
      expect(get(data, 'nope.deeper.still')).toBeUndefined();
      expect(get(data, 'user.address.zip.code')).toBeUndefined();
    });

    it('returns the default value when the path does not exist', () => {
      expect(get(data, 'user.missing', 'fallback')).toBe('fallback');
      expect(get(data, ['nope', 'deeper'], 42)).toBe(42);
    });

    it('returns the default value when the property is undefined', () => {
      expect(get(data, 'empty', 'fallback')).toBe('fallback');
    });

    it('returns the default value when obj is null or undefined', () => {
      expect(get(null, 'a.b', 'fallback')).toBe('fallback');
      expect(get(undefined, 'a', 'fallback')).toBe('fallback');
      expect(get(null, 'a')).toBeUndefined();
    });
  });

  describe('falsy values', () => {
    it('returns null instead of the default value', () => {
      expect(get(data, 'user.address.zip', 'fallback')).toBeNull();
    });

    it.each([
      ['user.stats.visits', 0],
      ['user.stats.active', false],
      ['user.stats.note', ''],
    ])('returns %s as %j instead of the default value', (path, expected) => {
      expect(get(data, path, 'fallback')).toBe(expected);
    });
  });
});
