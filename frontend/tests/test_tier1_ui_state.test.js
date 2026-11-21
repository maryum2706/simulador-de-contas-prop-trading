/**
 * Tier 1 Tests: State & Persistence Contracts (22 tests)
 * Runner: Node.js Native Test Runner (node:test)
 */

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  setupTestEnvironment,
  SAMPLE_SIMULATION_DATA,
} from './helpers.js';
import {
  PROFILE_STORAGE_KEY,
  DEFAULT_USER_PROFILE,
  loadUserProfile,
  saveUserProfile,
  resetUserProfile,
} from '../src/utils/userProfileStorage.js';
import {
  SAFEGUARDS_STORAGE_KEY,
  DEFAULT_SAFEGUARDS,
  loadSafeguards,
  saveSafeguards,
  toggleSafeguardKey,
} from '../src/utils/safeguardsStorage.js';
import {
  resolveModalTypeFromAction,
  computeGoalAuditMetrics,
} from '../src/utils/goalAuditLogic.js';

describe('Tier 1: User Profile Persistence Contract', () => {
  let storage;

  beforeEach(() => {
    storage = setupTestEnvironment();
  });

  it('T1.1: Loads DEFAULT_USER_PROFILE when storage is empty', () => {
    const profile = loadUserProfile(storage);
    assert.deepEqual(profile, DEFAULT_USER_PROFILE);
    assert.equal(profile.displayName, 'Code XR');
    assert.equal(profile.roleTitle, 'Institutional Prop Trader');
    assert.equal(profile.avatarUrl, '');
  });

  it('T1.2: Saves custom displayName and serializes under prop_sim_user_profile', () => {
    const success = saveUserProfile({ displayName: 'Alpha Trader' }, storage);
    assert.equal(success, true);
    const raw = storage.getItem(PROFILE_STORAGE_KEY);
    assert.ok(raw);
    const parsed = JSON.parse(raw);
    assert.equal(parsed.displayName, 'Alpha Trader');
  });

  it('T1.3: Saves custom roleTitle and verifies storage serialization', () => {
    const success = saveUserProfile({
      displayName: 'Beta Trader',
      roleTitle: 'Quantitative Analyst',
    }, storage);
    assert.equal(success, true);
    const loaded = loadUserProfile(storage);
    assert.equal(loaded.roleTitle, 'Quantitative Analyst');
  });

  it('T1.4: Saves preset avatar URL and verifies persistence', () => {
    const preset = 'https://images.unsplash.com/photo-trader.png';
    saveUserProfile({ avatarUrl: preset }, storage);
    const loaded = loadUserProfile(storage);
    assert.equal(loaded.avatarUrl, preset);
  });

  it('T1.5: Saves base64 avatar URL and verifies persistence', () => {
    const base64Avatar = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const success = saveUserProfile({ avatarUrl: base64Avatar }, storage);
    assert.equal(success, true);
    const loaded = loadUserProfile(storage);
    assert.equal(loaded.avatarUrl, base64Avatar);
  });

  it('T1.6: Re-initialization hydrates stored profile correctly', () => {
    saveUserProfile({
      displayName: 'Hydrated Trader',
      roleTitle: 'Senior Risk Manager',
      avatarUrl: 'data:image/png;base64,avatar123',
    }, storage);

    // Simulate fresh load from storage
    const loaded = loadUserProfile(storage);
    assert.equal(loaded.displayName, 'Hydrated Trader');
    assert.equal(loaded.roleTitle, 'Senior Risk Manager');
    assert.equal(loaded.avatarUrl, 'data:image/png;base64,avatar123');
  });

  it('T1.7: Reset profile removes key and restores default values', () => {
    saveUserProfile({ displayName: 'Custom User' }, storage);
    assert.ok(storage.getItem(PROFILE_STORAGE_KEY));

    const resetProfile = resetUserProfile(storage);
    assert.equal(storage.getItem(PROFILE_STORAGE_KEY), null);
    assert.deepEqual(resetProfile, DEFAULT_USER_PROFILE);
    assert.equal(resetProfile.displayName, 'Code XR');
  });
});

