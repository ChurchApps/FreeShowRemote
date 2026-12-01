export type DeviceKind = 'mini' | 'laptop' | 'desktop' | 'tower';

export interface DeviceMeta {
  platform?: string | null;
  device?: string | null;
}

/**
 * Best-effort guess at what kind of computer the connected server is.
 * Uses advertised metadata when present, otherwise falls back to the name.
 */
export const deviceKind = (name?: string | null, meta?: DeviceMeta | null): DeviceKind => {
  // `name` may be a hostname from the Bonjour TXT `name` field (e.g. "Johns-MacBook-Pro.local")
  const hinted = `${meta?.device ?? ''} ${meta?.platform ?? ''}`.trim().toLowerCase();
  const source = (hinted || name || '').toLowerCase();

  if (/macbook/.test(source)) return 'laptop';
  if (/mac[- ]?mini|mac[- ]?studio|(^|[^a-z])mini([^a-z]|$)|studio/.test(source)) return 'mini';
  if (/imac/.test(source)) return 'desktop';
  if (/^laptop-/.test(source)) return 'laptop';
  if (/^desktop-/.test(source)) return 'tower';
  if (/laptop|notebook/.test(source)) return 'laptop';
  if (/tower|(^|[^a-z])pc([^a-z]|$)|-pc/.test(source)) return 'tower';
  return 'desktop';
};
