// Helper to prefix internal paths with Astro's configured base (supports GitHub Pages subpath)
export function withBase(path = '/') {
  const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${base}${clean}`;
}
