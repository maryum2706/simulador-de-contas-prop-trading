/**
 * Tier 3 Tests: Combinations & State Co-existence (27 tests)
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
  resetUserProfile,
} from '../src/utils/userProfileStorage.js';
import {
  SAFEGUARDS_STORAGE_KEY,
  DEFAULT_SAFEGUARDS,
  loadSafeguards,
  saveSafeguards,
  resetSafeguards,
} from '../src/utils/safeguardsStorage.js';
import {
  ATMOSPHERE_STORAGE_KEY,
  DEFAULT_ATMOSPHERE,
  loadAtmosphere,
  saveAtmosphere,
} from '../src/utils/spatialThemeStorage.js';
import {
  computeGoalAuditMetrics,
} from '../src/utils/goalAuditLogic.js';

describe('Tier 3: Pairwise Atmosphere x Profile x Safeguards Orthogonality', () => {
  let storage;

  beforeEach(() => {
    storage = setupTestEnvironment();
  });

  const PROFILE_STATES = {
    default: DEFAULT_USER_PROFILE,
    customName: { displayName: 'Quant Master', roleTitle: 'Senior Risk', avatarUrl: '' },
    customAvatar: { displayName: 'Prop Lead', roleTitle: 'Lead', avatarUrl: 'data:image/png;base64,custom' },
  };

  const SAFEGUARD_PRESETS = {
    preset1: { trailingLock: true, dailyHardStop: true, eodMode: false },
    preset2: { trailingLock: false, dailyHardStop: true, eodMode: false },
    preset3: { trailingLock: false, dailyHardStop: false, eodMode: true },
  };

  function testOrthogonality(theme, profileKey, safeguardKey) {
    saveAtmosphere(theme, storage);
    saveUserProfile(PROFILE_STATES[profileKey], storage);
    saveSafeguards(SAFEGUARD_PRESETS[safeguardKey], storage);

    assert.equal(loadAtmosphere(storage), theme);
    const profile = loadUserProfile(storage);
    assert.equal(profile.displayName, PROFILE_STATES[profileKey].displayName);
    assert.equal(profile.avatarUrl, PROFILE_STATES[profileKey].avatarUrl);
    const safeguards = loadSafeguards(storage);
    assert.deepEqual(safeguards, SAFEGUARD_PRESETS[safeguardKey]);

    // Mutate atmosphere and verify profile & safeguards are unaffected
    saveAtmosphere('titanium', storage);
    assert.equal(loadAtmosphere(storage), 'titanium');
    assert.equal(loadUserProfile(storage).displayName, PROFILE_STATES[profileKey].displayName);
    assert.deepEqual(loadSafeguards(storage), SAFEGUARD_PRESETS[safeguardKey]);
  }

  it('T3.1: Pairwise combination: midnight x default x preset1', () => {
    testOrthogonality('midnight', 'default', 'preset1');
  });

  it('T3.2: Pairwise combination: emerald x customName x preset2', () => {
    testOrthogonality('emerald', 'customName', 'preset2');
  });

  it('T3.3: Pairwise combination: indigo x customAvatar x preset3', () => {
    testOrthogonality('indigo', 'customAvatar', 'preset3');
  });

  it('T3.4: Pairwise combination: titanium x default x preset2', () => {
    testOrthogonality('titanium', 'default', 'preset2');
  });

  it('T3.5: Pairwise combination: midnight x customName x preset3', () => {
    testOrthogonality('midnight', 'customName', 'preset3');
  });

  it('T3.6: Pairwise combination: emerald x customAvatar x preset1', () => {
    testOrthogonality('emerald', 'customAvatar', 'preset1');
  });

  it('T3.7: Pairwise combination: indigo x default x preset3', () => {
    testOrthogonality('indigo', 'default', 'preset3');
  });

  it('T3.8: Pairwise combination: titanium x customName x preset1', () => {
    testOrthogonality('titanium', 'customName', 'preset1');
  });

  it('T3.9: Pairwise combination: midnight x customAvatar x preset2', () => {
    testOrthogonality('midnight', 'customAvatar', 'preset2');
  });

  it('T3.10: Concurrent updates to profile and safeguards in alternating sequence maintain clean state in both keys', () => {
    saveUserProfile({ displayName: 'Trader Step 1' }, storage);
    saveSafeguards({ trailingLock: false, dailyHardStop: true, eodMode: false }, storage);
    saveUserProfile({ displayName: 'Trader Step 2' }, storage);
    saveSafeguards({ trailingLock: false, dailyHardStop: false, eodMode: true }, storage);

    assert.equal(loadUserProfile(storage).displayName, 'Trader Step 2');
    assert.deepEqual(loadSafeguards(storage), {
      trailingLock: false,
      dailyHardStop: false,
      eodMode: true,
    });
  });

  it('T3.11: Clearing prop_sim_user_profile leaves prop_sim_safeguards and prop_sim_atmosphere untouched', () => {
    saveAtmosphere('indigo', storage);
    saveSafeguards({ trailingLock: false, dailyHardStop: true, eodMode: true }, storage);
    saveUserProfile({ displayName: 'To Be Cleared' }, storage);

    resetUserProfile(storage);

    assert.equal(storage.getItem(PROFILE_STORAGE_KEY), null);
    assert.equal(loadAtmosphere(storage), 'indigo');
    assert.deepEqual(loadSafeguards(storage), {
      trailingLock: false,
      dailyHardStop: true,
      eodMode: true,
    });
  });

  it('T3.12: Clearing prop_sim_safeguards leaves prop_sim_user_profile and prop_sim_atmosphere untouched', () => {
    saveAtmosphere('emerald', storage);
    saveUserProfile({ displayName: 'Persistent User' }, storage);
    saveSafeguards({ trailingLock: false, dailyHardStop: false, eodMode: false }, storage);

    resetSafeguards(storage);

    assert.equal(storage.getItem(SAFEGUARDS_STORAGE_KEY), null);
    assert.equal(loadAtmosphere(storage), 'emerald');
    assert.equal(loadUserProfile(storage).displayName, 'Persistent User');
  });
});

describe('Tier 3: Modal Type x Simulation State Matrix', () => {
  const STATE_A = Object.freeze({
    // State A: Passing / Eval Crusher
    metadata: { firm_name: 'Apex Trader', account_size: 50000 },
    rules_snapshot: { profit_target: 3000, max_drawdown: 2500, min_trading_days: 5 },
    stats: {
      net_profit: 4500,
      max_drawdown_amount: 800,
      buffer_amount: 2500,
      trading_days: 7,
      largest_profit_day: 600,
      effective_bullets: 6.8,
    },
  });

  const STATE_B = Object.freeze({
    // State B: Borderline / High Drawdown / Excessive Day Concentration
    metadata: { firm_name: 'Apex Trader', account_size: 50000 },
    rules_snapshot: { profit_target: 3000, max_drawdown: 2500, min_trading_days: 5 },
    stats: {
      net_profit: 2900,
      max_drawdown_amount: 2400,
      buffer_amount: 2500,
      trading_days: 4,
      largest_profit_day: 1200, // 1200 / 2900 = 41% (> 30%)
      effective_bullets: 0.2,
    },
  });

  const STATE_C = Object.freeze({
    // State C: Violated / Blown Account
    metadata: { firm_name: 'Apex Trader', account_size: 50000 },
    rules_snapshot: { profit_target: 3000, max_drawdown: 2500, min_trading_days: 5 },
    stats: {
      net_profit: -1500,
      max_drawdown_amount: 3100,
      buffer_amount: 2500,
      trading_days: 3,
      largest_profit_day: 0,
      effective_bullets: 0,
    },
  });

  // State A: 5 modal types (T3.13 - T3.17)
  it('T3.13: State A + target -> isAchieved: true, percent: 100, statusLabel: ALCANÇADO', () => {
    const metrics = computeGoalAuditMetrics('target', STATE_A);
    assert.equal(metrics.isAchieved, true);
    assert.equal(metrics.percent, 100);
    assert.equal(metrics.statusLabel, 'ALCANÇADO');
  });

  it('T3.14: State A + buffer -> isViolated: false, marginRemaining: 1700, statusLabel: SEGURO', () => {
    const metrics = computeGoalAuditMetrics('buffer', STATE_A);
    assert.equal(metrics.isViolated, false);
    assert.equal(metrics.marginRemaining, 1700);
    assert.equal(metrics.statusLabel, 'SEGURO');
  });

  it('T3.15: State A + days -> isCompliant: true, current: 7, statusLabel: CONFORME', () => {
    const metrics = computeGoalAuditMetrics('days', STATE_A);
    assert.equal(metrics.isCompliant, true);
    assert.equal(metrics.current, 7);
    assert.equal(metrics.statusLabel, 'CONFORME');
  });

  it('T3.16: State A + payout -> canWithdraw: true, statusLabel: ELEGÍVEL', () => {
    const metrics = computeGoalAuditMetrics('payout', STATE_A);
    assert.equal(metrics.canWithdraw, true);
    assert.equal(metrics.statusLabel, 'ELEGÍVEL');
  });

  it('T3.17: State A + consistency -> isCompliant: true, statusLabel: CONFORME', () => {
    const metrics = computeGoalAuditMetrics('consistency', STATE_A);
    assert.equal(metrics.isCompliant, true);
    assert.equal(metrics.statusLabel, 'CONFORME');
  });

  // State B: 5 modal types (T3.18 - T3.22)
  it('T3.18: State B + target -> isAchieved: false, percent: 97, statusLabel: EM PROGRESSO', () => {
    const metrics = computeGoalAuditMetrics('target', STATE_B);
    assert.equal(metrics.isAchieved, false);
    assert.equal(metrics.percent, 97);
    assert.equal(metrics.statusLabel, 'EM PROGRESSO');
  });

  it('T3.19: State B + buffer -> isViolated: false, marginRemaining: 100, statusLabel: SEGURO', () => {
    const metrics = computeGoalAuditMetrics('buffer', STATE_B);
    assert.equal(metrics.isViolated, false);
    assert.equal(metrics.marginRemaining, 100);
    assert.equal(metrics.statusLabel, 'SEGURO');
  });

  it('T3.20: State B + days -> isCompliant: false, current: 4, statusLabel: DIAS INSUFICIENTES', () => {
    const metrics = computeGoalAuditMetrics('days', STATE_B);
    assert.equal(metrics.isCompliant, false);
    assert.equal(metrics.current, 4);
    assert.equal(metrics.statusLabel, 'DIAS INSUFICIENTES');
  });

  it('T3.21: State B + payout -> canWithdraw: true, statusLabel: ELEGÍVEL', () => {
    const metrics = computeGoalAuditMetrics('payout', STATE_B);
    assert.equal(metrics.canWithdraw, true);
    assert.equal(metrics.statusLabel, 'ELEGÍVEL');
  });

  it('T3.22: State B + consistency -> isCompliant: false, statusLabel: CONCENTRAÇÃO EXCESSIVA', () => {
    const metrics = computeGoalAuditMetrics('consistency', STATE_B);
    assert.equal(metrics.isCompliant, false);
    assert.equal(metrics.statusLabel, 'CONCENTRAÇÃO EXCESSIVA');
  });

  // State C: 5 modal types (T3.23 - T3.27)
  it('T3.23: State C + target -> isAchieved: false, percent: 0, statusLabel: EM PROGRESSO', () => {
    const metrics = computeGoalAuditMetrics('target', STATE_C);
    assert.equal(metrics.isAchieved, false);
    assert.equal(metrics.percent, 0);
    assert.equal(metrics.statusLabel, 'EM PROGRESSO');
  });

  it('T3.24: State C + buffer -> isViolated: true, marginRemaining: 0, statusLabel: VIOLADO', () => {
    const metrics = computeGoalAuditMetrics('buffer', STATE_C);
    assert.equal(metrics.isViolated, true);
    assert.equal(metrics.marginRemaining, 0);
    assert.equal(metrics.statusLabel, 'VIOLADO');
  });

  it('T3.25: State C + days -> isCompliant: false, current: 3, statusLabel: DIAS INSUFICIENTES', () => {
    const metrics = computeGoalAuditMetrics('days', STATE_C);
    assert.equal(metrics.isCompliant, false);
    assert.equal(metrics.current, 3);
    assert.equal(metrics.statusLabel, 'DIAS INSUFICIENTES');
  });

  it('T3.26: State C + payout -> canWithdraw: false, statusLabel: ABAIXO DO TETO', () => {
    const metrics = computeGoalAuditMetrics('payout', STATE_C);
    assert.equal(metrics.canWithdraw, false);
    assert.equal(metrics.statusLabel, 'ABAIXO DO TETO');
  });

  it('T3.27: State C + consistency -> isCompliant: true, statusLabel: CONFORME', () => {
    const metrics = computeGoalAuditMetrics('consistency', STATE_C);
    assert.equal(metrics.isCompliant, true);
    assert.equal(metrics.statusLabel, 'CONFORME');
  });
});
