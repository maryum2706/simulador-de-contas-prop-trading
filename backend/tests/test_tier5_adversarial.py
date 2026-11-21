"""
Tier 5: Adversarial Stress, Edge Cases, and Numerical Invariants Test Suite
Covers extreme numerical limits, IEEE 754 division-by-zero guards, vectorized
resampling edge conditions, Aronson permutation test degeneracies, API fuzzing
and payload boundary verification, and mathematical conservation invariants.
"""

import os
import sys
import json
import tempfile
import unittest
import numpy as np
import pandas as pd
from fastapi.testclient import TestClient

# Bootstrap sys.path via backend test package
import backend.tests as bt
from engine.data_loader import (
    load_trade_data,
    clean_currency,
    build_daily_trade_blocks,
    clear_trade_cache
)
from engine.rules_manager import (
    list_rules,
    get_rule,
    save_rule,
    RULES_DIR
)
from engine.statistics import (
    calculate_microstructure_stats,
    calculate_max_drawdown_and_duration,
    fast_max_drawdown,
    SafeInfFloat
)
from engine.monte_carlo import (
    run_aronson_permutation_test,
    run_monte_carlo_resampling_suite,
    run_full_monte_carlo_simulation,
    simulate_eval_cycle,
    simulate_funded_cycle,
    resample_trades
)
from engine.cashflow import (
    simulate_chronological_timeline,
    build_derisk_matrix,
    calculate_jj_simon_sizing
)
from main import app


