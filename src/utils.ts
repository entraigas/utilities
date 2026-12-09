export function isNumber(val: unknown): boolean {
  return typeof val === 'number' && Number.isFinite(val);
}

export function isString(val: unknown): boolean {
  return typeof val === 'string';
}
export function isBoolean(val: unknown): boolean {
  return typeof val === 'boolean';
}

export function isArray(val: unknown): boolean {
  return Array.isArray(val);
}

export function isObject(val: unknown): boolean {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

export function isFunction(val: unknown): boolean {
  return typeof val === 'function';
}

export function isUndefined(val: unknown): boolean {
  return typeof val === 'undefined';
}

export function isNull(val: unknown): boolean {
  return val === null;
}

export function isNullOrUndefined(val: unknown): boolean {
  return val === null || typeof val === 'undefined';
}

export function isEmptyString(val: unknown): boolean {
  return typeof val === 'string' && val.trim() === '';
}

export function isEmptyArray(val: unknown): boolean {
  return Array.isArray(val) && val.length === 0;
}

export function isEmptyObject(val: unknown): boolean {
  return (
    typeof val === 'object' && val !== null && !Array.isArray(val) && Object.keys(val).length === 0
  );
}

export function isEmpty(val: unknown): boolean {
  return isEmptyString(val) || isEmptyArray(val) || isEmptyObject(val) || isNullOrUndefined(val);
}

export function get<T = unknown>(
  obj: Record<string, any> | null | undefined,
  path: string | Array<string | number>,
  defaultValue?: T,
) {
  if (obj == null) return defaultValue;
  if (!isArray(path) && !isString(path)) return defaultValue;

  // Convert string path 'a[0].b' -> ['a', '0', 'b']
  const keys = Array.isArray(path)
    ? path
    : path
        .replace(/\[(\d+)\]/g, '.$1')
        .split('.')
        .filter(Boolean);

  let result = obj;
  for (const key of keys) {
    if (result == null) return defaultValue;
    result = result[key];
  }

  return result === undefined ? defaultValue : result;
}
