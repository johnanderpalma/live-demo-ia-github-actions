/** Prefixes a path with the configured base (GitHub Pages serves the site under /<repo>/). */
export function withBase(path: string): string {
  const base = import.meta.env.BASE_URL.replace(/\/+$/, '');
  return `${base}/${path.replace(/^\/+/, '')}`;
}