class TestExtremeNumericalLimits(unittest.TestCase):
    """
    Sub-suite 1: Extreme Numerical Limits & IEEE 754 Division-by-Zero Guards.
    Validates engine behavior on zero-trade datasets, single-trade datasets,
    identical timestamps, 100% win/loss rates, zero variance, extreme magnitudes,
    and parameter zeros.
    """

    def setUp(self):
        clear_trade_cache()
        self.default_rules = {
            "firm_name": "Test Firm",
            "account_size": 50000.0,
            "challenge_fee": 150.0,
            "activation_fee": 150.0,
            "eval": {
                "profit_target": 3000.0,
                "drawdown_buffer": 2500.0,
                "trailing_mode": "intraday_peak",
                "daily_loss_limit": 1000.0,
                "consistency_rule": 0.5
            },
            "funded": {
                "drawdown_buffer": 2500.0,
                "trailing_mode": "intraday_peak",
                "trail_lock_at": 50100.0,
                "payout_threshold": 2600.0,
                "max_payout": 2000.0,
                "min_payout": 500.0,
                "profit_split": 0.9,
                "max_cycles": 5
            }
        }

    def tearDown(self):
        clear_trade_cache()

    def test_01_zero_trades_empty_dataframe_statistics(self):
        """Verifies calculate_microstructure_stats handles empty DataFrame without crashing or NaNs."""
        empty_df = pd.DataFrame({
            "Clean_Profit": np.array([], dtype=np.float64),
            "Clean_MFE": np.array([], dtype=np.float64),
            "Clean_MAE": np.array([], dtype=np.float64),
            "Date_Str": np.array([], dtype=object),
            "Trade_Date": pd.to_datetime([])
        })
        stats = calculate_microstructure_stats(empty_df, self.default_rules)
        self.assertEqual(stats["total_trades"], 0)
        self.assertEqual(stats["win_count"], 0)
        self.assertEqual(stats["loss_count"], 0)
        self.assertEqual(stats["win_rate"], 0.0)
        self.assertEqual(stats["profit_factor"], 0.0)
        self.assertEqual(stats["payoff_ratio"], 0.0)
        self.assertEqual(stats["gross_pnl"], 0.0)
        self.assertEqual(stats["net_profit"], 0.0)
        self.assertEqual(stats["hist_max_dd"], 0.0)
        self.assertEqual(stats["equity_curve"], [])
        self.assertEqual(stats["monthly_pnl"], [])
        self.assertFalse(np.isnan(stats["sharpe_annualized"]))
        self.assertFalse(np.isnan(stats["t_score"]))

    def test_02_zero_trades_empty_arrays_drawdowns(self):
        """Verifies fast_max_drawdown and calculate_max_drawdown_and_duration on empty inputs."""
        self.assertEqual(fast_max_drawdown(np.array([])), 0.0)
        self.assertEqual(fast_max_drawdown(None), 0.0)
        self.assertEqual(fast_max_drawdown([]), 0.0)

        dd, dur, curve = calculate_max_drawdown_and_duration(np.array([]))
        self.assertEqual(dd, 0.0)
        self.assertEqual(dur, 0)
        self.assertEqual(len(curve), 0)

    def test_03_single_trade_dataset_win(self):
        """Verifies stats engine on a single winning trade (std=0 guarded, profit_factor=999.0)."""
        df = bt.create_synthetic_trade_df([250.0], mfe=[300.0], mae=[10.0])
        stats = calculate_microstructure_stats(df, self.default_rules)
        self.assertEqual(stats["total_trades"], 1)
        self.assertEqual(stats["win_count"], 1)
        self.assertEqual(stats["loss_count"], 0)
        self.assertEqual(stats["win_rate"], 100.0)
        self.assertEqual(stats["profit_factor"], 999.0)
        self.assertEqual(stats["payoff_ratio"], 0.0)
        self.assertEqual(stats["gross_pnl"], 250.0)
        self.assertEqual(stats["net_profit"], 250.0)
        self.assertEqual(stats["hist_max_dd"], 0.0)
        self.assertEqual(len(stats["equity_curve"]), 1)
        self.assertEqual(stats["equity_curve"][0]["equity"], 250.0)
        self.assertEqual(stats["equity_curve"][0]["pnl"], 250.0)
        self.assertFalse(np.isnan(stats["sharpe_annualized"]))

    def test_04_single_trade_dataset_loss(self):
        """Verifies stats engine on a single losing trade (win_rate=0.0, payoff_ratio=0.0)."""
        df = bt.create_synthetic_trade_df([-150.0], mfe=[0.0], mae=[150.0])
        stats = calculate_microstructure_stats(df, self.default_rules)
        self.assertEqual(stats["total_trades"], 1)
        self.assertEqual(stats["win_count"], 0)
        self.assertEqual(stats["loss_count"], 1)
        self.assertEqual(stats["win_rate"], 0.0)
        self.assertEqual(stats["profit_factor"], 0.0)
        self.assertEqual(stats["payoff_ratio"], 0.0)
        self.assertEqual(stats["net_profit"], -150.0)
        self.assertEqual(stats["hist_max_dd"], 150.0)
        self.assertAlmostEqual(stats["effective_bullets"], 2500.0 / 150.0, places=1)
        self.assertFalse(np.isnan(stats["sharpe_annualized"]))

    def test_05_single_day_identical_timestamps_trades(self):
        """Verifies 20 trades occurring on the exact same date and timestamp."""
        dates = ["2026-03-15"] * 20
        profits = [50.0, -30.0, 100.0, -20.0] * 5
        df = bt.create_synthetic_trade_df(profits, dates=dates)
        blocks = build_daily_trade_blocks(df)
        self.assertEqual(len(blocks), 1)
        self.assertEqual(blocks[0].shape, (20, 3))

        stats = calculate_microstructure_stats(df, self.default_rules)
        self.assertEqual(stats["total_trades"], 20)
        self.assertEqual(stats["net_profit"], float(sum(profits)))
        self.assertFalse(np.isnan(stats["sharpe_annualized"]))
        self.assertFalse(np.isnan(stats["worst_day_loss"]))

    def test_06_all_win_trades_100_percent_win_rate(self):
        """Verifies 50 winning trades (100% win rate, zero losses, division by zero guard)."""
        profits = [float(50 + (i % 10) * 10) for i in range(50)]
        df = bt.create_synthetic_trade_df(profits)
        stats = calculate_microstructure_stats(df, self.default_rules)
        self.assertEqual(stats["win_rate"], 100.0)
        self.assertEqual(stats["loss_count"], 0)
        self.assertEqual(stats["profit_factor"], 999.0)
        self.assertEqual(stats["hist_max_dd"], 0.0)
        self.assertEqual(stats["max_loss_streak"], 0)
        self.assertEqual(stats["effective_bullets"], 999.0)
        self.assertFalse(np.isnan(stats["net_profit"]))

    def test_07_all_loss_trades_zero_percent_win_rate(self):
        """Verifies 50 losing trades (0% win rate, zero wins, division by zero guard)."""
        profits = [-float(40 + (i % 8) * 10) for i in range(50)]
        df = bt.create_synthetic_trade_df(profits)
        stats = calculate_microstructure_stats(df, self.default_rules)
        self.assertEqual(stats["win_rate"], 0.0)
        self.assertEqual(stats["win_count"], 0)
        self.assertEqual(stats["profit_factor"], 0.0)
        self.assertEqual(stats["payoff_ratio"], 0.0)
        self.assertEqual(stats["max_loss_streak"], 50)
        self.assertEqual(stats["hist_max_dd"], abs(sum(profits)))
        self.assertFalse(np.isnan(stats["effective_bullets"]))

    def test_08_identical_pnl_across_trades_zero_variance(self):
        """Verifies 30 trades with identical positive PnL (zero variance: std=0 guard)."""
        profits = [75.0] * 30
        df = bt.create_synthetic_trade_df(profits)
        stats = calculate_microstructure_stats(df, self.default_rules)
        self.assertEqual(stats["t_score"], 0.0)
        self.assertEqual(stats["sharpe_annualized"], 0.0)
        self.assertFalse(stats["t_score_robust"])
        self.assertFalse(np.isnan(stats["t_score"]))
        self.assertFalse(np.isnan(stats["sharpe_annualized"]))

    def test_09_identical_negative_pnl_across_trades_zero_variance(self):
        """Verifies 30 trades with identical negative PnL (zero variance: std=0 guard)."""
        profits = [-75.0] * 30
        df = bt.create_synthetic_trade_df(profits)
        stats = calculate_microstructure_stats(df, self.default_rules)
        self.assertEqual(stats["t_score"], 0.0)
        self.assertEqual(stats["sharpe_annualized"], 0.0)
        self.assertFalse(np.isnan(stats["t_score"]))
        self.assertFalse(np.isnan(stats["sharpe_annualized"]))

    def test_10_massive_pnl_magnitudes_billions(self):
        """Verifies stability under extreme PnL magnitudes ($1e9)."""
        profits = [1e9, -5e8, 2e9, -1e9, 1.5e9]
        df = bt.create_synthetic_trade_df(profits)
        stats = calculate_microstructure_stats(df, self.default_rules)
        self.assertEqual(stats["net_profit"], float(sum(profits)))
        self.assertEqual(stats["hist_max_dd"], 1e9)
        self.assertFalse(np.isnan(stats["net_profit"]))
        self.assertFalse(np.isinf(stats["net_profit"]))

    def test_11_tiny_pnl_magnitudes_micro_dollars(self):
        """Verifies stability under tiny PnL magnitudes ($1e-6)."""
        profits = [1e-6, -5e-7, 2e-6, -1e-6, 3e-6]
        df = bt.create_synthetic_trade_df(profits)
        stats = calculate_microstructure_stats(df, self.default_rules)
        self.assertFalse(np.isnan(stats["net_profit"]))
        self.assertFalse(np.isnan(stats["t_score"]))
        self.assertFalse(np.isnan(stats["sharpe_annualized"]))
        self.assertGreaterEqual(stats["hist_max_dd"], 0.0)

    def test_12_ieee754_zero_division_parameter_guards(self):
        """Verifies rules with zero buffer, zero dll, and zero fees avoid division-by-zero."""
        zero_rules = {
            "account_size": 0.0,
            "challenge_fee": 0.0,
            "activation_fee": 0.0,
            "eval": {
                "profit_target": 0.0,
                "drawdown_buffer": 0.0,
                "daily_loss_limit": 0.0
            }
        }
        df = bt.create_synthetic_trade_df([100.0, -50.0, 80.0, -40.0, 120.0])
        stats = calculate_microstructure_stats(df, zero_rules)
        # drawdown_buffer of 0.0 evaluates to falsy and falls back to default 2500.0
        self.assertEqual(stats["buffer_amount"], 2500.0)
        self.assertAlmostEqual(stats["worst_loss_to_buffer"], (50.0 / 2500.0) * 100.0, places=1)
        # daily_loss_limit of 0.0 evaluates to dll_val=0.0, safely guarded by (if dll_val > 0 else 0.0)
        self.assertEqual(stats["worst_day_to_dll"], 0.0)
        self.assertFalse(np.isnan(stats["worst_loss_to_buffer"]))
        self.assertFalse(np.isnan(stats["worst_day_to_dll"]))

    def test_13_clean_currency_adversarial_inputs(self):
        """Verifies clean_currency handles complex whitespace, empty strings, and European notation."""
        s = pd.Series([
            "1.250,50 €",
            "  2.500,00  ",
            "- 1.000,00 €",
            "",
            "   ",
            "invalid_text",
            None,
            np.nan
        ])
        cleaned = clean_currency(s)
        self.assertEqual(len(cleaned), 8)
        self.assertEqual(cleaned[0], 1250.50)
        self.assertEqual(cleaned[1], 2500.00)
        self.assertEqual(cleaned[2], -1000.00)
        self.assertEqual(cleaned[3], 0.0)
        self.assertEqual(cleaned[4], 0.0)
        self.assertEqual(cleaned[5], 0.0)
        self.assertEqual(cleaned[6], 0.0)
        self.assertEqual(cleaned[7], 0.0)
        self.assertFalse(np.isnan(cleaned).any())


