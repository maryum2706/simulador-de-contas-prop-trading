"""
Tier 1: Feature Unit Tests
Covers Data Loader, Rules Manager, Microstructure Statistics, Monte Carlo & Aronson Permutation, and FastAPI Endpoints.
Requirement: >= 36 tests across all 5 features.
"""

import os
import sys
import json
import tempfile
import unittest
import numpy as np
import pandas as pd
from fastapi.testclient import TestClient

# Bootstrap sys.path via test package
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
    fast_max_drawdown
)
from engine.monte_carlo import (
    run_aronson_permutation_test,
    run_monte_carlo_resampling_suite,
    run_full_monte_carlo_simulation,
    simulate_eval_cycle,
    resample_trades
)
from engine.cashflow import (
    simulate_chronological_timeline,
    build_derisk_matrix,
    calculate_jj_simon_sizing
)
from main import app


class TestDataLoaderFeatures(unittest.TestCase):
    """Feature 1: Data Ingestion & Currency Normalization Unit Tests."""

    def setUp(self):
        clear_trade_cache()

    def tearDown(self):
        clear_trade_cache()

    def test_01_load_csv_comma_delimited(self):
        """Loads comma-delimited CSV with standard headers."""
        csv_content = (
            "Date,Profit,MFE,MAE\n"
            "2026-01-01 10:00:00,150.50,180.00,20.00\n"
            "2026-01-01 14:00:00,-60.00,10.00,80.00\n"
            "2026-01-02 09:30:00,220.00,250.00,15.00\n"
            "2026-01-02 11:15:00,-40.00,0.00,50.00\n"
            "2026-01-03 15:45:00,110.00,130.00,10.00\n"
        )
        with tempfile.NamedTemporaryFile(suffix=".csv", mode="w", delete=False, encoding="utf-8") as f:
            f.write(csv_content)
            temp_path = f.name

        try:
            df = load_trade_data(temp_path)
            self.assertEqual(len(df), 5)
            self.assertIn("Clean_Profit", df.columns)
            self.assertIn("Clean_MFE", df.columns)
            self.assertIn("Clean_MAE", df.columns)
            self.assertIn("Trade_Date", df.columns)
            self.assertIn("Date_Str", df.columns)
            self.assertAlmostEqual(df["Clean_Profit"].sum(), 380.50, places=2)
            self.assertTrue((df["Clean_MAE"] >= 0.0).all())
        finally:
            if os.path.exists(temp_path):
                os.remove(temp_path)

    def test_02_load_csv_semicolon_delimited_european(self):
        """Loads semicolon-delimited CSV with European comma currency formatting."""
        csv_content = (
            "Trade number;Instrument;Exit time;Net P/L;MFE;MAE\n"
            "1;NQ;05/01/2026 10:00:00;349,20 $;410,00 $;50,00 $\n"
            "2;NQ;05/01/2026 14:30:00;-209,80 $;30,00 $;250,00 $\n"
            "3;NQ;06/01/2026 09:45:00;1.250,50 $;1.300,00 $;20,00 $\n"
            "4;NQ;06/01/2026 13:00:00;-150,00 $;10,00 $;180,00 $\n"
            "5;NQ;07/01/2026 11:00:00;500,00 $;550,00 $;40,00 $\n"
        )
        with tempfile.NamedTemporaryFile(suffix=".csv", mode="w", delete=False, encoding="utf-8") as f:
            f.write(csv_content)
            temp_path = f.name

        try:
            df = load_trade_data(temp_path)
            self.assertEqual(len(df), 5)
            self.assertAlmostEqual(df["Clean_Profit"].iloc[0], 349.20, places=2)
            self.assertAlmostEqual(df["Clean_Profit"].iloc[1], -209.80, places=2)
            self.assertAlmostEqual(df["Clean_Profit"].iloc[2], 1250.50, places=2)
            self.assertAlmostEqual(df["Clean_Profit"].sum(), 1739.90, places=2)
        finally:
            if os.path.exists(temp_path):
                os.remove(temp_path)

    def test_03_load_xlsx_openpyxl(self):
        """Loads XLSX Excel workbook and creates synthetic MFE/MAE when absent."""
        df_raw = pd.DataFrame({
            "Closing time (UTC-5)": pd.date_range("2026-01-01", periods=6, freq="D"),
            "Net": [120.5, -45.0, 210.0, -95.0, 80.0, 150.0],
            "Gross": [130.5, -35.0, 220.0, -85.0, 90.0, 160.0]
        })
        with tempfile.NamedTemporaryFile(suffix=".xlsx", delete=False) as f:
            temp_path = f.name

        try:
            df_raw.to_excel(temp_path, index=False)
            df = load_trade_data(temp_path)
            self.assertEqual(len(df), 6)
            self.assertAlmostEqual(df["Clean_Profit"].iloc[0], 120.5, places=2)
            self.assertAlmostEqual(df["Clean_Profit"].iloc[1], -45.0, places=2)
            # Reconstructed synthetic MFE and MAE
            self.assertTrue((df["Clean_MFE"] >= 0.0).all())
            self.assertTrue((df["Clean_MAE"] >= 0.0).all())
            self.assertAlmostEqual(df["Clean_MAE"].iloc[1], 45.0, places=2)
        finally:
            if os.path.exists(temp_path):
                os.remove(temp_path)

    def test_04_clean_currency_international_dollar(self):
        """Cleans international USD strings with dollar symbols and commas."""
        s = pd.Series(["$1,250.50", "-$350.00", "$0.00", "  $ 2,500.25 ", "-$500.00"])
        cleaned = clean_currency(s)
        self.assertIsInstance(cleaned, np.ndarray)
        self.assertAlmostEqual(cleaned[0], 1250.50, places=2)
        self.assertAlmostEqual(cleaned[1], -350.00, places=2)
        self.assertAlmostEqual(cleaned[2], 0.00, places=2)
        self.assertAlmostEqual(cleaned[3], 2500.25, places=2)
        self.assertAlmostEqual(cleaned[4], -500.00, places=2)

    def test_05_clean_currency_european_formats(self):
        """Cleans European comma decimal formats with dots for thousands."""
        s = pd.Series(["1.250,50 €", "-350,00 €", "2.500,25", "150,50", "-0,75"])
        cleaned = clean_currency(s)
        self.assertAlmostEqual(cleaned[0], 1250.50, places=2)
        self.assertAlmostEqual(cleaned[1], -350.00, places=2)
        self.assertAlmostEqual(cleaned[2], 2500.25, places=2)
        self.assertAlmostEqual(cleaned[3], 150.50, places=2)
        self.assertAlmostEqual(cleaned[4], -0.75, places=2)

    def test_06_clean_currency_brl_and_gbp(self):
        """Cleans British Pound (£) and euro formats with varying spacing."""
        s = pd.Series(["£ 1,500.00", "£ 250.50", "-£ 200.00", "£ -100.20"])
        cleaned = clean_currency(s)
        self.assertAlmostEqual(cleaned[0], 1500.00, places=2)
        self.assertAlmostEqual(cleaned[1], 250.50, places=2)
        self.assertAlmostEqual(cleaned[2], -200.00, places=2)
        self.assertAlmostEqual(cleaned[3], -100.20, places=2)

    def test_07_build_daily_trade_blocks(self):
        """Constructs Nx3 float64 daily trade blocks preserving intraday trade sequence."""
        df = bt.create_synthetic_trade_df(
            profits=[100.0, -50.0, 200.0, -80.0, 150.0, -30.0],
            dates=["2026-01-01", "2026-01-01", "2026-01-02", "2026-01-02", "2026-01-03", "2026-01-03"]
        )
        blocks = build_daily_trade_blocks(df)
        self.assertEqual(len(blocks), 3)
        for block in blocks:
            self.assertIsInstance(block, np.ndarray)
            self.assertEqual(block.shape, (2, 3))
            self.assertEqual(block.dtype, np.float64)

    def test_08_clean_currency_numeric_fast_path(self):
        """Verifies fast path when input is already numeric float or int."""
        s_float = pd.Series([10.5, -20.25, 30.0, 0.0])
        res_float = clean_currency(s_float)
        self.assertIsInstance(res_float, np.ndarray)
        np.testing.assert_allclose(res_float, [10.5, -20.25, 30.0, 0.0])

        s_int = pd.Series([100, -200, 300])
        res_int = clean_currency(s_int)
        np.testing.assert_allclose(res_int, [100.0, -200.0, 300.0])


