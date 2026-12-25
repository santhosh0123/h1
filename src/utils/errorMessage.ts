/**
 * Turns an error into text for the screen. Firestore errors arrive as a JSON string that also
 * holds the user's id and email for the console; only the reason is ever shown.
 */
export function formatErrorMessage(
  err: unknown,
  fallback: string,
  options: { includePath?: boolean } = {}
): string {
  if (!(err instanceof Error)) return fallback;
  try {
    const parsed = JSON.parse(err.message) as { error?: unknown; path?: unknown };
    if (parsed && typeof parsed === 'object') {
      if (typeof parsed.error !== 'string') return fallback;
      return options.includePath && parsed.path
        ? `${parsed.error} (${String(parsed.path)})`
        : parsed.error;
    }
  } catch {
    // Not a Firestore error: the message is already plain text
  }
  return err.message || fallback;
}
