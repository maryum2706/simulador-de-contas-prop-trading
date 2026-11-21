/**
 * Tier 2 Tests: Boundary Value Analysis & Error Handling (18 tests)
 * Runner: Node.js Native Test Runner (node:test)
 */

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  setupTestEnvironment,
} from './helpers.js';
import {
  PROFILE_STORAGE_KEY,
  DEFAULT_USER_PROFILE,
  loadUserProfile,
  saveUserProfile,
  sanitizeDisplayName,
} from '../src/utils/userProfileStorage.js';
import {
  SAFEGUARDS_STORAGE_KEY,
  DEFAULT_SAFEGUARDS,
  loadSafeguards,
} from '../src/utils/safeguardsStorage.js';
import {
  ATMOSPHERE_STORAGE_KEY,
  DEFAULT_ATMOSPHERE,
  loadAtmosphere,
} from '../src/utils/spatialThemeStorage.js';
import {
  computeGoalAuditMetrics,
} from '../src/utils/goalAuditLogic.js';

describe('Tier 2: Corrupt JSON & Non-Object Storage Recovery', () => {
  let storage;

  beforeEach(() => {
    storage = setupTestEnvironment();
  });

  it('T2.1: Corrupt profile JSON string recovers to defaults without throwing', () => {
    storage.setItem(PROFILE_STORAGE_KEY, '{ invalid json string %%%');
    const profile = loadUserProfile(storage);
    assert.deepEqual(profile, DEFAULT_USER_PROFILE);
    assert.equal(profile.displayName, 'Code XR');
  });

  it('T2.2: Non-object profile JSON recovers safely', () => {
    storage.setItem(PROFILE_STORAGE_KEY, '12345');
    const profileNum = loadUserProfile(storage);
    assert.deepEqual(profileNum, DEFAULT_USER_PROFILE);

    storage.setItem(PROFILE_STORAGE_KEY, 'null');
    const profileNull = loadUserProfile(storage);
    assert.deepEqual(profileNull, DEFAULT_USER_PROFILE);

    storage.setItem(PROFILE_STORAGE_KEY, '["array", "of", "strings"]');
    const profileArr = loadUserProfile(storage);
    assert.deepEqual(profileArr, DEFAULT_USER_PROFILE);
  });

  it('T2.3: Corrupt safeguards JSON string recovers to default booleans', () => {
    storage.setItem(SAFEGUARDS_STORAGE_KEY, '{{{ not json');
    const safeguards = loadSafeguards(storage);
    assert.deepEqual(safeguards, DEFAULT_SAFEGUARDS);
    assert.equal(safeguards.trailingLock, true);
    assert.equal(safeguards.dailyHardStop, true);
    assert.equal(safeguards.eodMode, false);
  });

  it('T2.4: Non-boolean safeguard values coerce cleanly to boolean', () => {
    storage.setItem(SAFEGUARDS_STORAGE_KEY, JSON.stringify({
      trailingLock: 'yes',
      dailyHardStop: 0,
      eodMode: 'enabled',
    }));
    const safeguards = loadSafeguards(storage);
    assert.strictEqual(safeguards.trailingLock, true);
    assert.strictEqual(safeguards.dailyHardStop, false);
    assert.strictEqual(safeguards.eodMode, true);
  });

  it('T2.5: Partial safeguards payload merges defaults for missing keys', () => {
    storage.setItem(SAFEGUARDS_STORAGE_KEY, JSON.stringify({
      trailingLock: false,
    }));
    const safeguards = loadSafeguards(storage);
    assert.strictEqual(safeguards.trailingLock, false);
    assert.strictEqual(safeguards.dailyHardStop, DEFAULT_SAFEGUARDS.dailyHardStop); // true
    assert.strictEqual(safeguards.eodMode, DEFAULT_SAFEGUARDS.eodMode);             // false
  });

  it('T2.6: Unknown atmosphere key in prop_sim_atmosphere safely defaults to midnight', () => {
    storage.setItem(ATMOSPHERE_STORAGE_KEY, 'unknown_neon_theme');
    const atmosphere = loadAtmosphere(storage);
    assert.equal(atmosphere, 'midnight');
    assert.equal(DEFAULT_ATMOSPHERE, 'midnight');
  });
});

