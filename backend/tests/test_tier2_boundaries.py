"""
Tier 2: Boundary Value Analysis & Edge Cases Tests
Covers empty files, 0-byte files, European comma currency formats, missing profit column,
4-trade rejection, zero challenge fee, all-win trades, all-loss trades, zero variance,
extreme drawdowns, and iteration clamping.
Requirement: >= 35 boundary tests.
"""

import os
import sys
import tempfile
import unittest
import numpy as np
import pandas as pd
from fastapi.testclient import TestClient

import backend.tests as bt
from engine.data_loader import (
    load_trade_data,
    clean_currency,
    clear_trade_cache
)
from engine.rules_manager import (
    get_rule,
    RULES_DIR
)
from engine.statistics import (
    calculate_microstructure_stats,
    fast_max_drawdown,
    calculate_max_drawdown_and_duration
)
from engine.monte_carlo import (
    run_aronson_permutation_test,
    run_full_monte_carlo_simulation,
    simulate_eval_cycle,
    resample_trades
)
from engine.cashflow import (
    simulate_chronological_timeline,
    calculate_jj_simon_sizing
)
from main import app, TRADES_DIR


class TestTradeLoaderBoundaries(unittest.TestCase):
    """Boundary conditions for file ingestion and currency cleaning."""

    def setUp(self):
        clear_trade_cache()

    def tearDown(self):
        clear_trade_cache()

    def test_01_empty_0byte_file_rejected(self):
        """0-byte empty file raises ValueError or EmptyDataError."""
        with tempfile.NamedTemporaryFile(suffix=".csv", delete=False) as f:
            temp_path = f.name
        try:
            with self.assertRaises((ValueError, pd.errors.EmptyDataError, Exception)):
                load_trade_data(temp_path)
        finally:
            if os.path.exists(temp_path):
                os.remove(temp_path)

    def test_02_nonexistent_file_raises_filenotfound(self):
        """Non-existent path raises FileNotFoundError."""
        with self.assertRaises(FileNotFoundError):
            load_trade_data("nonexistent_trade_path_12345.csv")

    def test_03_missing_profit_column_raises_valueerror(self):
        """CSV without any recognized PnL/profit column raises ValueError."""
        csv_content = (
            "Order,Time,Volume,Symbol\n"
            "1,2026-01-01 10:00:00,1,NQ\n"
            "2,2026-01-01 11:00:00,2,ES\n"
        )
        with tempfile.NamedTemporaryFile(suffix=".csv", mode="w", delete=False) as f:
            f.write(csv_content)
            temp_path = f.name
        try:
            with self.assertRaises(ValueError) as ctx:
                load_trade_data(temp_path)
            self.assertIn("Coluna de lucro/PnL não encontrada", str(ctx.exception))
        finally:
            if os.path.exists(temp_path):
                os.remove(temp_path)

    def test_04_sub_5_trades_rejected_by_api(self):
        """Dataset with exactly 4 trades is rejected by /api/simulate with HTTP 400."""
        client = TestClient(app)
        # Create a temp 4-trade CSV in TRADES_DIR
        temp_name = "test_sub_5_trades_boundary.csv"
        temp_path = os.path.join(TRADES_DIR, temp_name)
        csv_content = (
            "Date,Profit\n"
            "2026-01-01,100\n"
            "2026-01-02,-50\n"
            "2026-01-03,80\n"
            "2026-01-04,120\n"
        )
        with open(temp_path, "w", encoding="utf-8") as f:
            f.write(csv_content)

        try:
            clear_trade_cache()
            res = client.post("/api/simulate", json={"trade_filename": temp_name, "rule_id": "apex_25k_legacy_intraday"})
            self.assertEqual(res.status_code, 400)
            self.assertIn("pelo menos 5 trades", res.json()["detail"])
        finally:
            if os.path.exists(temp_path):
                os.remove(temp_path)
            clear_trade_cache()

    def test_05_exactly_5_trades_accepted_by_api(self):
        """Dataset with exactly 5 trades passes the sub-5 rejection threshold with HTTP 200."""
        client = TestClient(app)
        temp_name = "test_exactly_5_trades_boundary.csv"
        temp_path = os.path.join(TRADES_DIR, temp_name)
        csv_content = (
            "Date,Profit\n"
            "2026-01-01,100\n"
            "2026-01-02,-50\n"
            "2026-01-03,80\n"
            "2026-01-04,-20\n"
            "2026-01-05,150\n"
        )
        with open(temp_path, "w", encoding="utf-8") as f:
            f.write(csv_content)

        try:
            clear_trade_cache()
            res = client.post("/api/simulate", json={"trade_filename": temp_name, "rule_id": "apex_25k_legacy_intraday", "iterations": 300})
            self.assertEqual(res.status_code, 200)
            data = res.json()
            self.assertEqual(data["metadata"]["total_trades"], 5)
        finally:
            if os.path.exists(temp_path):
                os.remove(temp_path)
            clear_trade_cache()

    def test_06_european_comma_decimal_extreme_formatting(self):
        """Cleans extreme European formats with millions and small decimals."""
        s = pd.Series(["1.250.500,75 €", "0,05", "-0,75", "12.345.678,90"])
        cleaned = clean_currency(s)
        self.assertAlmostEqual(cleaned[0], 1250500.75, places=2)
        self.assertAlmostEqual(cleaned[1], 0.05, places=2)
        self.assertAlmostEqual(cleaned[2], -0.75, places=2)
        self.assertAlmostEqual(cleaned[3], 12345678.90, places=2)

    def test_07_negative_currency_variations(self):
        """Cleans negative currencies with prefixes, symbols, and fractional values."""
        s = pd.Series(["-$1,500.00", "-150 €", "-£ 300.50", "-0.01", "-$0.50"])
        cleaned = clean_currency(s)
        self.assertAlmostEqual(cleaned[0], -1500.00, places=2)
        self.assertAlmostEqual(cleaned[1], -150.00, places=2)
        self.assertAlmostEqual(cleaned[2], -300.50, places=2)
        self.assertAlmostEqual(cleaned[3], -0.01, places=2)
        self.assertAlmostEqual(cleaned[4], -0.50, places=2)

    def test_08_corrupted_dates_fallback(self):
        """Dataset with corrupted unparseable date strings falls back safely."""
        csv_content = (
            "Date,Profit\n"
            "invalid_date_foo,100\n"
            "corrupt_bar,-50\n"
            "2026-99-99,80\n"
            "not_a_date,120\n"
            "random_str,200\n"
        )
        with tempfile.NamedTemporaryFile(suffix=".csv", mode="w", delete=False) as f:
            f.write(csv_content)
            temp_path = f.name
        try:
            df = load_trade_data(temp_path)
            self.assertEqual(len(df), 5)
            self.assertIn("Date_Str", df.columns)
            self.assertIn("Trade_Date", df.columns)
        finally:
            if os.path.exists(temp_path):
                os.remove(temp_path)

    def test_09_nan_and_null_in_profit_imputed_to_zero(self):
        """NaN, None, empty string, and placeholder dashes in profit column become 0.0."""
        s = pd.Series([100.0, np.nan, None, "", "---", "-$50.00"])
        cleaned = clean_currency(s)
        self.assertEqual(cleaned[1], 0.0)
        self.assertEqual(cleaned[2], 0.0)
        self.assertEqual(cleaned[3], 0.0)
        self.assertEqual(cleaned[4], 0.0)
        self.assertAlmostEqual(cleaned[5], -50.0, places=2)

    def test_10_csv_with_trailing_empty_lines(self):
        """CSV with multiple blank trailing lines parses valid rows cleanly."""
        csv_content = (
            "Date,Profit,MFE,MAE\n"
            "2026-01-01,100,120,10\n"
            "2026-01-02,200,220,15\n"
            "2026-01-03,-80,20,100\n"
            "2026-01-04,150,170,25\n"
            "2026-01-05,90,110,10\n\n\n\n"
        )
        with tempfile.NamedTemporaryFile(suffix=".csv", mode="w", delete=False) as f:
            f.write(csv_content)
            temp_path = f.name
        try:
            df = load_trade_data(temp_path)
            self.assertGreaterEqual(len(df), 5)
        finally:
            if os.path.exists(temp_path):
                os.remove(temp_path)


