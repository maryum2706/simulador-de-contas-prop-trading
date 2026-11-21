/**
 * Spatial Theme Storage & Definitions Utility
 * Key: prop_sim_atmosphere
 */

export const ATMOSPHERE_STORAGE_KEY = 'prop_sim_atmosphere';
export const DEFAULT_ATMOSPHERE = 'midnight';
export const VALID_ATMOSPHERES = ['midnight', 'emerald', 'indigo', 'titanium'];

export const ATMOSPHERES = Object.freeze({
  midnight: {
    id: 'midnight',
    name: 'Midnight Obsidian',
    description: 'Ambiente escuro espacial com iluminação quente âmbar e reflexos dourados.',
    color: '#F59E0B',
    accent: '#10B981',
    bgBase: '#08090C',
    cardBorder: 'rgba(255, 255, 255, 0.12)',
    cardBg: 'rgba(22, 23, 29, 0.65)',
    pillBg: 'rgba(30, 32, 40, 0.75)',
  },
  emerald: {
    id: 'emerald',
    name: 'Deep Emerald Prop',
    description: 'Estética quantitativa de alta fidelidade com esmeralda e ciano.',
    color: '#10B981',
    accent: '#06B6D4',
    bgBase: '#050D0A',
    cardBorder: 'rgba(16, 185, 129, 0.16)',
    cardBg: 'rgba(8, 24, 18, 0.65)',
    pillBg: 'rgba(12, 36, 26, 0.75)',
  },
  indigo: {
    id: 'indigo',
    name: 'Cosmic Royal Indigo',
    description: 'Azul noturno cinematográfico com iluminação safira e violeta.',
    color: '#6366F1',
    accent: '#38BDF8',
    bgBase: '#070A18',
    cardBorder: 'rgba(129, 140, 248, 0.18)',
    cardBg: 'rgba(13, 19, 44, 0.65)',
    pillBg: 'rgba(20, 28, 62, 0.75)',
  },
  titanium: {
    id: 'titanium',
    name: 'Architectural Titanium',
    description: 'Estúdio monocromático de luxo com vidro fosco e reflexos de titânio.',
    color: '#94A3B8',
    accent: '#F1F5F9',
    bgBase: '#0B0D11',
    cardBorder: 'rgba(255, 255, 255, 0.15)',
    cardBg: 'rgba(26, 29, 36, 0.65)',
    pillBg: 'rgba(38, 42, 52, 0.75)',
  },
});

export function loadAtmosphere(storage = globalThis.localStorage) {
  if (!storage) return DEFAULT_ATMOSPHERE;
  try {
    const raw = storage.getItem(ATMOSPHERE_STORAGE_KEY);
    if (raw && VALID_ATMOSPHERES.includes(raw)) {
      return raw;
    }
    return DEFAULT_ATMOSPHERE;
  } catch (_err) {
    return DEFAULT_ATMOSPHERE;
  }
}

export function saveAtmosphere(atmosphere, storage = globalThis.localStorage) {
  if (!storage) return false;
  const valid = VALID_ATMOSPHERES.includes(atmosphere) ? atmosphere : DEFAULT_ATMOSPHERE;
  try {
    storage.setItem(ATMOSPHERE_STORAGE_KEY, valid);
    return true;
  } catch (_err) {
    return false;
  }
}

export function resetAtmosphere(storage = globalThis.localStorage) {
  if (storage) {
    try {
      storage.removeItem(ATMOSPHERE_STORAGE_KEY);
    } catch (_err) {
      // ignore
    }
  }
  return DEFAULT_ATMOSPHERE;
}

export function getActiveTheme(atmosphere) {
  if (
    typeof atmosphere === 'string' &&
    VALID_ATMOSPHERES.includes(atmosphere) &&
    Object.prototype.hasOwnProperty.call(ATMOSPHERES, atmosphere)
  ) {
    return ATMOSPHERES[atmosphere];
  }
  return ATMOSPHERES[DEFAULT_ATMOSPHERE];
}