class TestVectorizedResamplingStress(unittest.TestCase):
    """
    Sub-suite 2: Vectorized Resampling Stress & Parameter Boundaries.
    Tests block bootstrap with block size > trade count, non-positive block sizes,
    stationary bootstrap at p=1.0 and p=0 bounds, extreme iteration counts,
    and negative payout parameters.
    """

    def setUp(self):
        self.pnl_array = np.array([120.0, -80.0, 250.0, -110.0, 90.0, -40.0], dtype=np.float64)
        self.default_rules = {
            "firm_name": "Resample Test",
            "account_size": 25000.0,
            "eval": {
                "profit_target": 1500.0,
                "drawdown_buffer": 1500.0,
                "trailing_mode": "intraday_peak"
            },
            "funded": {
                "drawdown_buffer": 1500.0,
                "trailing_mode": "intraday_peak",
                "payout_threshold": 1600.0,
                "max_payout": 1500.0,
                "min_payout": 500.0,
                "profit_split": 0.9,
                "max_cycles": 3
            }
        }

    def test_14_block_bootstrap_block_size_larger_than_trade_count(self):
        """Verifies block bootstrap when block_size is significantly larger than dataset size."""
        n = len(self.pnl_array)
        resampled = resample_trades(self.pnl_array, method="block", block_size=100)
        self.assertEqual(len(resampled), n)
        self.assertTrue(all(val in self.pnl_array for val in resampled))

    def test_15_block_bootstrap_negative_and_zero_block_size(self):
        """Verifies block bootstrap gracefully clamps non-positive block_size to 1."""
        n = len(self.pnl_array)
        for b in [0, -1, -50]:
            resampled = resample_trades(self.pnl_array, method="block", block_size=b)
            self.assertEqual(len(resampled), n)
            self.assertTrue(all(val in self.pnl_array for val in resampled))

    def test_16_stationary_bootstrap_p_boundary_at_1(self):
        """Verifies Politis-Romano stationary bootstrap when block_size=1 (p=1.0, pure i.i.d.)."""
        n = len(self.pnl_array)
        resampled = resample_trades(self.pnl_array, method="stationary", block_size=1)
        self.assertEqual(len(resampled), n)
        self.assertTrue(all(val in self.pnl_array for val in resampled))

    def test_17_stationary_bootstrap_extreme_large_block_size(self):
        """Verifies stationary bootstrap with extreme block_size (p -> 0) terminates quickly."""
        n = len(self.pnl_array)
        resampled = resample_trades(self.pnl_array, method="stationary", block_size=100000)
        self.assertEqual(len(resampled), n)
        self.assertTrue(all(val in self.pnl_array for val in resampled))

    def test_18_resampling_suite_extreme_iterations(self):
        """Verifies run_monte_carlo_resampling_suite under extreme iteration bounds (1 and 1200)."""
        suite_1 = run_monte_carlo_resampling_suite(
            self.pnl_array, target=1500.0, buffer=1500.0, iterations=1, block_size=3
        )
        for m in ["reshuffle", "bootstrap", "block", "stationary"]:
            self.assertIn(m, suite_1)
            self.assertIn(suite_1[m]["pass_rate"], [0.0, 100.0])
            self.assertFalse(np.isnan(suite_1[m]["dd_95"]))

        suite_1200 = run_monte_carlo_resampling_suite(
            self.pnl_array, target=1500.0, buffer=1500.0, iterations=1200, block_size=4
        )
        for m in ["reshuffle", "bootstrap", "block", "stationary"]:
            self.assertIn(m, suite_1200)
            self.assertGreaterEqual(suite_1200[m]["pass_rate"], 0.0)
            self.assertLessEqual(suite_1200[m]["pass_rate"], 100.0)
            self.assertFalse(np.isnan(suite_1200[m]["dd_95"]))

    def test_19_resampling_suite_negative_or_zero_target_and_buffer(self):
        """Verifies resampling suite when target and buffer are zero or negative."""
        suite = run_monte_carlo_resampling_suite(
            self.pnl_array, target=-500.0, buffer=-100.0, iterations=50, block_size=2
        )
        for m in ["reshuffle", "bootstrap", "block", "stationary"]:
            self.assertIn(m, suite)
            self.assertGreaterEqual(suite[m]["pass_rate"], 0.0)
            self.assertLessEqual(suite[m]["pass_rate"], 100.0)

    def test_20_full_monte_carlo_simulation_single_iteration(self):
        """Verifies run_full_monte_carlo_simulation functions correctly with iterations=1."""
        df = bt.create_synthetic_trade_df([100.0, -50.0, 150.0, -30.0, 200.0, -60.0])
        res = run_full_monte_carlo_simulation(df, self.default_rules, iterations=1)
        self.assertEqual(res["iterations"], 1)
        self.assertIn(res["pass_rate"], [0.0, 100.0])
        self.assertIn(res["passes"], [0, 1])
        self.assertFalse(np.isnan(res["mc_dd_95"]))
        self.assertFalse(np.isnan(res["expected_value_base"]))
        self.assertTrue(isinstance(res["fan_chart"], list))

    def test_21_funded_cycle_negative_and_zero_risk_scale(self):
        """Verifies simulate_funded_cycle handles zero and negative risk scale safely."""
        daily_blocks = [np.array([[100.0, 120.0, 10.0], [-50.0, 0.0, 50.0]])]
        funded_rules = self.default_rules["funded"]

        payout, count, days = simulate_funded_cycle(daily_blocks, funded_rules, 25000.0, risk_scale=0.0)
        self.assertEqual(payout, 0.0)
        self.assertEqual(count, 0)

        payout_neg, count_neg, days_neg = simulate_funded_cycle(daily_blocks, funded_rules, 25000.0, risk_scale=-0.5)
        self.assertGreaterEqual(days_neg, 1)


