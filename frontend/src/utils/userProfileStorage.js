/**
 * User Profile Storage & Sanitization Utility
 * Key: prop_sim_user_profile
 */

export const PROFILE_STORAGE_KEY = 'prop_sim_user_profile';

export const DEFAULT_USER_PROFILE = Object.freeze({
  displayName: 'Code XR',
  roleTitle: 'Institutional Prop Trader',
  avatarUrl: '',
});

/**
 * Sanitizes display name input. Empty/whitespace strings fallback to 'Code XR'.
 * Truncates at 100 characters.
 */
export function sanitizeDisplayName(name) {
  if (typeof name !== 'string') return DEFAULT_USER_PROFILE.displayName;
  const trimmed = name.trim();
  if (!trimmed) return DEFAULT_USER_PROFILE.displayName;
  return trimmed.slice(0, 100);
}

/**
 * Loads user profile from storage. If storage empty, corrupt, or invalid, returns default profile.
 */
export function loadUserProfile(storage = globalThis.localStorage) {
  if (!storage) return { ...DEFAULT_USER_PROFILE };
  try {
    const raw = storage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_USER_PROFILE };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ...DEFAULT_USER_PROFILE };
    }
    return {
      displayName: sanitizeDisplayName(parsed.displayName),
      roleTitle: typeof parsed.roleTitle === 'string' && parsed.roleTitle.trim()
        ? parsed.roleTitle.trim().slice(0, 100)
        : DEFAULT_USER_PROFILE.roleTitle,
      avatarUrl: typeof parsed.avatarUrl === 'string' ? parsed.avatarUrl : DEFAULT_USER_PROFILE.avatarUrl,
    };
  } catch (_err) {
    return { ...DEFAULT_USER_PROFILE };
  }
}

/**
 * Saves user profile to storage.
 * Traps QuotaExceededError and returns false on failure, true on success.
 */
export function saveUserProfile(profile, storage = globalThis.localStorage) {
  if (!storage) return false;
  const sanitized = {
    displayName: sanitizeDisplayName(profile?.displayName),
    roleTitle: typeof profile?.roleTitle === 'string' && profile.roleTitle.trim()
      ? profile.roleTitle.trim().slice(0, 100)
      : DEFAULT_USER_PROFILE.roleTitle,
    avatarUrl: typeof profile?.avatarUrl === 'string' ? profile.avatarUrl : '',
  };
  try {
    storage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(sanitized));
    return true;
  } catch (_err) {
    // QuotaExceededError handling without crashing
    return false;
  }
}

/**
 * Resets user profile in storage to default profile.
 */
export function resetUserProfile(storage = globalThis.localStorage) {
  if (storage) {
    try {
      storage.removeItem(PROFILE_STORAGE_KEY);
    } catch (_err) {
      // ignore
    }
  }
  return { ...DEFAULT_USER_PROFILE };
}