class TestRulesBoundaries(unittest.TestCase):
    """Boundary conditions for prop rules configuration."""

    def test_01_nonexistent_rule_returns_404_in_manager(self):
        """get_rule on non-existent rule raises FileNotFoundError."""
        with self.assertRaises(FileNotFoundError):
            get_rule("non_existent_rule_xyz_999")

    def test_02_nonexistent_rule_returns_404_in_api(self):
        """GET /api/rules/{rule_id} on non-existent rule returns 404."""
        client = TestClient(app)
        res = client.get("/api/rules/non_existent_rule_xyz_999")
        self.assertEqual(res.status_code, 404)

    def test_03_nonexistent_rule_in_simulate_returns_404(self):
        """POST /api/simulate with non-existent rule_id returns 404."""
        client = TestClient(app)
        files_res = client.get("/api/files/trades")
        trade_name = files_res.json()[0]["filename"]

        res = client.post("/api/simulate", json={"trade_filename": trade_name, "rule_id": "ghost_rule_not_found_123"})
        self.assertEqual(res.status_code, 404)
        self.assertIn("não encontrada", res.json()["detail"])

    def test_04_rule_with_null_profit_target_fallback(self):
        """Apex 25k rule with profit_target null falls back to 3000.0 without crash."""
        rule = get_rule("apex_25k_legacy_intraday")
        self.assertIsNone(rule["eval"]["profit_target"])

        df = bt.create_synthetic_trade_df([100.0, -50.0, 150.0, -40.0, 200.0, 80.0])
        # Simulation should handle null target cleanly
        mc_results = run_full_monte_carlo_simulation(df, rule, iterations=300)
        self.assertIn("pass_rate", mc_results)

    def test_05_rule_with_zero_challenge_fee(self):
        """Challenge fee of $0.00 calculates metrics without ZeroDivisionError."""
        sizing = calculate_jj_simon_sizing(expected_value_base=200.0, cost=0.0)
        self.assertEqual(len(sizing), 4)
        for s in sizing:
            self.assertEqual(s["budget_needed"], 0.0)
            self.assertTrue(s["is_viable"])

    def test_06_rule_with_zero_activation_fee(self):
        """Rule with zero activation fee calculates timeline properly."""
        df = bt.create_synthetic_trade_df([100.0, -30.0, 150.0, -20.0, 200.0] * 3)
        rule = {
            "firm_name": "Zero Activation Fee Firm",
            "account_size": 25000.0,
            "challenge_fee": 100.0,
            "activation_fee": 0.0,
            "eval": {"profit_target": 1500.0, "drawdown_buffer": 1000.0, "trailing_mode": "static"},
            "funded": {"drawdown_buffer": 1000.0, "trailing_mode": "static", "payout_threshold": 500.0, "min_payout": 250.0, "max_payout": 500.0, "profit_split": 0.80, "max_cycles": 3}
        }
        cf = simulate_chronological_timeline(df, rule)
        self.assertGreaterEqual(cf["total_costs"], 100.0)

    def test_07_rule_with_missing_optional_fields(self):
        """Minimal rule lacking optional fields (custom_rules, consistency_rule, dll) functions smoothly."""
        df = bt.create_synthetic_trade_df([100.0, -40.0, 120.0, -30.0, 150.0, -50.0])
        minimal_rule = {
            "firm_name": "Bare Minimum Firm",
            "account_size": 50000.0,
            "eval": {"drawdown_buffer": 2000.0, "profit_target": 3000.0, "trailing_mode": "static"},
            "funded": {"drawdown_buffer": 2000.0, "trailing_mode": "static", "max_cycles": 3}
        }
        stats = calculate_microstructure_stats(df, minimal_rule)
        self.assertAlmostEqual(stats["buffer_amount"], 2000.0, places=2)

    def test_08_extreme_account_sizes(self):
        """Handles $1,000 micro account and $10,000,000 institutional account without overflow."""
        df = bt.create_synthetic_trade_df([100.0, -50.0, 150.0, -30.0, 200.0])
        for size in [1000.0, 10000000.0]:
            rule = {
                "firm_name": f"Size {size} Firm",
                "account_size": size,
                "eval": {"drawdown_buffer": size * 0.05, "profit_target": size * 0.10, "trailing_mode": "static"},
                "funded": {"drawdown_buffer": size * 0.05, "trailing_mode": "static", "max_cycles": 3}
            }
            stats = calculate_microstructure_stats(df, rule)
            self.assertEqual(stats["buffer_amount"], size * 0.05)