class TestAronsonTestLimits(unittest.TestCase):
    """
    Sub-suite 3: Aronson Permutation Test Limits & Degenerate Distributions.
    Verifies sample size rejection (n < 5), non-positive mean rejection,
    identical positive returns, extreme permutation counts, and strict p-value bounds [0.0, 1.0].
    """

    def test_22_aronson_minimum_sample_rejection(self):
        """Verifies run_aronson_permutation_test rejects trade arrays with n < 5."""
        for n in [0, 1, 2, 3, 4]:
            arr = np.array([100.0] * n, dtype=np.float64)
            res = run_aronson_permutation_test(arr)
            self.assertEqual(res["p_value"], 1.0)
            self.assertEqual(res["status"], "REJEITADO")
            self.assertEqual(res["histogram"], [])

    def test_23_aronson_non_positive_mean_rejection(self):
        """Verifies run_aronson_permutation_test rejects series with zero or negative mean."""
        zero_mean = np.array([50.0, -50.0, 20.0, -20.0, 0.0, 0.0], dtype=np.float64)
        res_zero = run_aronson_permutation_test(zero_mean)
        self.assertEqual(res_zero["p_value"], 1.0)
        self.assertEqual(res_zero["status"], "REJEITADO")

        neg_mean = np.array([-10.0, -25.0, -5.0, -15.0, -30.0], dtype=np.float64)
        res_neg = run_aronson_permutation_test(neg_mean)
        self.assertEqual(res_neg["p_value"], 1.0)
        self.assertEqual(res_neg["status"], "REJEITADO")

    def test_24_aronson_identical_positive_pnl_degenerate_case(self):
        """Verifies Aronson test on degenerate constant positive series (detrended=0)."""
        constant_pos = np.array([100.0] * 15, dtype=np.float64)
        res = run_aronson_permutation_test(constant_pos, num_permutations=500)
        self.assertEqual(res["strategy_mean"], 100.0)
        self.assertGreater(res["p_value"], 0.0)
        self.assertLessEqual(res["p_value"], 1.0)
        self.assertEqual(res["status"], "EDGE_CONFIRMADO")
        self.assertEqual(len(res["histogram"]), 25)

    def test_25_aronson_permutation_count_limits(self):
        """Verifies Aronson test behavior with num_permutations=1 and num_permutations=3000."""
        arr = np.array([100.0, 80.0, 120.0, -30.0, 90.0, 110.0], dtype=np.float64)

        res_1 = run_aronson_permutation_test(arr, num_permutations=1)
        self.assertIn(res_1["p_value"], [0.5, 1.0])

        res_3000 = run_aronson_permutation_test(arr, num_permutations=3000)
        self.assertGreater(res_3000["p_value"], 0.0)
        self.assertLessEqual(res_3000["p_value"], 1.0)
        self.assertFalse(np.isnan(res_3000["p_value"]))

    def test_26_aronson_p_value_strict_bounds_and_no_nan_sweep(self):
        """Sweeps 30 varied PnL distributions to verify p-value is strictly bounded in [0.0, 1.0] and never NaN."""
        np.random.seed(42)
        for trial in range(30):
            size = np.random.randint(5, 50)
            mean_shift = np.random.uniform(-50.0, 150.0)
            pnl = np.random.normal(loc=mean_shift, scale=50.0, size=size)
            res = run_aronson_permutation_test(pnl, num_permutations=200)

            self.assertGreaterEqual(res["p_value"], 0.0)
            self.assertLessEqual(res["p_value"], 1.0)
            self.assertFalse(np.isnan(res["p_value"]))
            self.assertIn(res["status"], ["EDGE_CONFIRMADO", "EDGE_ACEITAVEL", "REJEITADO"])


