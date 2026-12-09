import { describe, expect, it } from 'vitest';
import {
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
