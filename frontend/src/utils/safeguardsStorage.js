/**
 * Safeguards (Travas de Segurança) Storage Utility
 * Key: prop_sim_safeguards
 */

export const SAFEGUARDS_STORAGE_KEY = 'prop_sim_safeguards';

export const DEFAULT_SAFEGUARDS = Object.freeze({
  trailingLock: true,
  dailyHardStop: true,
  eodMode: false,
});

function coerceSafeguardValue(val, fallback) {
  if (val === null || val === undefined) {
    return fallback;
  }
  if (typeof val === 'boolean') {
    return val;
  }
  if (typeof val === 'number') {
    return val !== 0;
  }
  if (typeof val === 'string') {
    const trimmed = val.trim().toLowerCase();
    if (trimmed === 'true' || trimmed === '1' || trimmed === 'yes' || trimmed === 'enabled') {
      return true;
    }
    if (trimmed === 'false' || trimmed === '0' || trimmed === 'no' || trimmed === 'disabled') {
      return false;
    }
    return Boolean(val);
  }
  return fallback;
}

/**
 * Loads safeguards from storage.
 * Coerces non-boolean values to boolean and falls back to default values for missing keys.
 */
export function loadSafeguards(storage = globalThis.localStorage) {
  if (!storage) return { ...DEFAULT_SAFEGUARDS };
  try {
    const raw = storage.getItem(SAFEGUARDS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAFEGUARDS };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ...DEFAULT_SAFEGUARDS };
    }
    return {
      trailingLock: coerceSafeguardValue(parsed.trailingLock, DEFAULT_SAFEGUARDS.trailingLock),
      dailyHardStop: coerceSafeguardValue(parsed.dailyHardStop, DEFAULT_SAFEGUARDS.dailyHardStop),
      eodMode: coerceSafeguardValue(parsed.eodMode, DEFAULT_SAFEGUARDS.eodMode),
    };
  } catch (_err) {
    return { ...DEFAULT_SAFEGUARDS };
  }
}

/**
 * Saves safeguards to storage.
 */
export function saveSafeguards(safeguards, storage = globalThis.localStorage) {
  if (!storage) return false;
  const current = loadSafeguards(storage);
  const candidate = safeguards && typeof safeguards === 'object' ? safeguards : {};
  const validated = {
    trailingLock: candidate.trailingLock !== undefined
      ? coerceSafeguardValue(candidate.trailingLock, current.trailingLock)
      : current.trailingLock,
    dailyHardStop: candidate.dailyHardStop !== undefined
      ? coerceSafeguardValue(candidate.dailyHardStop, current.dailyHardStop)
      : current.dailyHardStop,
    eodMode: candidate.eodMode !== undefined
      ? coerceSafeguardValue(candidate.eodMode, current.eodMode)
      : current.eodMode,
  };
  try {
    storage.setItem(SAFEGUARDS_STORAGE_KEY, JSON.stringify(validated));
    return true;
  } catch (_err) {
    return false;
  }
}

/**
 * Toggles a specific safeguard key and persists the result.
 */
export function toggleSafeguardKey(key, currentSafeguards, storage = globalThis.localStorage) {
  const current = currentSafeguards || loadSafeguards(storage);
  const updated = {
    ...current,
    [key]: !current[key],
  };
  saveSafeguards(updated, storage);
  return updated;
}

/**
 * Resets safeguards in storage.
 */
export function resetSafeguards(storage = globalThis.localStorage) {
  if (storage) {
    try {
      storage.removeItem(SAFEGUARDS_STORAGE_KEY);
    } catch (_err) {
      // ignore
    }
  }
  return { ...DEFAULT_SAFEGUARDS };
}