class TestRulesManagerFeatures(unittest.TestCase):
    """Feature 2: Prop Rules Management & Configuration Parsing."""

    def test_01_list_rules_catalog(self):
        """Lists all rule configs, returning at least 6 sorted by firm_name and account_size."""
        rules = list_rules()
        self.assertGreaterEqual(len(rules), 6)
        for r in rules:
            self.assertIn("id", r)
            self.assertIn("filename", r)
            self.assertIn("firm_name", r)
            self.assertIn("account_size", r)
            self.assertIn("trailing_mode", r)
            self.assertIn("drawdown_buffer", r)

    def test_02_get_rule_apex_25k(self):
        """Verifies Apex 25k rule parameters and intraday_peak mode."""
        rule = get_rule("apex_25k_legacy_intraday")
        self.assertEqual(rule["firm_name"], "Apex Trader Funding")
        self.assertEqual(rule["account_size"], 25000.0)
        self.assertEqual(rule["eval"]["trailing_mode"], "intraday_peak")
        self.assertEqual(rule["eval"]["drawdown_buffer"], 1500.0)

    def test_03_get_rule_apex_50k(self):
        """Verifies Apex 50k rule parameters and target."""
        rule = get_rule("apex_50k__legacy_intraday")
        self.assertEqual(rule["firm_name"], "Apex Trader Funding")
        self.assertEqual(rule["account_size"], 50000.0)
        self.assertEqual(rule["eval"]["trailing_mode"], "intraday_peak")
        self.assertEqual(rule["eval"]["drawdown_buffer"], 2500.0)
        self.assertEqual(rule["eval"]["profit_target"], 3000.0)

    def test_04_get_rule_e8_10k(self):
        """Verifies E8 10k static trailing mode and daily loss limit."""
        rule = get_rule("e8_10k_static")
        self.assertIn("E8 Markets", rule["firm_name"])
        self.assertEqual(rule["account_size"], 10000.0)
        self.assertEqual(rule["eval"]["trailing_mode"], "static")
        self.assertEqual(rule["eval"]["drawdown_buffer"], 600.0)
        self.assertEqual(rule["eval"]["daily_loss_limit"], 250.0)
        self.assertEqual(rule["funded"]["profit_split"], 0.80)

    def test_05_get_rule_e8_5k(self):
        """Verifies E8 5k static trailing mode parameters."""
        rule = get_rule("e8_5k_static")
        self.assertEqual(rule["account_size"], 5000.0)
        self.assertEqual(rule["eval"]["trailing_mode"], "static")
        self.assertEqual(rule["eval"]["drawdown_buffer"], 300.0)
        self.assertEqual(rule["eval"]["daily_loss_limit"], 125.0)

    def test_06_get_rule_lucid_25k(self):
        """Verifies Lucid 25k EOD trailing mode and daily loss limit."""
        rule = get_rule("lucid_25k_eod_dll")
        self.assertEqual(rule["firm_name"], "Lucid Trading")
        self.assertEqual(rule["account_size"], 25000.0)
        self.assertEqual(rule["eval"]["trailing_mode"], "eod")
        self.assertEqual(rule["eval"]["drawdown_buffer"], 1500.0)
        self.assertEqual(rule["eval"]["daily_loss_limit"], 500.0)

    def test_07_get_rule_lucid_25k_edit(self):
        """Verifies Lucid 25k edit variant with explicit min trading days."""
        rule = get_rule("lucid_25k_eod_dll_edit")
        self.assertEqual(rule["firm_name"], "Lucid Trading")
        self.assertEqual(rule["eval"]["min_trading_days"], 7)

    def test_08_save_and_retrieve_custom_rule(self):
        """Saves a new custom rule, verifies retrieval, and cleans up."""
        test_rule_id = "test_custom_rule_tier1"
        test_rule_data = {
            "firm_name": "Test Prop Firm",
            "account_size": 100000.0,
            "challenge_fee": 150.0,
            "activation_fee": 0.0,
            "eval": {
                "profit_target": 6000.0,
                "drawdown_buffer": 3000.0,
                "trailing_mode": "static",
                "daily_loss_limit": 1000.0
            },
            "funded": {
                "drawdown_buffer": 3000.0,
                "trailing_mode": "static",
                "profit_split": 0.90,
                "max_cycles": 10
            }
        }
        saved_file = save_rule(test_rule_id, test_rule_data)
        self.assertTrue(os.path.exists(os.path.join(RULES_DIR, saved_file)))

        try:
            loaded = get_rule(test_rule_id)
            self.assertEqual(loaded["firm_name"], "Test Prop Firm")
            self.assertEqual(loaded["account_size"], 100000.0)
            self.assertEqual(loaded["eval"]["drawdown_buffer"], 3000.0)
        finally:
            path_to_delete = os.path.join(RULES_DIR, saved_file)
            if os.path.exists(path_to_delete):
                os.remove(path_to_delete)


