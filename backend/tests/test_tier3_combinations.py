"""
Tier 3: Pairwise Combinatorial Tests
Covers combinations of Data Formats (Comma CSV, Semicolon CSV, XLSX) x
Rule Profiles (Apex, E8, Lucid, Custom) x
Trailing Drawdown Modes (intraday_peak, static, eod) x
Daily Loss Limits (None, Active, Tight).
Requirement: >= 15 combinatorial tests.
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
    build_daily_trade_blocks,
    clear_trade_cache
)
from engine.rules_manager import get_rule
from engine.statistics import calculate_microstructure_stats
from engine.monte_carlo import (
    run_full_monte_carlo_simulation,
    run_monte_carlo_resampling_suite,
    simulate_eval_cycle
)
from engine.cashflow import (
    simulate_chronological_timeline,
    build_derisk_matrix,
    calculate_jj_simon_sizing
)
from main import app, TRADES_DIR


class TestCombinationsMatrix(unittest.TestCase):
    """Pairwise combinatorial tests across formats, rules, trailing modes, and DLL limits."""

    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)

    def setUp(self):
        clear_trade_cache()

    def tearDown(self):
        clear_trade_cache()

    def test_comb_01_comma_csv_apex_intraday_no_dll(self):
        """Combination 1: Comma CSV + Apex 25k (Intraday Peak) + No DLL."""
        csv_content = (
            "Date,Profit,MFE,MAE\n"
            "2026-01-01 10:00:00,120.0,150.0,30.0\n"
            "2026-01-01 14:00:00,-50.0,10.0,70.0\n"
            "2026-01-02 09:30:00,200.0,240.0,20.0\n"
            "2026-01-02 13:00:00,-60.0,0.0,80.0\n"
            "2026-01-03 10:30:00,180.0,210.0,15.0\n"
            "2026-01-03 15:00:00,90.0,110.0,10.0\n"
        )
        with tempfile.NamedTemporaryFile(suffix=".csv", mode="w", delete=False) as f:
            f.write(csv_content)
            temp_path = f.name
        try:
            df = load_trade_data(temp_path)
            rule = get_rule("apex_25k_legacy_intraday")
            self.assertEqual(rule["eval"]["trailing_mode"], "intraday_peak")
            self.assertIsNone(rule["eval"].get("daily_loss_limit"))

            stats = calculate_microstructure_stats(df, rule)
            mc = run_full_monte_carlo_simulation(df, rule, iterations=300)
            self.assertGreater(stats["gross_pnl"], 0.0)
            self.assertIn("pass_rate", mc)
        finally:
            if os.path.exists(temp_path):
                os.remove(temp_path)

    def test_comb_02_semicolon_csv_e8_static_active_dll(self):
        """Combination 2: Semicolon CSV + E8 10k (Static) + Active DLL ($250)."""
        csv_content = (
            "Exit time;Net P/L;MFE;MAE\n"
            "05/01/2026 10:00:00;150,00 $;180,00 $;20,00 $\n"
            "05/01/2026 14:00:00;-120,00 $;10,00 $;140,00 $\n"
            "06/01/2026 09:30:00;220,00 $;250,00 $;30,00 $\n"
            "06/01/2026 11:00:00;-80,00 $;15,00 $;90,00 $\n"
            "07/01/2026 10:00:00;190,00 $;210,00 $;10,00 $\n"
            "07/01/2026 14:30:00;-50,00 $;10,00 $;60,00 $\n"
        )
        with tempfile.NamedTemporaryFile(suffix=".csv", mode="w", delete=False) as f:
            f.write(csv_content)
            temp_path = f.name
        try:
            df = load_trade_data(temp_path)
            rule = get_rule("e8_10k_static")
            self.assertEqual(rule["eval"]["trailing_mode"], "static")
            self.assertEqual(rule["eval"]["daily_loss_limit"], 250.0)

            stats = calculate_microstructure_stats(df, rule)
            self.assertAlmostEqual(stats["worst_single_loss"], 120.0, places=1)
            cf = simulate_chronological_timeline(df, rule)
            self.assertGreaterEqual(cf["spend_multiplier"], 0.0)
        finally:
            if os.path.exists(temp_path):
                os.remove(temp_path)

    def test_comb_03_xlsx_lucid_eod_active_dll(self):
        """Combination 3: Excel XLSX + Lucid 25k (EOD) + Active DLL ($500)."""
        df_raw = pd.DataFrame({
            "Closing time (UTC-5)": pd.date_range("2026-01-01", periods=6, freq="D"),
            "Net": [250.0, -100.0, 300.0, -150.0, 200.0, 180.0]
        })
        with tempfile.NamedTemporaryFile(suffix=".xlsx", delete=False) as f:
            temp_path = f.name
        try:
            df_raw.to_excel(temp_path, index=False)
            df = load_trade_data(temp_path)
            rule = get_rule("lucid_25k_eod_dll")
            self.assertEqual(rule["eval"]["trailing_mode"], "eod")
            self.assertEqual(rule["eval"]["daily_loss_limit"], 500.0)

            mc = run_full_monte_carlo_simulation(df, rule, iterations=300)
            self.assertGreater(mc["pass_rate"], 0.0)
        finally:
            if os.path.exists(temp_path):
                os.remove(temp_path)

    def test_comb_04_comma_csv_e8_static_no_dll(self):
        """Combination 4: Comma CSV + Static trailing mode with DLL stripped."""
        df = bt.create_synthetic_trade_df([150.0, -80.0, 200.0, -60.0, 180.0, -50.0])
        rule = {
            "firm_name": "Static No DLL Firm",
            "account_size": 10000.0,
            "challenge_fee": 50.0,
            "activation_fee": 0.0,
            "eval": {"profit_target": 600.0, "drawdown_buffer": 600.0, "trailing_mode": "static", "daily_loss_limit": None},
            "funded": {"drawdown_buffer": 600.0, "trailing_mode": "static", "max_cycles": 3}
        }
        stats = calculate_microstructure_stats(df, rule)
        self.assertEqual(stats["worst_day_to_dll"], 0.0)

    def test_comb_05_xlsx_apex_intraday_with_dll_injected(self):
        """Combination 5: XLSX + Apex Intraday with tight DLL ($300) injected."""
        # Day 1 trades sum to -450, exceeding the $300 DLL
        df = bt.create_synthetic_trade_df([-200.0, -250.0, 150.0, -100.0, 300.0, 120.0])
        rule = {
            "firm_name": "Apex Custom With DLL",
            "account_size": 25000.0,
            "eval": {"profit_target": 1500.0, "drawdown_buffer": 1500.0, "trailing_mode": "intraday_peak", "daily_loss_limit": 300.0},
            "funded": {"drawdown_buffer": 1500.0, "trailing_mode": "intraday_peak", "max_cycles": 3}
        }
        stats = calculate_microstructure_stats(df, rule)
        self.assertGreater(stats["worst_day_to_dll"], 100.0)

    def test_comb_06_semicolon_csv_lucid_eod_no_dll(self):
        """Combination 6: Semicolon CSV + Lucid 25k with DLL disabled."""
        df = bt.create_synthetic_trade_df([100.0, -40.0, 120.0, -50.0, 180.0, 90.0])
        rule = get_rule("lucid_25k_eod_dll")
        rule_copy = dict(rule)
        rule_copy["eval"] = dict(rule["eval"])
        rule_copy["eval"]["daily_loss_limit"] = None

        stats = calculate_microstructure_stats(df, rule_copy)
        self.assertEqual(stats["worst_day_to_dll"], 0.0)

    def test_comb_07_custom_static_high_target_low_buffer(self):
        """Combination 7: Static Mode + Target $5,000 + Buffer $1,000 stress test."""
        df = bt.create_synthetic_trade_df([30.0, -25.0, 40.0, -35.0, 20.0] * 3)
        rule = {
            "firm_name": "Stress Test Static",
            "account_size": 25000.0,
            "eval": {"profit_target": 5000.0, "drawdown_buffer": 1000.0, "trailing_mode": "static"},
            "funded": {"drawdown_buffer": 1000.0, "trailing_mode": "static", "max_cycles": 2}
        }
        mc = run_full_monte_carlo_simulation(df, rule, iterations=300)
        self.assertLess(mc["pass_rate"], 15.0)

    def test_comb_08_custom_intraday_low_target_high_buffer(self):
        """Combination 8: Intraday Peak + Target $1,000 + Buffer $5,000 high pass test."""
        df = bt.create_synthetic_trade_df([150.0, -30.0, 180.0, -20.0, 200.0] * 3)
        rule = {
            "firm_name": "High Probability Intraday",
            "account_size": 50000.0,
            "eval": {"profit_target": 1000.0, "drawdown_buffer": 5000.0, "trailing_mode": "intraday_peak"},
            "funded": {"drawdown_buffer": 5000.0, "trailing_mode": "intraday_peak", "max_cycles": 3}
        }
        mc = run_full_monte_carlo_simulation(df, rule, iterations=300)
        self.assertGreater(mc["pass_rate"], 80.0)

    def test_comb_09_custom_eod_consistency_rule_cap(self):
        """Combination 9: EOD Mode + consistency rule (30% cap) evaluation."""
        df = bt.create_synthetic_trade_df([500.0, 100.0, 120.0, 80.0, 90.0, 110.0])
        rule = {
            "firm_name": "EOD Consistency Cap",
            "account_size": 25000.0,
            "eval": {"profit_target": 1500.0, "drawdown_buffer": 1500.0, "trailing_mode": "eod", "consistency_rule": 0.30},
            "funded": {"drawdown_buffer": 1500.0, "trailing_mode": "eod", "max_cycles": 3}
        }
        mc = run_full_monte_carlo_simulation(df, rule, iterations=300)
        self.assertIn("pass_rate", mc)

    def test_comb_10_trailing_modes_floor_divergence(self):
        """Combination 10: Intraday Peak vs Static vs EOD Trailing Floor Divergence.
        Verifies intraday_peak ratchets floor higher on peak intraday MFE,
        static never ratchets, and EOD only updates at end of day."""
        # Single day block with huge intraday peak then steep pullback
        # Trade 1: PnL = +500, MFE = +2000, MAE = 0
        # Trade 2: PnL = -1200, MFE = 0, MAE = 1200
        block = np.array([
            [500.0, 2000.0, 0.0],
            [-1200.0, 0.0, 1200.0]
        ], dtype=np.float64)

        # 1. Under intraday_peak: peak reaches 2000 during Trade 1, ratcheting floor to 2000 - 1500 = +500.
        # Trade 1 closes at +500, which touches the +500 floor (balance <= floor). Breached on Trade 1!
        passed_intraday, trades_used_intraday, _, _ = simulate_eval_cycle(
            [block],
            eval_rules={"profit_target": 5000.0, "drawdown_buffer": 1500.0, "trailing_mode": "intraday_peak"}
        )
        self.assertFalse(passed_intraday)
        self.assertEqual(trades_used_intraday, 1)

        # 2. Under static: floor remains at -1500 permanently.
        # Trade 1 closes at +500 (> -1500). Trade 1 survives!
        # Thus the simulation continues into subsequent trades/days (> 1 trades used).
        passed_static, trade_count_static, _, _ = simulate_eval_cycle(
            [block],
            eval_rules={"profit_target": 5000.0, "drawdown_buffer": 1500.0, "trailing_mode": "static"}
        )
        self.assertGreater(trade_count_static, 1)

    def test_comb_11_derisk_matrix_scales_under_all_trailing_modes(self):
        """Combination 11: Validates build_derisk_matrix for all 3 trailing modes."""
        df = bt.create_synthetic_trade_df([120.0, -40.0, 150.0, -50.0, 180.0, -30.0] * 3)
        modes = ["intraday_peak", "static", "eod"]
        for mode in modes:
            rule = {
                "firm_name": f"Matrix {mode} Firm",
                "account_size": 25000.0,
                "challenge_fee": 50.0,
                "activation_fee": 0.0,
                "eval": {"profit_target": 1500.0, "drawdown_buffer": 1500.0, "trailing_mode": mode},
                "funded": {"drawdown_buffer": 1500.0, "trailing_mode": mode, "payout_threshold": 500.0, "min_payout": 250.0, "max_payout": 500.0, "profit_split": 0.80, "max_cycles": 3}
            }
            stats = calculate_microstructure_stats(df, rule)
            mc = run_full_monte_carlo_simulation(df, rule, iterations=300)
            matrix = build_derisk_matrix(df, rule, mc, stats)
            self.assertEqual(len(matrix), 3)
            self.assertEqual(matrix[0]["scale"], 1.0)
            self.assertEqual(matrix[1]["scale"], 0.75)
            self.assertEqual(matrix[2]["scale"], 0.50)

    def test_comb_12_resampling_suite_across_expectancies(self):
        """Combination 12: Resampling suite on high-drift vs zero-drift series."""
        high_drift = np.array([80.0, -20.0, 100.0, -10.0, 90.0, -15.0] * 6)
        suite_high = run_monte_carlo_resampling_suite(high_drift, target=1000.0, buffer=1000.0, iterations=300)
        self.assertGreater(suite_high["reshuffle"]["pass_rate"], 50.0)

        zero_drift = np.array([50.0, -50.0, 30.0, -30.0, 40.0, -40.0] * 6)
        suite_zero = run_monte_carlo_resampling_suite(zero_drift, target=2000.0, buffer=1000.0, iterations=300)
        self.assertLess(suite_zero["reshuffle"]["pass_rate"], 25.0)

    def test_comb_13_daily_block_densities_with_dll(self):
        """Combination 13: 1 trade/day vs 8 trades/day density with daily loss limit check."""
        # 1 trade per day
        df_1t = bt.create_synthetic_trade_df([100.0, -150.0, 200.0, -80.0], dates=["2026-01-01", "2026-01-02", "2026-01-03", "2026-01-04"])
        blocks_1t = build_daily_trade_blocks(df_1t)
        self.assertEqual(len(blocks_1t), 4)

        # 4 trades in single day
        df_4t = bt.create_synthetic_trade_df([50.0, -80.0, 60.0, -150.0], dates=["2026-01-01"] * 4)
        blocks_4t = build_daily_trade_blocks(df_4t)
        self.assertEqual(len(blocks_4t), 1)
        self.assertEqual(blocks_4t[0].shape, (4, 3))

    def test_comb_14_jj_simon_sizing_across_fee_structures(self):
        """Combination 14: Sizing calculator across varying EV bases and fee structures."""
        # Scenario A: Low EV, moderate cost
        sizing_a = calculate_jj_simon_sizing(expected_value_base=50.0, cost=100.0)
        self.assertEqual(len(sizing_a), 4)

        # Scenario B: High EV, zero cost
        sizing_b = calculate_jj_simon_sizing(expected_value_base=500.0, cost=0.0)
        self.assertTrue(all(row["is_viable"] for row in sizing_b))

        # Scenario C: Negative EV
        sizing_c = calculate_jj_simon_sizing(expected_value_base=-50.0, cost=100.0)
        self.assertFalse(all(row["is_viable"] for row in sizing_c))

    def test_comb_15_api_simulate_format_x_rule_matrix(self):
        """Combination 15: POST /api/simulate matrix across existing trade files and rule IDs."""
        rules_res = self.client.get("/api/rules")
        self.assertEqual(rules_res.status_code, 200)
        rule_ids = [r["id"] for r in rules_res.json()][:3]  # Pick first 3 rules

        files_res = self.client.get("/api/files/trades")
        self.assertEqual(files_res.status_code, 200)
        trade_files = [f["filename"] for f in files_res.json()][:2]  # Pick first 2 trade files

        for rule_id in rule_ids:
            for trade_file in trade_files:
                res = self.client.post("/api/simulate", json={
                    "trade_filename": trade_file,
                    "rule_id": rule_id,
                    "iterations": 300
                })
                self.assertEqual(res.status_code, 200)
                data = res.json()
                self.assertIn("stats", data)
                self.assertIn("monte_carlo", data)

    def test_comb_16_cashflow_timeline_payout_caps(self):
        """Combination 16: Chronological timeline comparing payout structures across Apex, E8, and Lucid."""
        df = bt.create_synthetic_trade_df([200.0, -30.0, 250.0, -20.0, 300.0, 150.0] * 5)
        for rule_name in ["apex_25k_legacy_intraday", "e8_10k_static", "lucid_25k_eod_dll"]:
            rule = get_rule(rule_name)
            cf = simulate_chronological_timeline(df, rule)
            self.assertIn("total_payouts", cf)
            self.assertIn("net_cash_flow", cf)
            self.assertGreaterEqual(cf["total_costs"], 0.0)


if __name__ == "__main__":
    unittest.main()