class TestStatisticsBoundaries(unittest.TestCase):
    """Boundary conditions for statistics and microstructure calculations."""

    def test_01_all_winning_trades(self):
        """100% win rate, 0 losses -> avg_loss=0, profit_factor=999.0, bullets=inf, max_loss_streak=0."""
        df = bt.create_synthetic_trade_df([100.0, 150.0, 200.0, 80.0, 120.0])
        rules = {"eval": {"drawdown_buffer": 1500.0}, "account_size": 25000.0}
        stats = calculate_microstructure_stats(df, rules)
        self.assertEqual(stats["win_rate"], 100.0)
        self.assertEqual(stats["win_count"], 5)
        self.assertEqual(stats["loss_count"], 0)
        self.assertEqual(stats["avg_loss"], 0.0)
        self.assertEqual(stats["profit_factor"], 999.0)
        self.assertEqual(stats["effective_bullets"], float("inf"))
        self.assertEqual(stats["max_loss_streak"], 0)
        self.assertTrue(stats["bullets_approved"])

    def test_02_all_losing_trades(self):
        """0% win rate, 0 wins -> avg_win=0, profit_factor=0.0, payoff_ratio=0.0."""
        df = bt.create_synthetic_trade_df([-100.0, -150.0, -80.0, -120.0, -50.0])
        rules = {"eval": {"drawdown_buffer": 1500.0}, "account_size": 25000.0}
        stats = calculate_microstructure_stats(df, rules)
        self.assertEqual(stats["win_rate"], 0.0)
        self.assertEqual(stats["win_count"], 0)
        self.assertEqual(stats["loss_count"], 5)
        self.assertEqual(stats["avg_win"], 0.0)
        self.assertEqual(stats["profit_factor"], 0.0)
        self.assertEqual(stats["payoff_ratio"], 0.0)

    def test_03_zero_variance_trades(self):
        """All trades exactly identical (+50.0) does not cause ZeroDivisionError in t-score or Sharpe."""
        df = bt.create_synthetic_trade_df([50.0, 50.0, 50.0, 50.0, 50.0, 50.0])
        rules = {"eval": {"drawdown_buffer": 1500.0}, "account_size": 25000.0}
        stats = calculate_microstructure_stats(df, rules)
        self.assertFalse(np.isnan(stats["sharpe_ratio"]))
        self.assertFalse(np.isnan(stats["t_score"]))

    def test_04_extreme_drawdown_exceeding_buffer(self):
        """Drawdown of -$10,000 on $1,500 buffer triggers worst_loss_to_buffer > 100% and unapproved bullets."""
        df = bt.create_synthetic_trade_df([100.0, -2500.0, 50.0, -1800.0, 80.0])
        rules = {"eval": {"drawdown_buffer": 1500.0}, "account_size": 25000.0}
        stats = calculate_microstructure_stats(df, rules)
        self.assertGreater(stats["worst_loss_to_buffer"], 100.0)
        self.assertLess(stats["effective_bullets"], 4.0)
        self.assertFalse(stats["bullets_approved"])

    def test_05_single_trade_dataset(self):
        """1-trade dataset processes without crash or unhandled exceptions."""
        df = bt.create_synthetic_trade_df([100.0])
        rules = {"eval": {"drawdown_buffer": 1500.0}, "account_size": 25000.0}
        stats = calculate_microstructure_stats(df, rules)
        self.assertEqual(stats["total_trades"], 1)
        self.assertEqual(stats["gross_pnl"], 100.0)

    def test_06_zero_profit_trades(self):
        """Trades with exactly 0.0 PnL handled safely."""
        df = bt.create_synthetic_trade_df([0.0, 0.0, 0.0, 0.0, 0.0])
        rules = {"eval": {"drawdown_buffer": 1500.0}, "account_size": 25000.0}
        stats = calculate_microstructure_stats(df, rules)
        self.assertEqual(stats["gross_pnl"], 0.0)
        self.assertEqual(stats["win_count"], 0)
        self.assertEqual(stats["loss_count"], 0)

    def test_07_very_large_trade_amounts(self):
        """Trades with $50,000,000 PnL processed without float overflow."""
        df = bt.create_synthetic_trade_df([50000000.0, -20000000.0, 30000000.0, -10000000.0, 40000000.0])
        rules = {"eval": {"drawdown_buffer": 25000000.0}, "account_size": 100000000.0}
        stats = calculate_microstructure_stats(df, rules)
        self.assertAlmostEqual(stats["gross_pnl"], 90000000.0, places=1)

    def test_08_fast_max_drawdown_edge_cases(self):
        """fast_max_drawdown handles empty, single positive, single negative, and monotonic curves."""
        self.assertEqual(fast_max_drawdown(np.array([])), 0.0)
        self.assertEqual(fast_max_drawdown(np.array([100.0])), 0.0)
        self.assertEqual(fast_max_drawdown(np.array([-50.0])), 50.0)
        # Monotonically increasing curve has 0 drawdown
        self.assertEqual(fast_max_drawdown(np.array([10.0, 20.0, 30.0, 40.0])), 0.0)

    def test_09_alternating_equal_wins_and_losses(self):
        """Alternating +100 and -100 trades yield win_rate=50%, PF=1.0, payoff_ratio=1.0."""
        df = bt.create_synthetic_trade_df([100.0, -100.0, 100.0, -100.0, 100.0, -100.0])
        rules = {"eval": {"drawdown_buffer": 1500.0}, "account_size": 25000.0}
        stats = calculate_microstructure_stats(df, rules)
        self.assertEqual(stats["win_rate"], 50.0)
        self.assertAlmostEqual(stats["profit_factor"], 1.0, places=2)
        self.assertAlmostEqual(stats["payoff_ratio"], 1.0, places=2)