class TestMicrostructureStatsFeatures(unittest.TestCase):
    """Feature 3: Microstructure Statistics & Metrics Engine."""

    def test_01_win_rate_and_counts(self):
        """Calculates win rate, total trades, win count, and loss count."""
        df = bt.create_synthetic_trade_df([100.0] * 7 + [-50.0] * 3)
        rules = {"eval": {"drawdown_buffer": 1500.0}, "account_size": 25000.0}
        stats = calculate_microstructure_stats(df, rules)
        self.assertEqual(stats["total_trades"], 10)
        self.assertEqual(stats["win_count"], 7)
        self.assertEqual(stats["loss_count"], 3)
        self.assertAlmostEqual(stats["win_rate"], 70.0, places=1)

    def test_02_profit_factor_and_payoff_ratio(self):
        """Verifies profit factor and payoff ratio calculations."""
        # Wins = 7 * 200 = 1400, Losses = 3 * 200 = 600 -> PF = 1400/600 = 2.33
        df = bt.create_synthetic_trade_df([200.0] * 7 + [-200.0] * 3)
        rules = {"eval": {"drawdown_buffer": 1500.0}, "account_size": 25000.0}
        stats = calculate_microstructure_stats(df, rules)
        self.assertAlmostEqual(stats["profit_factor"], 2.33, places=2)
        self.assertAlmostEqual(stats["avg_win"], 200.0, places=2)
        self.assertAlmostEqual(stats["avg_loss"], 200.0, places=2)
        self.assertAlmostEqual(stats["payoff_ratio"], 1.0, places=2)

    def test_03_max_drawdown_and_duration(self):
        """Verifies vectorized fast_max_drawdown and duration calculation."""
        cum_pnl = np.array([100.0, 250.0, 150.0, 50.0, 300.0, 200.0])
        # Peak 250 -> drops to 50 -> dd = 200
        fast_dd = fast_max_drawdown(cum_pnl)
        self.assertAlmostEqual(fast_dd, 200.0, places=2)

        dd, dur, _ = calculate_max_drawdown_and_duration(cum_pnl)
        self.assertAlmostEqual(dd, 200.0, places=2)
        self.assertGreaterEqual(dur, 2)

    def test_04_annualized_sharpe_ratio(self):
        """Verifies annualized Sharpe ratio and alias keys."""
        df = bt.create_synthetic_trade_df([50.0, -20.0, 80.0, -10.0, 100.0, -30.0, 70.0, -15.0])
        rules = {"eval": {"drawdown_buffer": 2000.0}, "account_size": 50000.0}
        stats = calculate_microstructure_stats(df, rules)
        self.assertIn("sharpe_annualized", stats)
        self.assertIn("sharpe_ratio", stats)
        self.assertEqual(stats["sharpe_annualized"], stats["sharpe_ratio"])
        self.assertGreater(stats["sharpe_ratio"], 0.0)

    def test_05_effective_bullets_calculation(self):
        """Verifies effective bullets = buffer / avg_loss and approval flag."""
        # Buffer = 1500, avg_loss = 300 -> bullets = 5.0 (>= 4.0 -> bullets_approved = True)
        df = bt.create_synthetic_trade_df([200.0, -300.0, 250.0, -300.0, 180.0])
        rules = {"eval": {"drawdown_buffer": 1500.0}, "account_size": 25000.0}
        stats = calculate_microstructure_stats(df, rules)
        self.assertAlmostEqual(stats["effective_bullets"], 5.0, places=1)
        self.assertTrue(stats["bullets_approved"])

    def test_06_equity_curve_pnl_contract(self):
        """Verifies equity curve points contain trade, date, equity, drawdown, and pnl."""
        df = bt.create_synthetic_trade_df([100.0, -50.0, 150.0, -25.0, 200.0])
        rules = {"eval": {"drawdown_buffer": 1500.0}, "account_size": 25000.0}
        stats = calculate_microstructure_stats(df, rules)
        curve = stats["equity_curve"]
        self.assertEqual(len(curve), 5)
        for i, pt in enumerate(curve):
            self.assertEqual(pt["trade"], i + 1)
            self.assertIn("date", pt)
            self.assertIn("equity", pt)
            self.assertIn("drawdown", pt)
            self.assertIn("pnl", pt)
            self.assertFalse(np.isnan(pt["pnl"]))
            self.assertFalse(np.isnan(pt["equity"]))
        self.assertAlmostEqual(curve[0]["pnl"], 100.0, places=2)
        self.assertAlmostEqual(curve[1]["pnl"], -50.0, places=2)

    def test_07_monthly_pnl_structure(self):
        """Verifies monthly PnL breakdown structure and net balance."""
        df = bt.create_synthetic_trade_df(
            profits=[150.0, -50.0, 200.0, -80.0],
            dates=["2026-01-05", "2026-01-15", "2026-02-05", "2026-02-15"]
        )
        rules = {"eval": {"drawdown_buffer": 1500.0}, "account_size": 25000.0}
        stats = calculate_microstructure_stats(df, rules)
        self.assertIn("monthly_pnl", stats)
        monthly = stats["monthly_pnl"]
        self.assertGreaterEqual(len(monthly), 1)
        for chunk in monthly:
            self.assertIn("name", chunk)
            self.assertIn("profit", chunk)
            self.assertIn("loss", chunk)
            self.assertIn("net", chunk)
            self.assertGreaterEqual(chunk["profit"], 0.0)
            self.assertGreaterEqual(chunk["loss"], 0.0)
            self.assertAlmostEqual(chunk["profit"] - chunk["loss"], chunk["net"], places=2)

    def test_08_max_loss_streak_and_t_score(self):
        """Verifies max consecutive loss streak and t-score."""
        df = bt.create_synthetic_trade_df([10.0, -5.0, -5.0, -5.0, 10.0, -5.0, -5.0, 10.0])
        rules = {"eval": {"drawdown_buffer": 1000.0}, "account_size": 25000.0}
        stats = calculate_microstructure_stats(df, rules)
        self.assertEqual(stats["max_loss_streak"], 3)
        self.assertIn("t_score", stats)
        self.assertIn("t_score_robust", stats)


