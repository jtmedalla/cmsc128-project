/**
 * The status token from what a resident types or pastes: a bare tracking code
 * or the whole status link. Null when nothing usable is left.
 */
export function parseTrackingCode(input: string): string | null {
  const trimmed = input.trim();
  const fromLink = /\/status\/([^/?#\s]+)/.exec(trimmed)?.[1];
  const code = fromLink ?? trimmed;
  return /^[\w-]+$/.test(code) ? code : null;
}