describe('Tier 1: Safeguards Persistence Contract', () => {
  let storage;

  beforeEach(() => {
    storage = setupTestEnvironment();
  });

  it('T1.8: Loads DEFAULT_SAFEGUARDS on fresh launch', () => {
    const safeguards = loadSafeguards(storage);
    assert.deepEqual(safeguards, DEFAULT_SAFEGUARDS);
    assert.equal(safeguards.trailingLock, true);
    assert.equal(safeguards.dailyHardStop, true);
    assert.equal(safeguards.eodMode, false);
  });

  it('T1.9: Toggling trailingLock flips to false and persists to prop_sim_safeguards', () => {
    const current = loadSafeguards(storage);
    const updated = toggleSafeguardKey('trailingLock', current, storage);
    assert.equal(updated.trailingLock, false);

    const reloaded = loadSafeguards(storage);
    assert.equal(reloaded.trailingLock, false);
  });

  it('T1.10: Toggling dailyHardStop flips to false and persists', () => {
    const current = loadSafeguards(storage);
    const updated = toggleSafeguardKey('dailyHardStop', current, storage);
    assert.equal(updated.dailyHardStop, false);

    const reloaded = loadSafeguards(storage);
    assert.equal(reloaded.dailyHardStop, false);
  });

  it('T1.11: Toggling eodMode flips to true and persists', () => {
    const current = loadSafeguards(storage);
    const updated = toggleSafeguardKey('eodMode', current, storage);
    assert.equal(updated.eodMode, true);

    const reloaded = loadSafeguards(storage);
    assert.equal(reloaded.eodMode, true);
  });

  it('T1.12: Sequential toggling preserves all three boolean flags', () => {
    let state = loadSafeguards(storage);
    state = toggleSafeguardKey('trailingLock', state, storage); // false
    state = toggleSafeguardKey('eodMode', state, storage);      // true
    state = toggleSafeguardKey('dailyHardStop', state, storage);// false

    const stored = loadSafeguards(storage);
    assert.deepEqual(stored, {
      trailingLock: false,
      dailyHardStop: false,
      eodMode: true,
    });
  });

  it('T1.13: Simulated tab navigation retains active toggles from storage', () => {
    // Component Mount in Goals tab: User customizes safeguards
    saveSafeguards({ trailingLock: false, dailyHardStop: true, eodMode: true }, storage);

    // Component Unmount (navigating to Monte Carlo view)
    let viewState = null;

    // Component Re-mount (navigating back to Goals & Rules view)
    viewState = loadSafeguards(storage);
    assert.equal(viewState.trailingLock, false);
    assert.equal(viewState.dailyHardStop, true);
    assert.equal(viewState.eodMode, true);
  });
});

describe('Tier 1: Goal Audit Modal Contract', () => {
  let modalState;
  const openModal = (actionText) => {
    modalState = {
      isOpen: true,
      type: resolveModalTypeFromAction(actionText),
    };
  };
  const closeModal = () => {
    modalState = {
      isOpen: false,
      type: null,
    };
  };

  beforeEach(() => {
    modalState = { isOpen: false, type: null };
  });

  it('T1.14: Initial state is closed (isOpen: false)', () => {
    assert.equal(modalState.isOpen, false);
    assert.equal(modalState.type, null);
  });

  it('T1.15: Action button + Detalhes triggers open with type: target', () => {
    openModal('+ Detalhes');
    assert.equal(modalState.isOpen, true);
    assert.equal(modalState.type, 'target');
  });

  it('T1.16: Action button + Auditar triggers open with type: buffer', () => {
    openModal('+ Auditar');
    assert.equal(modalState.isOpen, true);
    assert.equal(modalState.type, 'buffer');
  });

  it('T1.17: Action button + Verificar triggers open with type: days', () => {
    openModal('+ Verificar');
    assert.equal(modalState.isOpen, true);
    assert.equal(modalState.type, 'days');
  });

  it('T1.18: Action button + Projeção triggers open with type: payout', () => {
    openModal('+ Projeção');
    assert.equal(modalState.isOpen, true);
    assert.equal(modalState.type, 'payout');
  });

  it('T1.19: Action button + Relatório triggers open with type: consistency', () => {
    openModal('+ Relatório');
    assert.equal(modalState.isOpen, true);
    assert.equal(modalState.type, 'consistency');
  });

  it('T1.20: Invoking onClose resets isOpen: false', () => {
    openModal('+ Detalhes');
    assert.equal(modalState.isOpen, true);
    closeModal();
    assert.equal(modalState.isOpen, false);
    assert.equal(modalState.type, null);
  });

  it('T1.21: Target audit extracts accurate profit target percentage ($3200 / $3000 -> 100%)', () => {
    const metrics = computeGoalAuditMetrics('target', SAMPLE_SIMULATION_DATA);
    assert.equal(metrics.target, 3000);
    assert.equal(metrics.current, 3200);
    assert.equal(metrics.percent, 100);
    assert.equal(metrics.isAchieved, true);
    assert.equal(metrics.statusLabel, 'ALCANÇADO');
  });

  it('T1.22: Buffer audit extracts accurate margin ($2500 - $850 = $1650 remaining, 66%)', () => {
    const metrics = computeGoalAuditMetrics('buffer', SAMPLE_SIMULATION_DATA);
    assert.equal(metrics.bufferAllowed, 2500);
    assert.equal(metrics.maxDD, 850);
    assert.equal(metrics.marginRemaining, 1650);
    assert.equal(metrics.marginPercent, 66);
    assert.equal(metrics.isViolated, false);
    assert.equal(metrics.statusLabel, 'SEGURO');
  });
});