class TestMonteCarloBoundaries(unittest.TestCase):
    """Boundary conditions for Monte Carlo simulation and Aronson permutation."""

    def test_01_aronson_negative_expectancy(self):
        """Aronson test on series with negative mean returns p_value=1.0 and REJEITADO."""
        negative_pnls = np.array([-50.0, -100.0, -20.0, -80.0, -40.0, -60.0])
        res = run_aronson_permutation_test(negative_pnls, num_permutations=300)
        self.assertEqual(res["p_value"], 1.0)
        self.assertEqual(res["status"], "REJEITADO")

    def test_02_aronson_zero_mean(self):
        """Aronson test on series with zero mean returns p_value=1.0 and REJEITADO."""
        zero_pnls = np.array([50.0, -50.0, 100.0, -100.0, 20.0, -20.0])
        res = run_aronson_permutation_test(zero_pnls, num_permutations=300)
        self.assertEqual(res["p_value"], 1.0)
        self.assertEqual(res["status"], "REJEITADO")

    def test_03_aronson_fewer_than_5_trades(self):
        """Aronson test on 4 trades returns p_value=1.0 and empty histogram."""
        short_pnls = np.array([100.0, 200.0, 150.0, 300.0])
        res = run_aronson_permutation_test(short_pnls, num_permutations=300)
        self.assertEqual(res["p_value"], 1.0)
        self.assertEqual(res["histogram"], [])

    def test_04_unachievable_profit_target(self):
        """Target of $10,000,000 on $1,000 buffer results in pass_rate=0.0%."""
        df = bt.create_synthetic_trade_df([20.0, -15.0, 30.0, -25.0, 10.0] * 3)
        rules = {
            "eval": {"profit_target": 10000000.0, "drawdown_buffer": 1000.0, "trailing_mode": "static"},
            "funded": {"drawdown_buffer": 1000.0, "trailing_mode": "static", "max_cycles": 2}
        }
        res = run_full_monte_carlo_simulation(df, rules, iterations=300)
        self.assertEqual(res["pass_rate"], 0.0)

    def test_05_zero_drawdown_buffer(self):
        """Zero or near-zero buffer breaches on first trade with adverse excursion."""
        loss_block = np.array([[-10.0, 0.0, 10.0]], dtype=np.float64)
        eval_rules = {"profit_target": 1000.0, "drawdown_buffer": 0.0, "trailing_mode": "static"}
        passed, _, _, _ = simulate_eval_cycle([loss_block], eval_rules=eval_rules)
        self.assertFalse(passed)

    def test_06_iterations_clamping_lower_bound(self):
        """API clamps iterations < 300 to 300."""
        client = TestClient(app)
        files_res = client.get("/api/files/trades")
        trade_name = files_res.json()[0]["filename"]

        res = client.post("/api/simulate", json={"trade_filename": trade_name, "rule_id": "apex_25k_legacy_intraday", "iterations": 50})
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["monte_carlo"]["iterations"], 300)

    def test_07_iterations_clamping_upper_bound(self):
        """API clamps iterations > 5000 to 5000."""
        client = TestClient(app)
        files_res = client.get("/api/files/trades")
        trade_name = files_res.json()[0]["filename"]

        # Note: we test with 5001 to avoid prolonged runtime; engine clamps min(iterations, 5000)
        res = client.post("/api/simulate", json={"trade_filename": trade_name, "rule_id": "apex_25k_legacy_intraday", "iterations": 5001})
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["monte_carlo"]["iterations"], 5000)

    def test_08_empty_numpy_array_resampling(self):
        """resample_trades on empty array returns empty array."""
        empty = np.array([], dtype=float)
        res = resample_trades(empty, method="block")
        self.assertEqual(len(res), 0)

    def test_09_single_trade_array_resampling(self):
        """resample_trades on 1-element array returns array with that element."""
        single = np.array([42.0], dtype=float)
        res = resample_trades(single, method="stationary", block_size=3)
        self.assertEqual(len(res), 1)
        self.assertEqual(res[0], 42.0)

    def test_10_guaranteed_pass_scenario(self):
        """Target $100 on $5,000 buffer with all positive trades yields pass_rate=100%."""
        df = bt.create_synthetic_trade_df([100.0, 150.0, 200.0, 80.0, 120.0] * 3)
        rules = {
            "eval": {"profit_target": 100.0, "drawdown_buffer": 5000.0, "trailing_mode": "static"},
            "funded": {"drawdown_buffer": 5000.0, "trailing_mode": "static", "max_cycles": 2}
        }
        res = run_full_monte_carlo_simulation(df, rules, iterations=300)
        self.assertEqual(res["pass_rate"], 100.0)


if __name__ == "__main__":
    unittest.main()