class TestMonteCarloEngineFeatures(unittest.TestCase):
    """Feature 4: Monte Carlo Simulation & Aronson Permutation Suite."""

    def test_01_aronson_permutation_positive_alpha(self):
        """Verifies Aronson test identifies positive alpha with p < 0.05."""
        # Strong consistent positive returns
        pnls = np.array([120.0, 150.0, 80.0, 200.0, 95.0, 110.0, 130.0, 160.0] * 5, dtype=float)
        res = run_aronson_permutation_test(pnls, num_permutations=300)
        self.assertIn("p_value", res)
        self.assertIn("status", res)
        self.assertIn("label", res)
        self.assertIn("histogram", res)
        self.assertLess(res["p_value"], 0.05)
        self.assertIn(res["status"], ["EDGE_CONFIRMADO", "EDGE_ACEITAVEL"])
        self.assertEqual(len(res["histogram"]), 25)

    def test_02_resampling_methods_conservation(self):
        """Verifies reshuffle, bootstrap, block, and stationary preserve trade count."""
        trades = np.array([50.0, -20.0, 80.0, -40.0, 100.0, -10.0, 60.0, -30.0, 90.0, -15.0])
        n = len(trades)
        for method in ["reshuffle", "bootstrap", "block", "stationary"]:
            resampled = resample_trades(trades, method=method, block_size=3)
            self.assertEqual(len(resampled), n)
            # All values must originate from source array
            for val in resampled:
                self.assertIn(val, trades)

    def test_03_ctrader_suite_all_methods(self):
        """Runs 4-method cTrader resampling suite and verifies pass rate & 95% drawdown."""
        trades = np.array([40.0, -15.0, 60.0, -20.0, 80.0, -10.0, 50.0, -25.0] * 6)
        suite = run_monte_carlo_resampling_suite(trades, target=1500.0, buffer=1000.0, iterations=300, block_size=3)
        self.assertIn("reshuffle", suite)
        self.assertIn("bootstrap", suite)
        self.assertIn("block", suite)
        self.assertIn("stationary", suite)
        for m in ["reshuffle", "bootstrap", "block", "stationary"]:
            self.assertIn("pass_rate", suite[m])
            self.assertIn("dd_95", suite[m])
            self.assertTrue(0.0 <= suite[m]["pass_rate"] <= 100.0)
            self.assertGreaterEqual(suite[m]["dd_95"], 0.0)

    def test_04_simulate_eval_cycle_mechanics(self):
        """Verifies deterministic pass when target reached and fail when buffer breached."""
        # Passing block: +1000 each trade
        win_block = np.array([[1000.0, 1000.0, 0.0]], dtype=np.float64)
        eval_rules_win = {"profit_target": 2500.0, "drawdown_buffer": 1000.0, "trailing_mode": "static"}
        passed_win, _, _, _ = simulate_eval_cycle([win_block, win_block, win_block], eval_rules=eval_rules_win)
        self.assertTrue(passed_win)

        # Failing block: -1500 on 1000 buffer
        loss_block = np.array([[-1500.0, 0.0, 1500.0]], dtype=np.float64)
        eval_rules_loss = {"profit_target": 2500.0, "drawdown_buffer": 1000.0, "trailing_mode": "static"}
        passed_loss, _, _, _ = simulate_eval_cycle([loss_block], eval_rules=eval_rules_loss)
        self.assertFalse(passed_loss)

    def test_05_run_full_monte_carlo_simulation_structure(self):
        """Verifies full Monte Carlo outputs expected metrics, EV, and fan chart."""
        df = bt.create_synthetic_trade_df([100.0, -50.0, 150.0, -60.0, 80.0, -30.0] * 4)
        rules = {
            "eval": {"profit_target": 1500.0, "drawdown_buffer": 1000.0, "trailing_mode": "static"},
            "funded": {"drawdown_buffer": 1000.0, "trailing_mode": "static", "payout_threshold": 500.0, "min_payout": 250.0, "max_payout": 500.0, "profit_split": 0.80, "max_cycles": 5},
            "challenge_fee": 50.0,
            "activation_fee": 0.0
        }
        res = run_full_monte_carlo_simulation(df, rules, iterations=300)
        self.assertIn("pass_rate", res)
        self.assertIn("avg_trades_to_pass", res)
        self.assertIn("avg_days_to_pass", res)
        self.assertIn("mc_dd_95", res)
        self.assertIn("mc_dd_99", res)
        self.assertIn("expected_value_base", res)
        self.assertIn("fan_chart", res)
        self.assertTrue(0.0 <= res["pass_rate"] <= 100.0)

    def test_06_fan_chart_percentile_monotonicity(self):
        """Verifies fan chart percentiles satisfy p5 <= p25 <= p50 <= p75 <= p95."""
        df = bt.create_synthetic_trade_df([80.0, -40.0, 120.0, -50.0, 90.0] * 5)
        rules = {
            "eval": {"profit_target": 2000.0, "drawdown_buffer": 1200.0, "trailing_mode": "intraday_peak"},
            "funded": {"drawdown_buffer": 1200.0, "trailing_mode": "intraday_peak", "max_cycles": 3}
        }
        res = run_full_monte_carlo_simulation(df, rules, iterations=300)
        fan_chart = res["fan_chart"]
        self.assertGreater(len(fan_chart), 0)
        for pt in fan_chart:
            self.assertLessEqual(pt["p5"], pt["p25"])
            self.assertLessEqual(pt["p25"], pt["p50"])
            self.assertLessEqual(pt["p50"], pt["p75"])
            self.assertLessEqual(pt["p75"], pt["p95"])

    def test_07_simulate_chronological_timeline(self):
        """Verifies chronological cashflow timeline produces valid cumulative curve and spend multiplier."""
        df = bt.create_synthetic_trade_df([120.0, -40.0, 150.0, -50.0, 200.0, -60.0] * 5)
        rule = get_rule("apex_25k_legacy_intraday")
        cf = simulate_chronological_timeline(df, rule, funded_risk_scale=1.0)
        self.assertIn("total_payouts", cf)
        self.assertIn("total_costs", cf)
        self.assertIn("net_cash_flow", cf)
        self.assertIn("spend_multiplier", cf)
        self.assertIn("events", cf)
        self.assertIn("cash_flow_curve", cf)
        self.assertGreaterEqual(cf["spend_multiplier"], 0.0)

    def test_08_derisk_matrix_and_sizing(self):
        """Verifies de-risk matrix profiles and JJ Simon sizing calculator."""
        df = bt.create_synthetic_trade_df([100.0, -40.0, 120.0, -50.0, 80.0] * 4)
        rule = get_rule("e8_10k_static")
        stats = calculate_microstructure_stats(df, rule)
        mc_results = run_full_monte_carlo_simulation(df, rule, iterations=300)
        matrix = build_derisk_matrix(df, rule, mc_results, stats)
        self.assertEqual(len(matrix), 3)
        self.assertEqual(matrix[0]["name"], "Normal (100%)")
        self.assertEqual(matrix[1]["name"], "De-Risk (75%)")
        self.assertEqual(matrix[2]["name"], "De-Risk (50%)")

        sizing = calculate_jj_simon_sizing(expected_value_base=150.0, cost=49.0)
        self.assertEqual(len(sizing), 4)
        for row in sizing:
            self.assertIn("monthly_target", row)
            self.assertIn("parallel_accounts", row)
            self.assertIn("budget_needed", row)
            self.assertIn("is_viable", row)


