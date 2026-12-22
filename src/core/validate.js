// Shared input checks: pure, so the web trigger, the resolvers and the upload screen all apply the same rules.

export const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;
export const PLATFORM = /^[A-Za-z0-9_.-]{1,32}$/;
export const PROJECT_KEY = /^[A-Z][A-Z0-9_]{1,9}$/;
export const ISSUE_KEY = /^[A-Z][A-Z0-9_]{1,9}-\d{1,9}$/;

export const isSafeId = (v) => typeof v === 'string' && SAFE_ID.test(v);

/** Returns an error message for bad capture meta, or null when it is fine. */
export function validateMeta(meta) {
  if (!meta || typeof meta !== 'object') return 'Missing capture details.';
  if (!isSafeId(meta.map)) return 'map must be 1 to 64 letters, digits, "_" or "-".';
  if (!isSafeId(meta.runId)) return 'run_id must be 1 to 64 letters, digits, "_" or "-".';
  if (!Number.isInteger(meta.build) || meta.build < 0 || meta.build > 1e9) return 'build must be a whole number from 0 to 1000000000.';
  if (typeof meta.platform !== 'string' || !PLATFORM.test(meta.platform)) return 'platform must be 1 to 32 letters, digits, ".", "_" or "-".';
  return null;
}