describe('Tier 2: User Profile Input Boundaries', () => {
  let storage;

  beforeEach(() => {
    storage = setupTestEnvironment();
  });

  it('T2.7: Empty string displayName sanitizes back to Code XR', () => {
    assert.equal(sanitizeDisplayName(''), 'Code XR');
    saveUserProfile({ displayName: '' }, storage);
    const loaded = loadUserProfile(storage);
    assert.equal(loaded.displayName, 'Code XR');
  });

  it('T2.8: Whitespace-only displayName sanitizes back to default', () => {
    assert.equal(sanitizeDisplayName('     \t\n  '), 'Code XR');
    saveUserProfile({ displayName: '     ' }, storage);
    const loaded = loadUserProfile(storage);
    assert.equal(loaded.displayName, 'Code XR');
  });

  it('T2.9: 10,000 character displayName truncates to maximum 100 characters', () => {
    const hugeName = 'A'.repeat(10000);
    const sanitized = sanitizeDisplayName(hugeName);
    assert.equal(sanitized.length, 100);
    assert.equal(sanitized, 'A'.repeat(100));

    saveUserProfile({ displayName: hugeName }, storage);
    const loaded = loadUserProfile(storage);
    assert.equal(loaded.displayName.length, 100);
  });

  it('T2.10: XSS payload string is preserved as inert text without executing', () => {
    const xss = '<script>alert("XSS")</script>';
    saveUserProfile({ displayName: xss }, storage);
    const loaded = loadUserProfile(storage);
    assert.equal(loaded.displayName, xss);
  });

  it('T2.11: Malformed avatar URL strings handle gracefully', () => {
    saveUserProfile({ avatarUrl: null }, storage);
    let loaded = loadUserProfile(storage);
    assert.equal(loaded.avatarUrl, '');

    saveUserProfile({ avatarUrl: 12345 }, storage);
    loaded = loadUserProfile(storage);
    assert.equal(loaded.avatarUrl, '');
  });

  it('T2.12: Storage QuotaExceededError simulation fails gracefully and returns false', () => {
    // Setup storage with small 1KB quota
    const smallStorage = setupTestEnvironment(1024);
    // Try to save 50KB payload
    const oversizedAvatar = 'data:image/png;base64,' + 'Z'.repeat(50000);
    const result = saveUserProfile({ avatarUrl: oversizedAvatar }, smallStorage);
    assert.equal(result, false);

    // Verify existing storage was not corrupted
    const current = loadUserProfile(smallStorage);
    assert.deepEqual(current, DEFAULT_USER_PROFILE);
  });
});

describe('Tier 2: Audit Modal Boundaries & Missing Data', () => {
  it('T2.13: simulationData is null: does not throw TypeError, returns zeroed/placeholder metrics', () => {
    assert.doesNotThrow(() => {
      const metrics = computeGoalAuditMetrics('target', null);
      assert.equal(metrics.type, 'target');
      assert.equal(metrics.current, 0);
      assert.equal(metrics.percent, 0);
      assert.equal(metrics.isAchieved, false);
      assert.equal(metrics.statusLabel, 'EM PROGRESSO');
    });

    assert.doesNotThrow(() => {
      const bufferMetrics = computeGoalAuditMetrics('buffer', null);
      assert.equal(bufferMetrics.type, 'buffer');
      assert.equal(bufferMetrics.maxDD, 0);
      assert.equal(bufferMetrics.isViolated, false);
    });
  });

  it('T2.14: simulationData is empty {}: provides safe fallback numbers', () => {
    const metrics = computeGoalAuditMetrics('days', {});
    assert.equal(metrics.type, 'days');
    assert.equal(metrics.required, 5);
    assert.equal(typeof metrics.current, 'number');
    assert.equal(typeof metrics.isCompliant, 'boolean');
  });

  it('T2.15: Invalid modal type defaults to safe placeholder view', () => {
    const metrics = computeGoalAuditMetrics('invalid_unknown_key', {});
    assert.equal(metrics.type, 'unknown');
    assert.equal(metrics.title, 'Auditoria Geral');
    assert.equal(metrics.statusLabel, 'DADOS INDISPONÍVEIS');
  });

  it('T2.16: Negative profit target or zero target handles division-by-zero safely (clamps to 0%)', () => {
    const mockZeroTarget = {
      rules_snapshot: { profit_target: 0 },
      stats: { net_profit: 1000 },
    };
    const metricsZero = computeGoalAuditMetrics('target', mockZeroTarget);
    assert.equal(metricsZero.percent, 0);
    assert.equal(metricsZero.isAchieved, false);

    const mockNegTarget = {
      rules_snapshot: { profit_target: -500 },
      stats: { net_profit: 1000 },
    };
    const metricsNeg = computeGoalAuditMetrics('target', mockNegTarget);
    assert.equal(metricsNeg.percent, 0);
    assert.equal(metricsNeg.isAchieved, false);
  });

  it('T2.17: Extreme drawdown exceeding allowed buffer marks isViolated: true and clamps margin to 0%', () => {
    const mockBlown = {
      rules_snapshot: { max_drawdown: 2500 },
      stats: { max_drawdown_amount: 3500 },
    };
    const metrics = computeGoalAuditMetrics('buffer', mockBlown);
    assert.equal(metrics.isViolated, true);
    assert.equal(metrics.marginRemaining, 0);
    assert.equal(metrics.marginPercent, 0);
    assert.equal(metrics.statusLabel, 'VIOLADO');
  });

  it('T2.18: NaN and infinite numbers in simulation stats coerce safely to 0', () => {
    const mockNaNStats = {
      rules_snapshot: { profit_target: NaN, max_drawdown: Infinity },
      stats: { net_profit: NaN, max_drawdown_amount: -Infinity },
    };
    const targetMetrics = computeGoalAuditMetrics('target', mockNaNStats);
    assert.equal(Number.isFinite(targetMetrics.current), true);
    assert.equal(Number.isFinite(targetMetrics.target), true);
    assert.equal(targetMetrics.current, 0);

    const bufferMetrics = computeGoalAuditMetrics('buffer', mockNaNStats);
    assert.equal(Number.isFinite(bufferMetrics.maxDD), true);
    assert.equal(bufferMetrics.maxDD, 0);
  });
});