class TestApiFuzzingAndPayloadBoundaries(unittest.TestCase):
    """
    Sub-suite 4: API Fuzzing & Payload Boundary Verification.
    Validates FastAPI endpoints against malformed requests, path traversal,
    non-existent rules/files, extreme parameter inputs, and iteration clamping.
    """

    def setUp(self):
        clear_trade_cache()
        self.client = TestClient(app)
        self.valid_trade_file = "ORB15M_5MBreak_0,25R_SL_at_LowHigh.xlsx"

    def tearDown(self):
        clear_trade_cache()

    def test_27_simulate_missing_fields_validation_error(self):
        """Verifies POST /api/simulate with empty body returns 422 Unprocessable Entity."""
        res = self.client.post("/api/simulate", json={})
        self.assertEqual(res.status_code, 422)

    def test_28_simulate_path_traversal_payloads(self):
        """Verifies directory traversal payloads in trade_filename are rejected with 400."""
        traversal_payloads = [
            "../../etc/passwd",
            "..\\..\\windows\\system32",
            "/trades/foo.csv",
            "trades/bar.csv",
            "..",
            "../trades/ORB15M_5MBreak_0,25R_SL_at_LowHigh.xlsx",
            "   "
        ]
        for p in traversal_payloads:
            res = self.client.post("/api/simulate", json={"trade_filename": p})
            self.assertEqual(res.status_code, 400, f"Expected 400 for payload: {p}")

    def test_29_simulate_rule_id_path_traversal_payloads(self):
        """Verifies directory traversal payloads in rule_id are rejected with 400."""
        traversal_rules = [
            "../../rules/apex_25k_legacy_intraday",
            "..\\secret.json",
            "/etc/rules",
            "rules/apex.json"
        ]
        for r in traversal_rules:
            res = self.client.post("/api/simulate", json={
                "trade_filename": self.valid_trade_file,
                "rule_id": r
            })
            self.assertEqual(res.status_code, 400, f"Expected 400 for rule traversal: {r}")

    def test_30_simulate_non_existent_trade_file(self):
        """Verifies non-existent trade file returns 404 (not unhandled 500)."""
        res = self.client.post("/api/simulate", json={
            "trade_filename": "non_existent_trade_data_99999.csv"
        })
        self.assertEqual(res.status_code, 404)
        self.assertIn("não encontrado", res.json()["detail"])

    def test_31_simulate_non_existent_rule_id(self):
        """Verifies non-existent rule_id returns 404 (not unhandled 500)."""
        res = self.client.post("/api/simulate", json={
            "trade_filename": self.valid_trade_file,
            "rule_id": "non_existent_rule_id_88888"
        })
        self.assertEqual(res.status_code, 404)

    def test_32_simulate_fewer_than_five_trades(self):
        """Verifies trade file with fewer than 5 trades returns 400."""
        trades_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "trades")
        temp_csv = os.path.join(trades_dir, "temp_tiny_3_trades.csv")
        try:
            with open(temp_csv, "w", encoding="utf-8") as f:
                f.write("Profit;MFE;MAE;Date\n100;120;10;2026-01-01\n-50;0;50;2026-01-02\n80;90;5;2026-01-03\n")
            res = self.client.post("/api/simulate", json={"trade_filename": "temp_tiny_3_trades.csv"})
            self.assertEqual(res.status_code, 400)
            self.assertIn("pelo menos 5 trades", res.json()["detail"])
        finally:
            if os.path.exists(temp_csv):
                os.remove(temp_csv)

    def test_33_simulate_custom_rule_empty_dict(self):
        """Verifies simulation completes with status 200 when custom_rule is an empty dict (built-in defaults)."""
        res = self.client.post("/api/simulate", json={
            "trade_filename": self.valid_trade_file,
            "custom_rule": {},
            "iterations": 300
        })
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertIn("stats", data)
        self.assertIn("monte_carlo", data)

    def test_34_simulate_custom_rule_extreme_account_sizes(self):
        """Verifies custom rule with $1e12 and $1.0 account size returns 200 without numeric crash."""
        for acc in [1e12, 1.0]:
            res = self.client.post("/api/simulate", json={
                "trade_filename": self.valid_trade_file,
                "custom_rule": {"account_size": acc},
                "iterations": 300
            })
            self.assertEqual(res.status_code, 200)

    def test_35_simulate_iteration_clamping_boundaries(self):
        """Verifies iteration clamping for values below 300 and above 5000."""
        res_low = self.client.post("/api/simulate", json={
            "trade_filename": self.valid_trade_file,
            "iterations": -100
        })
        self.assertEqual(res_low.status_code, 200)
        self.assertEqual(res_low.json()["monte_carlo"]["iterations"], 300)

        res_high = self.client.post("/api/simulate", json={
            "trade_filename": self.valid_trade_file,
            "iterations": 99999
        })
        self.assertEqual(res_high.status_code, 200)
        self.assertEqual(res_high.json()["monte_carlo"]["iterations"], 5000)

    def test_36_stability_endpoint_non_existent_folder(self):
        """Verifies POST /api/stability with non-existent folder returns 404 (not 500)."""
        res = self.client.post("/api/stability", json={
            "run_folder": "non_existent_optimization_run_12345"
        })
        self.assertEqual(res.status_code, 404)


