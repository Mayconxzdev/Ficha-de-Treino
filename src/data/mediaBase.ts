/** Resolve public static asset URLs (/demonstracoes/*, /ocr/*) against an optional external CDN (e.g. Cloudflare R2). */
const rawBase =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_MEDIA_BASE_URL
    ? String(import.meta.env.VITE_MEDIA_BASE_URL).trim().replace(/\/+$/, '')
    : '';

export const MEDIA_BASE_URL = rawBase;

export function mediaUrl(path: string): string {
  if (!path) return path;
  if (/^https?:\/\//i.test(path)) return path;
  if (!MEDIA_BASE_URL) return path;
  return path.startsWith('/') ? `${MEDIA_BASE_URL}${path}` : `${MEDIA_BASE_URL}/${path}`;
}
