/**
 * Tier 4 Tests: End-to-End Client Lifecycle & Workflows (5 Scenarios)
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
  resetSafeguards,
} from '../src/utils/safeguardsStorage.js';
import {
  ATMOSPHERE_STORAGE_KEY,
  DEFAULT_ATMOSPHERE,
  ATMOSPHERES,
  loadAtmosphere,
  saveAtmosphere,
  resetAtmosphere,
  getActiveTheme,
} from '../src/utils/spatialThemeStorage.js';
import {
  resolveModalTypeFromAction,
  computeGoalAuditMetrics,
} from '../src/utils/goalAuditLogic.js';

describe('Tier 4: End-to-End Client Lifecycle & Workflows', () => {
  let storage;

  beforeEach(() => {
    storage = setupTestEnvironment();
  });

  it('T4.1: Trader Onboarding & Profile Customization Lifecycle', () => {
    // 1. Initial Launch: Storage is completely empty
    assert.equal(storage.getItem(PROFILE_STORAGE_KEY), null);
    const initialProfile = loadUserProfile(storage);
    assert.equal(initialProfile.displayName, 'Code XR');
    assert.equal(initialProfile.roleTitle, 'Institutional Prop Trader');

    // 2. User opens profile edit dialog and inputs custom credentials
    const updatedProfile = {
      displayName: 'Quantum Apex Trader',
      roleTitle: 'Algorithmic Fund Manager',
      avatarUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    };
    const saved = saveUserProfile(updatedProfile, storage);
    assert.equal(saved, true);

    // 3. Verify LocalStorage has persistent JSON serialization
    const storedRaw = storage.getItem(PROFILE_STORAGE_KEY);
    assert.ok(storedRaw);
    const storedObj = JSON.parse(storedRaw);
    assert.equal(storedObj.displayName, 'Quantum Apex Trader');
    assert.equal(storedObj.roleTitle, 'Algorithmic Fund Manager');

    // 4. Simulate Page Reload / New Session: State hydrates correctly
    const sessionProfile = loadUserProfile(storage);
    assert.deepEqual(sessionProfile, updatedProfile);
  });

  it('T4.2: Risk Parameter Configuration & View Navigation Lifecycle', () => {
    // 1. User opens Goals & Rules tab: default safeguards are loaded
    let activeSafeguards = loadSafeguards(storage);
    assert.equal(activeSafeguards.trailingLock, true);
    assert.equal(activeSafeguards.dailyHardStop, true);
    assert.equal(activeSafeguards.eodMode, false);

    // 2. User toggles Trailing Drawdown Lock (disables it) and enables End-Of-Day (EOD) Mode
    activeSafeguards = toggleSafeguardKey('trailingLock', activeSafeguards, storage);
    activeSafeguards = toggleSafeguardKey('eodMode', activeSafeguards, storage);

    assert.equal(activeSafeguards.trailingLock, false);
    assert.equal(activeSafeguards.dailyHardStop, true);
    assert.equal(activeSafeguards.eodMode, true);

    // 3. User navigates away to Monte Carlo View (view unmounts)
    let inMemoryViewState = null;
    assert.equal(inMemoryViewState, null);

    // 4. User navigates back to Goals & Rules View (view mounts again)
    inMemoryViewState = loadSafeguards(storage);
    assert.equal(inMemoryViewState.trailingLock, false);
    assert.equal(inMemoryViewState.dailyHardStop, true);
    assert.equal(inMemoryViewState.eodMode, true);

    // 5. Browser refresh simulation: State remains intact
    const reloadedSafeguards = loadSafeguards(storage);
    assert.deepEqual(reloadedSafeguards, {
      trailingLock: false,
      dailyHardStop: true,
      eodMode: true,
    });
  });

  it('T4.3: Comprehensive 5-Step Audit Modal Inspection', () => {
    // Controller state harness
    let modalController = { isOpen: false, type: null, data: null };
    const triggerAction = (buttonText, simData) => {
      modalController = {
        isOpen: true,
        type: resolveModalTypeFromAction(buttonText),
        data: computeGoalAuditMetrics(resolveModalTypeFromAction(buttonText), simData),
      };
    };
    const dismissModal = () => {
      modalController = { isOpen: false, type: null, data: null };
    };

    const sim = SAMPLE_SIMULATION_DATA;

    // Step 1: Open Target Audit (+ Detalhes)
    triggerAction('+ Detalhes', sim);
    assert.equal(modalController.isOpen, true);
    assert.equal(modalController.type, 'target');
    assert.equal(modalController.data.isAchieved, true);
    assert.equal(modalController.data.percent, 100);
    dismissModal();
    assert.equal(modalController.isOpen, false);

    // Step 2: Open Buffer Audit (+ Auditar)
    triggerAction('+ Auditar', sim);
    assert.equal(modalController.isOpen, true);
    assert.equal(modalController.type, 'buffer');
    assert.equal(modalController.data.isViolated, false);
    assert.equal(modalController.data.marginRemaining, 1650);
    dismissModal();

    // Step 3: Open Days Verification (+ Verificar)
    triggerAction('+ Verificar', sim);
    assert.equal(modalController.isOpen, true);
    assert.equal(modalController.type, 'days');
    assert.equal(modalController.data.isCompliant, true);
    assert.equal(modalController.data.current, 6);
    dismissModal();

    // Step 4: Open Payout Projection (+ Projeção)
    triggerAction('+ Projeção', sim);
    assert.equal(modalController.isOpen, true);
    assert.equal(modalController.type, 'payout');
    assert.equal(modalController.data.canWithdraw, true);
    assert.equal(modalController.data.eligibleAmount, 3200 * 0.7);
    dismissModal();

    // Step 5: Open Consistency Report (+ Relatório)
    triggerAction('+ Relatório', sim);
    assert.equal(modalController.isOpen, true);
    assert.equal(modalController.type, 'consistency');
    assert.equal(modalController.data.isCompliant, true);
    dismissModal();

    assert.equal(modalController.isOpen, false);
    assert.equal(modalController.type, null);
  });

  it('T4.4: Visual Atmosphere Palette Switching Cycle', () => {
    // 1. Initial atmosphere defaults to 'midnight'
    assert.equal(loadAtmosphere(storage), DEFAULT_ATMOSPHERE);
    let theme = getActiveTheme(loadAtmosphere(storage));
    assert.equal(theme.id, 'midnight');
    assert.equal(theme.color, '#F59E0B');

    // 2. User selects Deep Emerald Prop
    saveAtmosphere('emerald', storage);
    assert.equal(loadAtmosphere(storage), 'emerald');
    theme = getActiveTheme('emerald');
    assert.equal(theme.color, '#10B981');

    // 3. User selects Cosmic Royal Indigo
    saveAtmosphere('indigo', storage);
    assert.equal(loadAtmosphere(storage), 'indigo');
    theme = getActiveTheme('indigo');
    assert.equal(theme.color, '#6366F1');

    // 4. User selects Architectural Titanium
    saveAtmosphere('titanium', storage);
    assert.equal(loadAtmosphere(storage), 'titanium');
    theme = getActiveTheme('titanium');
    assert.equal(theme.color, '#94A3B8');

    // 5. Reload session: Titanium persists
    const persisted = loadAtmosphere(storage);
    assert.equal(persisted, 'titanium');
  });

  it('T4.5: Complete Client Session Journey', () => {
    // 1. Client arrives: Clean environment
    assert.equal(storage.length, 0);

    // 2. Setup Profile
    saveUserProfile({
      displayName: 'Global Macro Specialist',
      roleTitle: 'Hedge Fund Partner',
      avatarUrl: 'https://prop.io/avatar.png',
    }, storage);

    // 3. Select Theme
    saveAtmosphere('indigo', storage);

    // 4. Configure Safeguards
    let safeguards = loadSafeguards(storage);
    safeguards = toggleSafeguardKey('dailyHardStop', safeguards, storage); // false
    safeguards = toggleSafeguardKey('eodMode', safeguards, storage);       // true

    // 5. Execute Simulation and Audit
    const sim = SAMPLE_SIMULATION_DATA;
    const targetAudit = computeGoalAuditMetrics('target', sim);
    const bufferAudit = computeGoalAuditMetrics('buffer', sim);
    assert.equal(targetAudit.isAchieved, true);
    assert.equal(bufferAudit.isViolated, false);

    // 6. Verify cross-state stability: all 3 storage keys intact
    assert.equal(loadAtmosphere(storage), 'indigo');
    assert.equal(loadUserProfile(storage).displayName, 'Global Macro Specialist');
    assert.deepEqual(loadSafeguards(storage), {
      trailingLock: true,
      dailyHardStop: false,
      eodMode: true,
    });

    // 7. Session Logout / Reset Profile
    resetUserProfile(storage);
    assert.equal(loadUserProfile(storage).displayName, 'Code XR');
    // Theme and safeguards remain unaffected by profile reset
    assert.equal(loadAtmosphere(storage), 'indigo');
    assert.equal(loadSafeguards(storage).dailyHardStop, false);
  });
});