class TestMathematicalInvariantsUnderStress(unittest.TestCase):
    """
    Sub-suite 5: Mathematical Invariants Under Stress.
    Verifies that under adversarial conditions:
    1. Terminal equity curve reconciles exactly to net profit.
    2. Equity never exceeds running peak and drawdowns remain <= 0.0.
    3. Entire API response contains zero NaNs or unquoted Infinities.
    4. Max drawdown is always >= 0.0 across random PnL distributions.
    5. Cashflow timeline preserves net cash flow = payouts - costs.
    6. Monthly / periodic PnL sums reconcile to total net profit.
    """

    def setUp(self):
        clear_trade_cache()
        self.client = TestClient(app)
        self.valid_trade_file = "ORB15M_5MBreak_0,25R_SL_at_LowHigh.xlsx"

    def tearDown(self):
        clear_trade_cache()

    def test_37_equity_curve_terminal_point_reconciles_to_net_profit(self):
        """Verifies that the final equity point in equity_curve strictly equals net_profit."""
        test_series = [
            [150.0, -80.0, 200.0, -40.0, 300.0, -100.0, 50.0],
            [100.0] * 20,
            [-50.0] * 20,
            [1000.0, -2000.0, 3000.0, -1500.0, 500.0]
        ]
        for s in test_series:
            df = bt.create_synthetic_trade_df(s)
            stats = calculate_microstructure_stats(df, {"account_size": 50000.0})
            self.assertGreater(len(stats["equity_curve"]), 0)
            terminal_equity = stats["equity_curve"][-1]["equity"]
            self.assertAlmostEqual(terminal_equity, stats["net_profit"], places=2)

    def test_38_equity_curve_running_peak_and_drawdown_invariant(self):
        """Verifies that point-to-point drawdown is always <= 0.0 and peak >= equity."""
        cum_equity = np.cumsum([100.0, 200.0, -150.0, -50.0, 300.0, -100.0])
        max_dd, max_dur, dd_curve = calculate_max_drawdown_and_duration(cum_equity)
        self.assertTrue(all(dd <= 0.0 for dd in dd_curve))
        self.assertEqual(max_dd, abs(min(dd_curve)))

    def test_39_no_nan_no_inf_recursive_inspector(self):
        """Recursively inspects the entire /api/simulate response payload for NaN or Inf."""
        res = self.client.post("/api/simulate", json={
            "trade_filename": self.valid_trade_file,
            "iterations": 300
        })
        self.assertEqual(res.status_code, 200)
        data = res.json()

        def assert_no_nan_inf(obj, path="root"):
            if isinstance(obj, float):
                self.assertFalse(np.isnan(obj), f"NaN found at {path}")
                self.assertFalse(np.isinf(obj), f"Inf found at {path}")
            elif isinstance(obj, dict):
                for k, v in obj.items():
                    assert_no_nan_inf(v, f"{path}.{k}")
            elif isinstance(obj, list):
                for idx, item in enumerate(obj):
                    assert_no_nan_inf(item, f"{path}[{idx}]")

        assert_no_nan_inf(data)

    def test_40_max_drawdown_always_non_negative(self):
        """Verifies fast_max_drawdown is strictly >= 0.0 across 40 randomized PnL series."""
        np.random.seed(99)
        for _ in range(40):
            pnl = np.random.uniform(-500.0, 500.0, size=25)
            cum = np.cumsum(pnl)
            dd = fast_max_drawdown(cum)
            self.assertGreaterEqual(dd, 0.0)
            self.assertFalse(np.isnan(dd))

    def test_41_cashflow_timeline_conservation_of_money(self):
        """Verifies conservation of money in simulate_chronological_timeline (cum_net == payouts - costs)."""
        df = bt.create_synthetic_trade_df([200.0, -50.0, 350.0, -100.0, 400.0, -80.0, 500.0])
        rules = {
            "account_size": 25000.0,
            "challenge_fee": 100.0,
            "activation_fee": 150.0,
            "eval": {"profit_target": 500.0, "drawdown_buffer": 1000.0, "trailing_mode": "static"},
            "funded": {
                "drawdown_buffer": 1000.0,
                "trailing_mode": "static",
                "payout_threshold": 1100.0,
                "max_payout": 1000.0,
                "min_payout": 200.0,
                "profit_split": 0.8,
                "max_cycles": 2
            }
        }
        cf = simulate_chronological_timeline(df, rules)
        self.assertAlmostEqual(cf["net_cash_flow"], cf["total_payouts"] - cf["total_costs"], places=2)
        if cf["total_costs"] > 0:
            self.assertAlmostEqual(cf["spend_multiplier"], round(cf["total_payouts"] / cf["total_costs"], 2), places=2)

    def test_42_monthly_pnl_conservation(self):
        """Verifies that the sum of periodic/monthly net PnLs matches total net_profit."""
        profits = [120.0, -45.0, 210.0, -60.0, 180.0, -30.0, 95.0, -15.0]
        df = bt.create_synthetic_trade_df(profits)
        stats = calculate_microstructure_stats(df, {"account_size": 50000.0})
        self.assertGreater(len(stats["monthly_pnl"]), 0)
        monthly_net_sum = sum(item["net"] for item in stats["monthly_pnl"])
        self.assertAlmostEqual(monthly_net_sum, stats["net_profit"], places=2)


if __name__ == "__main__":
    unittest.main()
