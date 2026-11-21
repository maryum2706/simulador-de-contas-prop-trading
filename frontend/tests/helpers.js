/**
 * Frontend Test Suite Shared Fixtures & Mock Harness
 * Conforming to W3C Storage API with QuotaExceededError simulation.
 */

export class MockStorage {
  constructor(quotaBytes = 10 * 1024 * 1024) {
    this.store = new Map();
    this.quotaBytes = quotaBytes;
  }

  getItem(key) {
    const k = String(key);
    return this.store.has(k) ? this.store.get(k) : null;
  }

  setItem(key, value) {
    const k = String(key);
    const v = String(value);
    let totalSize = k.length + v.length;
    for (const [existingK, existingV] of this.store.entries()) {
      if (existingK !== k) {
        totalSize += existingK.length + existingV.length;
      }
    }
    if (totalSize > this.quotaBytes) {
      const err = new Error('QuotaExceededError: Failed to execute setItem on Storage: Setting the value of ' + k + ' exceeded the quota.');
      err.name = 'QuotaExceededError';
      throw err;
    }
    this.store.set(k, v);
  }

  removeItem(key) {
    this.store.delete(String(key));
  }

  clear() {
    this.store.clear();
  }

  get length() {
    return this.store.size;
  }

  key(index) {
    const keys = Array.from(this.store.keys());
    return keys[index] !== undefined ? keys[index] : null;
  }
}

export function setupTestEnvironment(quotaBytes) {
  const storage = new MockStorage(quotaBytes);
  globalThis.localStorage = storage;
  globalThis.window = globalThis;
  globalThis.document = {
    documentElement: {
      classList: {
        classes: new Set(),
        add(cls) { this.classes.add(cls); },
        remove(cls) { this.classes.delete(cls); },
        contains(cls) { return this.classes.has(cls); },
      },
    },
    body: {
      style: {},
    },
  };
  return storage;
}

export const SAMPLE_SIMULATION_DATA = Object.freeze({
  metadata: {
    firm_name: 'Apex Trader',
    account_size: 50000,
    rules_applied: 'apex_25k_legacy_intraday',
  },
  stats: {
    net_profit: 3200,
    max_drawdown_amount: 850,
    buffer_amount: 2500,
    effective_bullets: 5.2,
    trading_days: 6,
    largest_profit_day: 550,
    equity_curve: [
      { trade: 1, date: '2026-01-02', equity: 50400, drawdown: 0, pnl: 400 },
      { trade: 2, date: '2026-01-03', equity: 51200, drawdown: 0, pnl: 800 },
      { trade: 3, date: '2026-01-04', equity: 50900, drawdown: 300, pnl: -300 },
      { trade: 4, date: '2026-01-05', equity: 52100, drawdown: 0, pnl: 1200 },
      { trade: 5, date: '2026-01-06', equity: 53200, drawdown: 0, pnl: 1100 },
    ],
  },
  rules_snapshot: {
    profit_target: 3000,
    max_drawdown: 2500,
    min_trading_days: 5,
  },
  verdicts: {
    eval_crusher: { status: 'APROVADO' },
  },
});
