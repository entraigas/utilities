export async function tryCatch<T>(
  promise: Promise<T>,
): Promise<{ data: T; error?: undefined } | { error: Error; data?: undefined }> {
  try {
    const data = (await promise) as T;
    return { data };
  } catch (error: unknown) {
    return { error } as { error: Error };
  }
}

export function tryCatchSync<T = unknown>(run: () => T): { data: T } | { error: Error } {
  try {
    const data = run();
    return { data };
  } catch (error: unknown) {
    return { error } as { error: Error };
  }
}
