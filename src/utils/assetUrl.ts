export function assetUrl(path: string): string {
  if (!path) return path;
  if (
    /^(https?:)?\/\//.test(path) ||
    path.startsWith('data:') ||
    path.startsWith('./') ||
    path.startsWith('../') ||
    path.startsWith('blob:') ||
    path.startsWith('/src/')
  ) {
    return path;
  }
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}${path.replace(/^\/+/, '')}`;
}