class TestApiEndpointsFeatures(unittest.TestCase):
    """Feature 5: FastAPI REST API Endpoints."""

    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)

    def test_01_health_check(self):
        """GET /api/health returns 200 OK and expected platform string."""
        res = self.client.get("/api/health")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["status"], "ok")
        self.assertIn("PropSimulator", data["platform"])

    def test_02_list_trade_files(self):
        """GET /api/files/trades returns available trade datasets."""
        res = self.client.get("/api/files/trades")
        self.assertEqual(res.status_code, 200)
        files = res.json()
        self.assertIsInstance(files, list)
        self.assertGreaterEqual(len(files), 1)
        for f in files:
            self.assertIn("filename", f)
            self.assertIn("size_kb", f)
            self.assertIn("is_excel", f)

    def test_03_get_rules_list(self):
        """GET /api/rules returns list of at least 6 configured rules."""
        res = self.client.get("/api/rules")
        self.assertEqual(res.status_code, 200)
        rules = res.json()
        self.assertIsInstance(rules, list)
        self.assertGreaterEqual(len(rules), 6)

    def test_04_get_rule_single(self):
        """GET /api/rules/{rule_id} returns exact JSON for valid rule."""
        res = self.client.get("/api/rules/e8_10k_static")
        self.assertEqual(res.status_code, 200)
        rule = res.json()
        self.assertEqual(rule["account_size"], 10000.0)
        self.assertEqual(rule["eval"]["trailing_mode"], "static")

    def test_05_simulate_with_rule_id(self):
        """POST /api/simulate returns full simulation schema with standard parameters."""
        # Find first available trade file
        files_res = self.client.get("/api/files/trades")
        trade_files = files_res.json()
        if not trade_files:
            self.skipTest("No trade files available for API test.")
        trade_name = trade_files[0]["filename"]

        payload = {
            "trade_filename": trade_name,
            "rule_id": "apex_25k_legacy_intraday",
            "iterations": 300
        }
        res = self.client.post("/api/simulate", json=payload)
        self.assertEqual(res.status_code, 200)
        data = res.json()

        expected_keys = [
            "metadata", "verdicts", "stats", "aronson",
            "ctrader_suite", "monte_carlo", "cashflow",
            "derisk_matrix", "sizing_calculator", "rules_snapshot"
        ]
        for key in expected_keys:
            self.assertIn(key, data)

    def test_06_simulate_with_custom_rule(self):
        """POST /api/simulate applies inline custom_rule."""
        files_res = self.client.get("/api/files/trades")
        trade_name = files_res.json()[0]["filename"]

        custom = {
            "firm_name": "API Custom Firm",
            "account_size": 30000.0,
            "challenge_fee": 80.0,
            "activation_fee": 0.0,
            "eval": {
                "profit_target": 2000.0,
                "drawdown_buffer": 1500.0,
                "trailing_mode": "static"
            },
            "funded": {
                "drawdown_buffer": 1500.0,
                "trailing_mode": "static",
                "profit_split": 0.85,
                "max_cycles": 4
            }
        }
        payload = {
            "trade_filename": trade_name,
            "custom_rule": custom,
            "iterations": 300
        }
        res = self.client.post("/api/simulate", json=payload)
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["metadata"]["firm_name"], "API Custom Firm")
        self.assertEqual(data["metadata"]["account_size"], 30000.0)

    def test_07_get_optimizations(self):
        """GET /api/files/optimizations returns list of optimization folders."""
        res = self.client.get("/api/files/optimizations")
        self.assertEqual(res.status_code, 200)
        opts = res.json()
        self.assertIsInstance(opts, list)

    def test_08_post_rule_save_endpoint(self):
        """POST /api/rules creates a rule and returns saved status."""
        test_id = "test_api_rule_save"
        payload = {
            "rule_id": test_id,
            "rule_data": {
                "firm_name": "Endpoint Saved Firm",
                "account_size": 15000.0,
                "eval": {"profit_target": 1000.0, "drawdown_buffer": 800.0, "trailing_mode": "static"}
            }
        }
        res = self.client.post("/api/rules", json=payload)
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["status"], "saved")

        # Cleanup
        file_to_del = os.path.join(RULES_DIR, f"{test_id}.json")
        if os.path.exists(file_to_del):
            os.remove(file_to_del)


if __name__ == "__main__":
    unittest.main()
