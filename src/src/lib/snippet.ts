export interface SnippetOptions {
  /** Abbreviate 40-char commit SHAs (keeps lines readable on a 1920px slide). Default true. */
  shortSha?: boolean;
}

/**
 * Extracts a fragment of a real file of this repo so slides always show the code that actually runs.
 * The fragment starts at the first line whose trimmed text starts with `startMarker`.
 * Throws at build time if the marker disappears, so the deck never shows stale snippets.
 */
export function snippet(raw: string, startMarker: string, lineCount: number, options: SnippetOptions = {}): string {
  const { shortSha = true } = options;
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const start = lines.findIndex((line) => line.trim().startsWith(startMarker));
  if (start === -1) {
    throw new Error(`snippet(): marker "${startMarker}" not found`);
  }
  const fragment = lines.slice(start, start + lineCount);
  const indent = Math.min(
    ...fragment.filter((line) => line.trim().length > 0).map((line) => line.match(/^\s*/)?.[0].length ?? 0),
  );
  const text = fragment.map((line) => line.slice(indent)).join('\n').trimEnd();
  return shortSha ? text.replace(/@([0-9a-f]{7})[0-9a-f]{33}\b/g, '@$1…') : text;
}

/** Joins several snippets with an ellipsis comment line between them. */
export function join(parts: string[], comment = '# …'): string {
  return parts.join(`\n${comment}\n`);
}
